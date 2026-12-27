import { randomUUID } from "node:crypto";
import { expect, inject, test } from "vitest";
import { Browser, createUser, db, PASSWORD, waitFor } from "../helpers/client";

const MAIL = "http://127.0.0.1:54324/api/v1";
async function linkFrom(email: string, type: string) {
  return waitFor(`${type} email`, async () => {
    const { messages } = await (await fetch(`${MAIL}/search?query=${encodeURIComponent(`to:${email}`)}`)).json();
    for (const { ID } of messages) {
      const { HTML } = await (await fetch(`${MAIL}/message/${ID}`)).json();
      const match = HTML.match(/\/auth\/confirm\?[^"]+/)?.[0].replaceAll("&amp;", "&");
      if (match?.includes(`type=${type}`)) return match as string;
    }
  });
}

test("register, confirm email, sign in, recover password, sign out", async () => {
  const email = `t-${randomUUID()}@example.test`;
  const browser = new Browser();
  expect((await browser.call("POST", "/auth/register", { full_name: "Ada", email, password: PASSWORD })).status).toBe(200);
  expect((await browser.call("POST", "/auth/login", { email, password: PASSWORD })).body.error?.code).toBe("EMAIL_NOT_CONFIRMED");

  const confirm = await browser.fetch(await linkFrom(email, "email"));
  expect(confirm.headers.get("location")).toBe(`${inject("appUrl")}/dashboard`);
  expect((await browser.fetch("/account")).status).toBe(200);
  const { data: profile } = await db.from("profiles").select("full_name, platform_role").eq("email", email).single();
  expect(profile).toEqual({ full_name: "Ada", platform_role: "user" });

  // A signed-in session alone may not use the recovery endpoint.
  expect((await browser.call("POST", "/auth/reset-password", { password: "another-password-1" })).body.error?.code).toBe("RECOVERY_EXPIRED");

  await browser.call("POST", "/auth/logout");
  expect((await browser.fetch("/account")).headers.get("location")).toContain("/login?next=%2Faccount");

  const other = new Browser();
  expect((await other.call("POST", "/auth/forgot-password", { email })).status).toBe(200);
  const link = await linkFrom(email, "recovery");
  expect((await other.fetch(link)).headers.get("location")).toContain("/reset-password");
  expect((await other.call("POST", "/auth/reset-password", { password: "another-password-1" })).status).toBe(200);
  expect((await new Browser().fetch(link)).headers.get("location")).toContain("error=link"); // single use
  expect((await new Browser().call("POST", "/auth/login", { email, password: PASSWORD })).status).toBe(401);
  expect((await new Browser().call("POST", "/auth/login", { email, password: "another-password-1" })).status).toBe(200);
});

test("registration does not reveal existing accounts, and roles cannot be chosen", async () => {
  const user = await createUser();
  const again = await new Browser().call("POST", "/auth/register", { full_name: "Eve", email: user.email, password: PASSWORD });
  expect(again.status).toBe(200);
  const email = `t-${randomUUID()}@example.test`;
  await new Browser().call("POST", "/auth/register", { full_name: "Eve", email, password: PASSWORD, platform_role: "super_admin", options: { data: { platform_role: "super_admin" } } });
  const { data } = await db.from("profiles").select("platform_role").eq("email", email).single();
  expect(data?.platform_role).toBe("user");
});

test("session cookies are HttpOnly and SameSite", async () => {
  const user = await createUser();
  const response = await new Browser().call("POST", "/auth/login", { email: user.email, password: PASSWORD });
  const cookies = response.headers.getSetCookie();
  expect(cookies.length).toBeGreaterThan(0);
  for (const cookie of cookies) expect(cookie).toMatch(/HttpOnly.*SameSite=lax|SameSite=lax.*HttpOnly/i);
});

test("password guessing is limited per account, whatever the source address", async () => {
  const user = await createUser();
  const codes: number[] = [];
  for (let i = 0; i < 11; i++) codes.push((await new Browser().call("POST", "/auth/login", { email: user.email, password: "wrong-password" })).status);
  expect(codes[0]).toBe(401);
  expect(codes.at(-1)).toBe(429);
});

test("cross-origin writes and anonymous calls are refused", async () => {
  const user = await createUser();
  const body = JSON.stringify({ name: "Forged" });
  const forged = await user.browser.fetch("/api/orgs", { method: "POST", body, headers: { "content-type": "application/json", origin: "https://evil.example" } });
  expect(forged.status).toBe(403);
  expect((await new Browser().call("POST", "/orgs", { name: "Anonymous" })).status).toBe(401);
  for (const path of ["/dashboard", "/admin", "/account"]) expect((await new Browser().fetch(path)).headers.get("location")).toContain("/login");
});

test("login ignores an off-site destination", async () => {
  const user = await createUser();
  for (const next of ["https://evil.example", "//evil.example", "/\\evil.example"]) {
    const html = await (await new Browser().fetch(`/login?next=${encodeURIComponent(next)}`)).text();
    expect(html).not.toContain(`action="${next}`);
  }
  expect((await user.browser.fetch("/login")).headers.get("location")).toMatch(/\/dashboard$/);
});
