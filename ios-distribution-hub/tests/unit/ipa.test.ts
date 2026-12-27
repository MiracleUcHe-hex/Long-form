import { execFileSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inflateSync } from "node:zlib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { normalizeIcon } from "../../src/ipa/icon";
import { inspectIpa } from "../../src/ipa/inspect";
import { inspectInSandbox } from "../../src/worker/sandbox";
import { buildIpa, machO, png, zip, type IpaOptions } from "../helpers/ipa";

let dir: string;
let n = 0;
beforeAll(async () => void (dir = await mkdtemp(join(tmpdir(), "ipa-test-"))));
afterAll(() => rm(dir, { recursive: true, force: true }));

async function save(data: Buffer) {
  const path = join(dir, `${n++}.ipa`);
  await writeFile(path, data);
  return path;
}
const inspect = async (o?: IpaOptions) => inspectIpa(await save(await buildIpa(o)));
const rejects = async (data: Buffer, code: string) => expect(inspectIpa(await save(data))).rejects.toMatchObject({ code });

describe("metadata extraction", () => {
  it("reads identity, device support and signing facts", async () => {
    const { metadata, icon } = await inspect({ version: "2.3.1", build: "45", name: "Field Ops" });
    expect(metadata).toEqual({
      bundle_identifier: "com.example.demo", name: "Field Ops", version: "2.3.1", build_number: "45",
      minimum_os_version: "16.0", device_families: ["iPhone", "iPad"], required_capabilities: ["arm64"],
      sdk_version: "iphoneos18.0", warnings: [],
      signing: { type: "app_store", team_id: "ABCDE12345", team_name: "Example Ltd", profile_name: "Demo App Store", profile_expires_at: "2099-01-01T00:00:00.000Z" },
    });
    expect(icon).not.toBeNull();
  });

  it("reads binary property lists", async () => {
    // Produced by `plutil -convert binary1`-equivalent tooling (Python plistlib).
    const infoPlist = execFileSync("python3", ["-c",
      "import plistlib,sys;sys.stdout.buffer.write(plistlib.dumps({'CFBundleIdentifier':'com.acme.bin','CFBundleShortVersionString':'9.1','CFBundleVersion':'7','CFBundleName':'Bin','CFBundleExecutable':'Demo','UIRequiredDeviceCapabilities':{'arm64':True,'nfc':False}},fmt=plistlib.FMT_BINARY))"]);
    const { metadata } = await inspect({ infoPlist });
    expect(metadata).toMatchObject({ bundle_identifier: "com.acme.bin", name: "Bin", version: "9.1", required_capabilities: ["arm64"] });
  });

  it.each([
    ["enterprise", { ProvisionsAllDevices: true }],
    ["ad_hoc", { ProvisionedDevices: ["x"] }],
    ["development", { ProvisionedDevices: ["x"], Entitlements: { "get-task-allow": true } }],
  ])("classifies %s signing and warns", async (type, profile) => {
    const { metadata } = await inspect({ profile });
    expect(metadata.signing.type).toBe(type);
    expect(metadata.warnings).toHaveLength(1);
  });

  it("flags unsigned builds, expired profiles and unusual versions", async () => {
    expect((await inspect({ signed: false })).metadata.signing.type).toBe("unsigned");
    expect((await inspect({ profile: { ExpirationDate: new Date(0) } })).metadata.warnings[0]).toMatch(/expired/);
    expect((await inspect({ version: "1.0-beta" })).metadata.warnings[0]).toMatch(/three numbers/);
  });

  it("strips control and bidi characters from names", async () => {
    expect((await inspect({ name: "Pay\u202eroll" })).metadata.name).toBe("Payroll");
  });

  it("converts Apple CgBI icons to standard RGBA", () => {
    const out = normalizeIcon(png([10, 132, 255], { cgbi: true }))!;
    expect(out.includes("CgBI")).toBe(false);
    const at = out.indexOf("IDAT");
    const raw = inflateSync(out.subarray(at + 4, at + 4 + out.readUInt32BE(at - 4)));
    expect([...raw.subarray(1, 5)]).toEqual([10, 132, 255, 255]);
    expect(normalizeIcon(Buffer.from("not a png"))).toBeNull();
  });
});

describe("validation", () => {
  it("rejects files that only pretend to be IPAs", async () => {
    await rejects(Buffer.from("hello, I am an .ipa, honest"), "NOT_AN_ARCHIVE");
    await rejects(await zip({ "readme.txt": Buffer.from("hi") }), "NO_APP_BUNDLE");
    const good = await buildIpa();
    await rejects(good.subarray(0, good.length - 200), "NOT_AN_ARCHIVE");
  });

  it.each<[string, IpaOptions]>([
    ["MISSING_EXECUTABLE", { executable: null }],
    ["INVALID_EXECUTABLE", { executable: Buffer.from("#!/bin/sh\necho hi\n") }],
    ["INVALID_EXECUTABLE", { executable: machO(0x01000007) }],
    ["MISSING_EXECUTABLE", { info: { CFBundleExecutable: "../../etc/passwd" } }],
    ["SIMULATOR_BUILD", { info: { CFBundleSupportedPlatforms: ["iPhoneSimulator"] } }],
    ["INVALID_BUNDLE_ID", { bundleId: "<script>" }],
    ["MISSING_VERSION", { version: "" }],
    ["INVALID_PLIST", { infoPlist: Buffer.from("garbage") }],
    ["INVALID_PLIST", { infoPlist: Buffer.from('<?xml version="1.0"?><!DOCTYPE plist [<!ENTITY a "aaaa">]><plist><dict/></plist>') }],
    ["MULTIPLE_APPS", { extra: { "Payload/Other.app/Info.plist": Buffer.from("x") } }],
  ])("rejects with %s", async (code, options) => rejects(await buildIpa(options), code));

  it("rejects path traversal", async () => {
    const evil = await buildIpa({ extra: { "Payload/xx/evil": Buffer.from("x") } });
    for (let i = evil.indexOf("Payload/xx/evil"); i >= 0; i = evil.indexOf("Payload/xx/evil", i + 1)) evil.write("Payload/../evil", i);
    await rejects(evil, "CORRUPT_ARCHIVE");
  });

  it("rejects decompression bombs without expanding them", async () => {
    await rejects(await buildIpa({ extra: { "Payload/Demo.app/zeros": Buffer.alloc(260 * 1024 * 1024) } }), "ARCHIVE_BOMB");
  });
});

describe("sandbox", () => {
  const script = join(process.cwd(), "dist/ipa-sandbox.mjs");
  it("returns the same result from the isolated process", async () => {
    const { metadata, icon } = await inspectInSandbox(await save(await buildIpa()), script);
    expect(metadata.bundle_identifier).toBe("com.example.demo");
    expect(icon?.length).toBeGreaterThan(50);
    await expect(inspectInSandbox(await save(Buffer.from("nope")), script)).rejects.toMatchObject({ code: "NOT_AN_ARCHIVE" });
  });

  it("cannot read other files, write, spawn processes or see secrets", async () => {
    const probe = join(dir, "probe.mjs");
    await writeFile(probe, `import fs from "node:fs"; import cp from "node:child_process";
      const tryIt = (f) => { try { f(); return "allowed" } catch (e) { return e.code } };
      process.stdout.write(JSON.stringify({ ok: false, code: "PROBE", message: JSON.stringify([
        tryIt(() => fs.readFileSync("/etc/passwd")), tryIt(() => fs.writeFileSync(${JSON.stringify(join(dir, "w"))}, "x")),
        tryIt(() => cp.execSync("id")), Object.keys(process.env).length]) }));`);
    process.env.SUPER_SECRET = "x";
    await expect(inspectInSandbox(await save(Buffer.from("x")), probe)).rejects.toMatchObject({
      message: JSON.stringify(["ERR_ACCESS_DENIED", "ERR_ACCESS_DENIED", "ERR_ACCESS_DENIED", 0]),
    });
  });
});
