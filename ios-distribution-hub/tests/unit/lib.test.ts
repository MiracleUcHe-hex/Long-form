import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { beforeAll, expect, test } from "vitest";
import { fromBetaState, fromVersionState } from "@/integrations/apple/status";
import { validSignature } from "@/integrations/paystack/client";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { can, memberChangeProblem, type Membership, type Permission } from "@/lib/permissions";
import { formatBytes, safeNext } from "@/lib/utils";

beforeAll(() => {
  Object.assign(process.env, { SUPABASE_URL: "http://localhost", SUPABASE_PUBLISHABLE_KEY: "x", SUPABASE_SECRET_KEY: "x", CREDENTIALS_ENCRYPTION_KEY: randomBytes(32).toString("base64") });
});

test("secrets round-trip, and fail when altered or moved to another organization", () => {
  const org = randomUUID();
  const sealed = encryptSecret("private key", org);
  expect(sealed).not.toContain("private");
  expect(encryptSecret("private key", org)).not.toBe(sealed);
  expect(decryptSecret(sealed, org)).toBe("private key");
  expect(() => decryptSecret(sealed, randomUUID())).toThrow();
  const parts = sealed.split(".");
  parts[3] = Buffer.from("tampered!!!").toString("base64");
  expect(() => decryptSecret(parts.join("."), org)).toThrow();
});

test("webhook signatures", () => {
  const body = '{"event":"charge.success"}';
  const good = createHmac("sha512", "secret").update(body).digest("hex");
  expect(validSignature(body, good, "secret")).toBe(true);
  expect(validSignature(body + " ", good, "secret")).toBe(false);
  expect(validSignature(body, good, "other")).toBe(false);
  for (const bad of [null, "", "abc", good.slice(1), "z".repeat(128)]) expect(validSignature(body, bad, "secret")).toBe(false);
});

const member = (role: "owner" | "member", permissions: Permission[] = [], user_id = randomUUID()): Membership => ({ id: randomUUID(), user_id, role, permissions });
test("permissions and escalation rules", () => {
  expect(can(member("owner"), "billing.manage")).toBe(true);
  expect(can(member("member"), "billing.manage")).toBe(false);
  const manager = member("member", ["members.manage", "apps.upload"]);
  expect(memberChangeProblem(member("owner"), member("owner"))).toBeNull();
  expect(memberChangeProblem(member("member"), member("member"))).not.toBeNull();
  expect(memberChangeProblem(manager, member("owner"))).not.toBeNull();
  expect(memberChangeProblem(manager, manager, { role: "member", permissions: [] })).not.toBeNull();
  expect(memberChangeProblem(manager, null, { role: "member", permissions: ["billing.manage"] })).not.toBeNull();
  expect(memberChangeProblem(manager, null, { role: "member", permissions: ["apps.upload"] })).toBeNull();
});

test("only Apple's own approval states count as approved or available", () => {
  expect(fromVersionState("READY_FOR_DISTRIBUTION")?.status).toBe("available");
  expect(fromVersionState("PENDING_DEVELOPER_RELEASE")?.status).toBe("approved");
  expect(fromVersionState("WAITING_FOR_REVIEW")?.status).toBe("submitted");
  expect(fromBetaState("BETA_REJECTED")?.status).toBe("rejected");
  expect(fromVersionState("SOMETHING_NEW")).toBeNull();
  expect(fromBetaState("")).toBeNull();
});

test("safe redirects and readable sizes", () => {
  expect(safeNext("/org/1?x=2")).toBe("/org/1?x=2");
  for (const bad of ["//evil.example", "/\\evil.example", "https://evil.example", "javascript:alert(1)", "", null, ["/a"]]) expect(safeNext(bad)).toBe("/dashboard");
  expect(formatBytes(0)).toBe("0 B");
  expect(formatBytes(52_428_800)).toBe("50 MB");
});
