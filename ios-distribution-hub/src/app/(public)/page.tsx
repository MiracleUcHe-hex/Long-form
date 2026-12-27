import { ArrowRight, Check, X } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { ReleaseTrack } from "@/components/app/release-track";
import { Plans } from "@/components/marketing/plans";
import { Button } from "@/components/ui/button";

const STEPS = [
  ["Upload your signed build", "Archive in Xcode with your own team and export an IPA. Drop it in; it goes straight to private storage."],
  ["We inspect it", "An isolated worker checks the archive and reads its bundle ID, version, devices, signing type and checksum."],
  ["You deliver it to Apple", "Connect your own App Store Connect key and send the build to your own account."],
  ["Apple decides", "Review, approval and availability come from Apple. We read those states and show them as they are."],
];

const FEATURES = [
  ["Caught before Apple sees it", "Simulator builds, missing versions, development signing and duplicate build numbers are flagged minutes after export, not after a failed submission."],
  ["Every build, on record", "Versions, build numbers, SHA-256 checksums, who uploaded what and when. Nothing is overwritten."],
  ["Access that fits the team", "Owners decide who can upload, download, release, manage billing or read the audit log."],
  ["Isolated by the database", "Row Level Security separates organizations in PostgreSQL itself, below the application code."],
];

const METHODS = [
  ["App Store", "Anyone with the App Store", "App Review"],
  ["Custom App", "Specific organizations, through Apple Business Manager", "App Review"],
  ["TestFlight", "Testers you invite", "Beta App Review for external testers"],
];

const FAQ = [
  ["Do you sign apps for me?", "No. You sign with your own Apple Developer team in Xcode or your CI system. We never provide certificates, share credentials or re-sign apps."],
  ["Can you make an IPA install on any iPhone?", "No, and nobody can legitimately promise that. Apps reach devices through the App Store, Custom Apps, TestFlight or your own organization's device management, under Apple's rules."],
  ["Do I need an Apple Developer account?", "To deliver a build, yes: your organization needs its own Apple Developer Program membership. You can upload and validate builds before you have connected it."],
  ["Which parts still happen in App Store Connect?", "Creating the app record, screenshots and descriptions, export compliance, and submitting for review. We show you when each one is waiting for you."],
  ["What happens to my API key?", "It is encrypted before it is stored, used only by our server to talk to Apple for your organization, and never shown again. You can revoke it in App Store Connect at any time."],
];

function Section({ id, title, intro, children }: { id: string; title: string; intro?: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="border-t">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <h2 id={`${id}-title`} className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h2>
        {intro && <p className="mt-3 max-w-2xl text-muted">{intro}</p>}
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}

export default function Landing() {
  return (
    <>
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-16 sm:px-6 sm:pt-24">
        <h1 className="max-w-3xl text-4xl font-semibold leading-[1.08] tracking-tight sm:text-6xl">Know where every iOS build stands.</h1>
        <p className="mt-5 max-w-2xl text-lg text-muted">
          One place for your organization to validate, version and track its own iOS apps, from the first IPA to the moment Apple makes it available.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg"><Link href="/register">Create your organization <ArrowRight /></Link></Button>
          <Button asChild size="lg" variant="outline"><Link href="/docs">Read the docs</Link></Button>
        </div>
        <figure className="mt-14 rounded-lg border bg-surface p-5 sm:p-8">
          <ReleaseTrack status="in_review" />
          <figcaption className="mt-6 border-t pt-4 text-sm text-muted">
            The path every release follows. Green steps are the ones Apple has confirmed; we never fill them in ourselves.
          </figcaption>
        </figure>
      </section>

      <Section id="what" title="A release desk, not a signing service">
        <div className="grid gap-px overflow-hidden rounded-lg border bg-border md:grid-cols-2">
          {([
            ["What it does", Check, "text-ok", ["Checks the real structure of every IPA", "Keeps versions, checksums and history together", "Delivers your signed builds to your own Apple account", "Shows review status as Apple reports it"]],
            ["What it will not do", X, "text-bad", ["Sell, share or lend signing certificates", "Re-sign apps, yours or anyone else's", "Distribute enterprise builds to the public", "Claim an approval Apple has not given"]],
          ] as const).map(([title, Icon, color, items]) => (
            <div key={title} className="bg-surface p-6">
              <h3 className="font-medium">{title}</h3>
              <ul className="mt-4 space-y-2.5 text-sm text-muted">
                {items.map((item) => <li key={item} className="flex gap-2.5"><Icon aria-hidden className={`mt-0.5 size-4 shrink-0 ${color}`} />{item}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </Section>

      <Section id="how" title="How it works">
        <ol className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([title, text], i) => (
            <li key={title}>
              <span className="font-mono text-sm text-subtle">{i + 1}</span>
              <h3 className="mt-2 font-medium">{title}</h3>
              <p className="mt-1.5 text-sm text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="features" title="Built for the people who ship">
        <dl className="grid gap-x-12 gap-y-10 md:grid-cols-2">
          {FEATURES.map(([title, text]) => (
            <div key={title}><dt className="font-medium">{title}</dt><dd className="mt-1.5 text-muted">{text}</dd></div>
          ))}
        </dl>
        <Link href="/features" className="mt-10 inline-flex items-center gap-1.5 text-sm underline underline-offset-4">All features <ArrowRight className="size-4" /></Link>
      </Section>

      <Section id="distribution" title="Three routes, all of them Apple's" intro="Choose a method for each release. Which ones you can use depends on your organization's own agreements with Apple.">
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full min-w-xl text-left text-sm">
            <thead className="bg-surface text-xs text-muted"><tr>{["Method", "Who can install it", "Who approves it"].map((h) => <th key={h} scope="col" className="border-b px-5 py-3 font-medium">{h}</th>)}</tr></thead>
            <tbody>{METHODS.map(([method, who, review]) => (
              <tr key={method} className="border-b last:border-0"><th scope="row" className="px-5 py-4 font-medium">{method}</th><td className="px-5 py-4 text-muted">{who}</td><td className="px-5 py-4 text-muted">{review}</td></tr>
            ))}</tbody>
          </table>
        </div>
      </Section>

      <Section id="pricing" title="Pricing" intro="Start free. Move up when you have more apps or bigger builds."><Plans /></Section>

      <Section id="faq" title="Questions">
        <div className="max-w-3xl divide-y border-y">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group py-4">
              <summary className="flex list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">{q}<span aria-hidden className="text-xl font-light text-muted group-open:rotate-45">+</span></summary>
              <p className="mt-2 pr-8 text-muted">{a}</p>
            </details>
          ))}
        </div>
      </Section>
    </>
  );
}
