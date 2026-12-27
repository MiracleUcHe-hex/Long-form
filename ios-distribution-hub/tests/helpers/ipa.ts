import { deflateRawSync, deflateSync, crc32 } from "node:zlib";
import * as plist from "plist";
import yazl from "yazl";

export function machO(cpu = 0x0100000c): Buffer {
  const b = Buffer.alloc(512);
  b.writeUInt32LE(0xfeedfacf, 0);
  b.writeUInt32LE(cpu, 4);
  return b;
}

function chunk(type: string, data: Buffer) {
  const b = Buffer.alloc(12 + data.length);
  b.writeUInt32BE(data.length, 0);
  b.write(type, 4, "latin1");
  data.copy(b, 8);
  b.writeUInt32BE(crc32(b.subarray(4, 8 + data.length)), 8 + data.length);
  return b;
}

/** Solid-color RGBA PNG, optionally in Apple's CgBI flavour (BGRA + raw deflate). */
export function png([r, g, b]: [number, number, number], { cgbi = false, size = 60 } = {}): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  const px = cgbi ? [b, g, r, 255] : [r, g, b, 255];
  const row = Buffer.from([0, ...Array.from({ length: size }, () => px).flat()]);
  const raw = Buffer.concat(Array.from({ length: size }, () => row));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    ...(cgbi ? [chunk("CgBI", Buffer.from([0x50, 0, 0x20, 2]))] : []),
    chunk("IHDR", ihdr),
    chunk("IDAT", cgbi ? deflateRawSync(raw) : deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

export interface IpaOptions {
  bundleId?: string;
  version?: string;
  build?: string;
  name?: string;
  info?: Record<string, unknown>;
  profile?: Record<string, unknown> | null;
  executable?: Buffer | null;
  signed?: boolean;
  extra?: Record<string, Buffer>;
  infoPlist?: Buffer;
  icon?: Buffer;
}

export function zip(files: Record<string, Buffer>): Promise<Buffer> {
  const z = new yazl.ZipFile();
  for (const [name, data] of Object.entries(files)) z.addBuffer(data, name);
  z.end();
  return new Promise((resolve, reject) => {
    const out: Buffer[] = [];
    z.outputStream.on("data", (c) => out.push(c as Buffer)).on("end", () => resolve(Buffer.concat(out))).on("error", reject);
  });
}

export function buildIpa(o: IpaOptions = {}): Promise<Buffer> {
  const root = "Payload/Demo.app/";
  const info = {
    CFBundleIdentifier: o.bundleId ?? "com.example.demo",
    CFBundleShortVersionString: o.version ?? "1.0.0",
    CFBundleVersion: o.build ?? "1",
    CFBundleDisplayName: o.name ?? "Demo",
    CFBundleExecutable: "Demo",
    CFBundleSupportedPlatforms: ["iPhoneOS"],
    MinimumOSVersion: "16.0",
    UIDeviceFamily: [1, 2],
    UIRequiredDeviceCapabilities: ["arm64"],
    DTSDKName: "iphoneos18.0",
    CFBundleIcons: { CFBundlePrimaryIcon: { CFBundleIconFiles: ["AppIcon60x60"] } },
    ...o.info,
  };
  const files: Record<string, Buffer> = {
    [`${root}Info.plist`]: o.infoPlist ?? Buffer.from(plist.build(info as unknown as plist.PlistValue)),
    [`${root}AppIcon60x60@2x.png`]: o.icon ?? png([10, 132, 255], { cgbi: true, size: 120 }),
  };
  if (o.executable !== null) files[`${root}Demo`] = o.executable ?? machO();
  if (o.signed !== false) files[`${root}_CodeSignature/CodeResources`] = Buffer.from("x");
  if (o.profile !== null) {
    const profile = {
      Name: "Demo App Store",
      TeamIdentifier: ["ABCDE12345"],
      TeamName: "Example Ltd",
      ExpirationDate: new Date("2099-01-01T00:00:00Z"),
      Entitlements: { "get-task-allow": false },
      ...o.profile,
    };
    files[`${root}embedded.mobileprovision`] = Buffer.concat([
      Buffer.from([0x30, 0x82, 0x01, 0x02]),
      Buffer.from(plist.build(profile as unknown as plist.PlistValue)),
      Buffer.from([0x00, 0x01]),
    ]);
  }
  return zip({ ...files, ...o.extra });
}
