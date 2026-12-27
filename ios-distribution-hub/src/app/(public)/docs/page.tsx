import type { Metadata } from "next";
import { Prose } from "@/components/marketing/prose";

export const metadata: Metadata = { title: "Documentation" };

const TOC = [["start", "Get started"], ["build", "Export a build"], ["checks", "What validation checks"], ["apple", "Connect App Store Connect"], ["release", "Create a release"], ["custom", "Custom Apps and Apple Business Manager"], ["statuses", "Statuses"], ["team", "Team permissions"], ["trouble", "Troubleshooting"]];

export default function Docs() {
  return (
    <Prose title="Documentation" intro="From an empty account to a tracked release.">
      <nav aria-label="On this page"><ul>{TOC.map(([id, label]) => <li key={id}><a href={`#${id}`}>{label}</a></li>)}</ul></nav>

      <h2 id="start">Get started</h2>
      <ol>
        <li>Create an account and confirm your email address.</li>
        <li>Create your organization. You become its owner.</li>
        <li>Upload an IPA. The application record is created from the build itself.</li>
      </ol>

      <h2 id="build">Export a build</h2>
      <p>You sign your own app with your own Apple Developer team. We never sign or re-sign it.</p>
      <ol>
        <li>In Xcode, choose <strong>Any iOS Device</strong> as the destination, then <strong>Product → Archive</strong>.</li>
        <li>In the Organizer, choose <strong>Distribute App</strong>, then <strong>Custom → App Store Connect → Export</strong>.</li>
        <li>Upload the exported <code>.ipa</code> file here.</li>
      </ol>
      <p>With <code>xcodebuild -exportArchive</code>, set <code>method</code> to <code>app-store-connect</code> in your export options.</p>

      <h2 id="checks">What validation checks</h2>
      <ul>
        <li>The file is a real, undamaged IPA with exactly one app in it.</li>
        <li>It has a valid bundle identifier, version and build number.</li>
        <li>Its main executable is built for iOS devices, not the Simulator.</li>
        <li>This version and build number has not been uploaded before.</li>
      </ul>
      <p>Development, ad hoc and enterprise signing produce a warning, because App Store Connect does not accept those builds. Validation here does not replace Apple’s own checks.</p>

      <h2 id="apple">Connect App Store Connect</h2>
      <ol>
        <li>In App Store Connect, open <strong>Users and Access → Integrations → App Store Connect API</strong>. The Account Holder may need to request access first.</li>
        <li>Create a <strong>team key</strong>. The <strong>App Manager</strong> role can deliver builds and read review status.</li>
        <li>Download the <code>.p8</code> file. Apple lets you download it only once.</li>
        <li>In your organization, open <strong>Integrations</strong> and enter the issuer ID, key ID and key file.</li>
      </ol>
      <p>We check the key with Apple before saving it, encrypt it, and never display it again. To cut off access immediately, revoke the key in App Store Connect.</p>

      <h2 id="release">Create a release</h2>
      <p>A release ties one build to one distribution method. Once a build is attached you can deliver it to App Store Connect from the release page. Apple then processes it, which can take from a few minutes to over an hour.</p>
      <p><strong>These steps are yours to do in App Store Connect:</strong> create the app record, fill in the listing, answer export compliance, select the build and submit it for review. Apple requires a person in your organization to do them.</p>

      <h2 id="custom">Custom Apps and Apple Business Manager</h2>
      <p>A Custom App is available only to organizations you name. It goes through App Review like any other app.</p>
      <ol>
        <li>Ask the receiving organization for its Organization ID, shown in Apple Business Manager’s settings, and ask it to turn on Custom Apps.</li>
        <li>In App Store Connect, open the app’s <strong>Pricing and Availability</strong> page and choose private distribution, then add that Organization ID.</li>
        <li>Submit for review as usual.</li>
        <li>Once approved, the organization gets the app in Apple Business Manager and assigns it to people or devices, usually through device management.</li>
      </ol>
      <p>Distribution inside Apple Business Manager is managed by the receiving organization, so this platform cannot see or control it.</p>

      <h2 id="statuses">Statuses</h2>
      <p><strong>Draft, Uploaded, Validating, Ready for submission</strong> and <strong>Failed</strong> describe work on this platform. <strong>Submitted, In review, Approved, Available</strong> and <strong>Rejected</strong> are only ever set from what App Store Connect reports for that exact version and build. Nobody, including our administrators, can set them by hand.</p>

      <h2 id="team">Team permissions</h2>
      <p>Owners can do everything. Members can see applications and releases, and get each further permission separately: upload, download, manage apps, manage releases, integrations, team, billing and activity.</p>

      <h2 id="trouble">Troubleshooting</h2>
      <h3>“This build is not signed for App Store Connect”</h3>
      <p>The build was exported for development, ad hoc or enterprise distribution. Export the same archive again with the App Store Connect method.</p>
      <h3>“No app with the bundle identifier … exists”</h3>
      <p>Create the app record in App Store Connect first, with exactly the same bundle identifier.</p>
      <h3>The status has not changed</h3>
      <p>We check with Apple regularly, and you can press <strong>Sync now</strong> on the Integrations page. A status applies only when the build selected in App Store Connect is the one in your release.</p>
    </Prose>
  );
}
