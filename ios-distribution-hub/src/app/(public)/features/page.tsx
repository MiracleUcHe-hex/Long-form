import type { Metadata } from "next";

export const metadata: Metadata = { title: "Features" };

const GROUPS: [string, [string, string][]][] = [
  ["Builds", [
    ["Direct, resumable uploads", "Files go from your browser to private storage in pieces. A dropped connection resumes instead of starting over, and you can cancel at any point."],
    ["Structure checks", "The archive, app bundle, Info.plist and main executable are all inspected. A renamed file does not pass."],
    ["Metadata extraction", "Name, bundle identifier, version, build, minimum iOS version, device families, SDK, icon, size and SHA-256 checksum."],
    ["Signing facts", "See the team and distribution type a build was signed for, with a warning when App Store Connect would refuse it."],
  ]],
  ["Releases", [
    ["App Store, Custom App and TestFlight", "One release record per build and method, with notes, recipient and history."],
    ["Delivery to your own account", "Send a validated build to App Store Connect using your organization's own API key."],
    ["Status from Apple only", "Submitted, in review, approved, available and rejected are set by what Apple reports for that exact build."],
    ["Clear hand-offs", "When a step has to be done by a person in App Store Connect or Apple Business Manager, we say so and explain how."],
  ]],
  ["Organization", [
    ["Per-member permissions", "Eight separate permissions, from uploading to billing. Nobody can grant access they do not have."],
    ["Audit log", "Uploads, downloads, releases, access changes and integration changes, with who and when."],
    ["Notifications", "Hear about failed validations, status changes, new members and billing changes in the app."],
    ["Verification", "Owners can submit registration documents for review and carry a verified mark."],
  ]],
  ["Security", [
    ["Isolated processing", "Every IPA is parsed in a separate process with no credentials, no write access and a strict time limit. App code is never run."],
    ["Encrypted credentials", "Apple keys are encrypted with AES-256-GCM and never sent back to a browser."],
    ["Private files", "Builds have no public address. Each download is authorized, logged and served through a link that expires after a minute."],
    ["Tenant isolation", "PostgreSQL Row Level Security keeps every organization's records separate."],
  ]],
];

export default function Features() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Features</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted">Everything between exporting an IPA and seeing it live, for teams that release their own apps.</p>
      {GROUPS.map(([group, items]) => (
        <section key={group} className="mt-12 grid gap-6 border-t pt-8 md:grid-cols-[12rem_1fr]">
          <h2 className="font-semibold">{group}</h2>
          <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
            {items.map(([title, text]) => <div key={title}><dt className="font-medium">{title}</dt><dd className="mt-1 text-sm text-muted">{text}</dd></div>)}
          </dl>
        </section>
      ))}
    </div>
  );
}
