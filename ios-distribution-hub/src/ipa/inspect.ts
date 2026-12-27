import { stat } from "node:fs/promises";
import { openArchive, type Archive } from "./archive";
import { IpaValidationError } from "./errors";
import { normalizeIcon } from "./icon";
import { parsePlist, strings, text, type PlistDict } from "./plist";
import type { IpaInspection, SigningInfo } from "./types";

const MB = 1024 * 1024;
const DEVICE_FAMILIES: Record<string, string> = { "1": "iPhone", "2": "iPad", "3": "Apple TV", "4": "Apple Watch", "6": "Mac", "7": "Apple Vision" };
const ARM_CPU_TYPES = new Set([12, 0x0100000c]);

/** Validates an IPA's real structure and reads its metadata. App code is never executed. */
export async function inspectIpa(path: string): Promise<IpaInspection> {
  const { size } = await stat(path);
  const archive = await openArchive(path, size);
  try {
    const root = findAppRoot(archive);
    const info = parsePlist(await archive.read(`${root}Info.plist`, 5 * MB), "Info.plist");
    rejectNonDeviceBuild(info);

    const bundleId = text(info.CFBundleIdentifier);
    if (!bundleId || !/^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(bundleId)) {
      throw new IpaValidationError("INVALID_BUNDLE_ID", "Info.plist has no valid bundle identifier.");
    }
    const version = text(info.CFBundleShortVersionString, 64);
    const build = text(info.CFBundleVersion, 64);
    if (!version || !build) {
      throw new IpaValidationError("MISSING_VERSION", "Info.plist must define both a version and a build number.");
    }
    await checkExecutable(archive, root, info);

    const signing = await readSigning(archive, root);
    const warnings = signingWarnings(signing);
    const numeric = /^\d+(\.\d+){0,2}$/;
    if (!numeric.test(version) || !numeric.test(build)) {
      warnings.push("App Store Connect only accepts versions and build numbers made of one to three numbers separated by periods.");
    }

    return {
      metadata: {
        bundle_identifier: bundleId,
        name: text(info.CFBundleDisplayName) ?? text(info.CFBundleName) ?? bundleId,
        version,
        build_number: build,
        minimum_os_version: text(info.MinimumOSVersion, 32),
        device_families: (Array.isArray(info.UIDeviceFamily) ? info.UIDeviceFamily : [info.UIDeviceFamily])
          .map((id) => DEVICE_FAMILIES[String(id)])
          .filter(Boolean),
        required_capabilities: strings(info.UIRequiredDeviceCapabilities),
        sdk_version: text(info.DTSDKName, 64),
        signing,
        warnings,
      },
      icon: await readIcon(archive, root, info),
    };
  } finally {
    archive.close();
  }
}

function findAppRoot(archive: Archive): string {
  const roots = new Set<string>();
  for (const name of archive.entries.keys()) {
    const match = /^Payload\/([^/]+\.app)\//.exec(name);
    if (match) roots.add(`Payload/${match[1]}/`);
  }
  if (roots.size === 0) {
    throw new IpaValidationError("NO_APP_BUNDLE", "The archive has no app inside its Payload folder, so it is not an IPA.");
  }
  if (roots.size > 1) {
    throw new IpaValidationError("MULTIPLE_APPS", "The archive contains more than one app bundle.");
  }
  const [root] = roots;
  if (!archive.entries.has(`${root}Info.plist`)) {
    throw new IpaValidationError("MISSING_INFO_PLIST", "The app bundle has no Info.plist.");
  }
  return root;
}

function rejectNonDeviceBuild(info: PlistDict) {
  const platforms = [...strings(info.CFBundleSupportedPlatforms), text(info.DTPlatformName) ?? ""].map((p) => p.toLowerCase());
  if (platforms.some((p) => p.includes("simulator"))) {
    throw new IpaValidationError("SIMULATOR_BUILD", "This is a Simulator build. Archive the app for a device and export it again.");
  }
}

async function checkExecutable(archive: Archive, root: string, info: PlistDict) {
  const name = text(info.CFBundleExecutable);
  if (!name || name.includes("/") || !archive.entries.has(root + name)) {
    throw new IpaValidationError("MISSING_EXECUTABLE", "The app bundle does not contain its main executable.");
  }
  const head = await archive.head(root + name, 4096);
  if (!isArmMachO(head)) {
    throw new IpaValidationError("INVALID_EXECUTABLE", "The app's main executable is not an iOS device binary.");
  }
}

function isArmMachO(head: Buffer): boolean {
  if (head.length < 8) return false;
  const magic = head.readUInt32LE(0);
  if (magic === 0xfeedface || magic === 0xfeedfacf) return ARM_CPU_TYPES.has(head.readUInt32LE(4));
  if (head.readUInt32BE(0) !== 0xcafebabe) return false;
  const count = head.readUInt32BE(4);
  for (let i = 0; i < Math.min(count, 16) && 8 + i * 20 + 4 <= head.length; i++) {
    if (ARM_CPU_TYPES.has(head.readUInt32BE(8 + i * 20))) return true;
  }
  return false;
}

async function readSigning(archive: Archive, root: string): Promise<SigningInfo> {
  const none: SigningInfo = { type: "unknown", team_id: null, team_name: null, profile_name: null, profile_expires_at: null };
  if (!archive.entries.has(`${root}_CodeSignature/CodeResources`)) return { ...none, type: "unsigned" };
  if (!archive.entries.has(`${root}embedded.mobileprovision`)) return none;

  // The profile is a CMS envelope around an XML plist. It is read for display and policy hints;
  // Apple remains the authority on whether the signature is valid.
  const cms = await archive.read(`${root}embedded.mobileprovision`, 5 * MB);
  const start = cms.indexOf("<?xml");
  const end = cms.indexOf("</plist>", start);
  if (start < 0 || end < 0) return none;
  const profile = parsePlist(cms.subarray(start, end + 8), "The provisioning profile");
  const entitlements = (profile.Entitlements ?? {}) as PlistDict;
  return {
    type: profile.ProvisionsAllDevices === true
      ? "enterprise"
      : Array.isArray(profile.ProvisionedDevices)
        ? entitlements["get-task-allow"] === true ? "development" : "ad_hoc"
        : "app_store",
    team_id: strings(profile.TeamIdentifier)[0] ?? null,
    team_name: text(profile.TeamName),
    profile_name: text(profile.Name),
    profile_expires_at: profile.ExpirationDate instanceof Date ? profile.ExpirationDate.toISOString() : null,
  };
}

function signingWarnings(signing: SigningInfo): string[] {
  const reason: Partial<Record<SigningInfo["type"], string>> = {
    unsigned: "This build is not signed.",
    development: "This build is signed for development.",
    ad_hoc: "This build is signed for ad hoc distribution.",
    enterprise: "This build is signed with an Apple Developer Enterprise Program profile, which Apple allows only for an organization's own employees.",
  };
  const text = reason[signing.type];
  const warnings = text ? [`${text} App Store Connect only accepts builds exported for App Store Connect distribution.`] : [];
  if (signing.profile_expires_at && new Date(signing.profile_expires_at) < new Date()) {
    warnings.push("The embedded provisioning profile has expired.");
  }
  return warnings;
}

async function readIcon(archive: Archive, root: string, info: PlistDict): Promise<Buffer | null> {
  const names = ["CFBundleIcons", "CFBundleIcons~ipad"].flatMap((key) => {
    const primary = ((info[key] as PlistDict | undefined)?.CFBundlePrimaryIcon ?? {}) as PlistDict;
    return strings(primary.CFBundleIconFiles);
  });
  names.push(...strings(info.CFBundleIconFiles));
  const candidates = [...archive.entries.values()]
    .filter((e) => e.fileName.endsWith(".png") && !e.fileName.slice(root.length).includes("/") && e.uncompressedSize < 5 * MB)
    .filter((e) => names.some((name) => e.fileName.startsWith(root + name.replace(/\.png$/, ""))))
    .sort((a, b) => b.uncompressedSize - a.uncompressedSize);
  for (const entry of candidates.slice(0, 3)) {
    const icon = normalizeIcon(await archive.read(entry.fileName, 5 * MB).catch(() => Buffer.alloc(0)));
    if (icon) return icon;
  }
  return null;
}
