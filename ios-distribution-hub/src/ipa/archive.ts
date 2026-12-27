import yauzl from "yauzl";
import { IpaValidationError } from "./errors";

const MAX_ENTRIES = 200_000;
const MAX_UNCOMPRESSED_BYTES = 12 * 1024 ** 3;
const MAX_COMPRESSION_RATIO = 200;
const SYMLINK_MODE = 0o120000;

export interface Archive {
  entries: Map<string, yauzl.Entry>;
  /** Decompresses one entry in memory, refusing anything above `maxBytes`. */
  read(name: string, maxBytes: number): Promise<Buffer>;
  /** Decompresses only the first `length` bytes of an entry. */
  head(name: string, length: number): Promise<Buffer>;
  close(): void;
}

/** Reads the central directory only. Nothing is ever extracted to disk. */
export async function openArchive(path: string, fileSize: number): Promise<Archive> {
  const zip = await new Promise<yauzl.ZipFile>((resolve, reject) =>
    yauzl.open(
      path,
      { lazyEntries: true, autoClose: false, validateEntrySizes: true, strictFileNames: true },
      (err, z) => (err || !z ? reject(new IpaValidationError("NOT_AN_ARCHIVE", "The file is not a valid IPA (ZIP) archive.")) : resolve(z)),
    ),
  );

  const entries = new Map<string, yauzl.Entry>();
  try {
    if (zip.entryCount > MAX_ENTRIES) {
      throw new IpaValidationError("TOO_MANY_ENTRIES", "The archive contains too many files.");
    }
    let total = 0;
    await new Promise<void>((resolve, reject) => {
      zip.on("error", () => reject(new IpaValidationError("CORRUPT_ARCHIVE", "The archive is corrupt or contains unsafe file paths.")));
      zip.on("end", resolve);
      zip.on("entry", (entry: yauzl.Entry) => {
        const problem = checkEntry(entry, entries, (total += entry.uncompressedSize), fileSize);
        if (problem) return reject(problem);
        entries.set(entry.fileName, entry);
        zip.readEntry();
      });
      zip.readEntry();
    });
  } catch (error) {
    zip.close();
    throw error;
  }

  const collect = (name: string, limit: number, truncate: boolean) => {
    const entry = entries.get(name);
    if (!entry) throw new IpaValidationError("MISSING_FILE", `The archive is missing ${name}.`);
    if (!truncate && entry.uncompressedSize > limit) {
      throw new IpaValidationError("FILE_TOO_LARGE", `${name} is unexpectedly large.`);
    }
    return new Promise<Buffer>((resolve, reject) => {
      const corrupt = () => reject(new IpaValidationError("CORRUPT_ARCHIVE", `${name} could not be read from the archive.`));
      zip.openReadStream(entry, (err, stream) => {
        if (err || !stream) return corrupt();
        const chunks: Buffer[] = [];
        let size = 0;
        const done = () => resolve(Buffer.concat(chunks).subarray(0, limit));
        stream.on("data", (chunk: Buffer) => {
          chunks.push(chunk);
          size += chunk.length;
          if (size >= limit && truncate) {
            done();
            stream.destroy();
          }
        });
        stream.on("end", done);
        stream.on("error", corrupt); // after `done`, a no-op
      });
    });
  };

  return {
    entries,
    read: async (name, maxBytes) => collect(name, maxBytes, false),
    head: async (name, length) => collect(name, length, true),
    close: () => zip.close(),
  };
}

function checkEntry(entry: yauzl.Entry, seen: Map<string, unknown>, total: number, fileSize: number) {
  if (entry.generalPurposeBitFlag & 0x1) {
    return new IpaValidationError("ENCRYPTED_ARCHIVE", "Password-protected archives are not supported.");
  }
  if (seen.has(entry.fileName)) {
    return new IpaValidationError("DUPLICATE_ENTRY", "The archive lists the same file more than once.");
  }
  if (((entry.externalFileAttributes >>> 16) & 0o170000) === SYMLINK_MODE && !entry.fileName.startsWith("Payload/")) {
    return new IpaValidationError("UNSAFE_ENTRY", "The archive contains unexpected symbolic links.");
  }
  if (total > MAX_UNCOMPRESSED_BYTES || total > Math.max(fileSize, 1024 * 1024) * MAX_COMPRESSION_RATIO) {
    return new IpaValidationError("ARCHIVE_BOMB", "The archive expands to an unreasonable size.");
  }
  return null;
}
