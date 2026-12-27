import type { Metadata } from "next";
import { Prose } from "@/components/marketing/prose";

export const metadata: Metadata = { title: "Privacy policy" };

export default function Privacy() {
  return (
    <Prose title="Privacy policy" intro="What we store, why, and who else is involved.">
      <h2>What we store</h2>
      <ul>
        <li><strong>Account:</strong> your name, email address and a hashed password.</li>
        <li><strong>Organization:</strong> the details and verification documents its owners provide.</li>
        <li><strong>Builds:</strong> uploaded IPA files, and the metadata and icon read from them.</li>
        <li><strong>Apple connection:</strong> issuer ID, key ID and the private API key, which is encrypted.</li>
        <li><strong>Billing:</strong> plan, amounts, dates and Paystack references. Card details go to Paystack only.</li>
        <li><strong>Activity:</strong> actions in your organization, with the time, the person and their IP address.</li>
      </ul>
      <h2>Why</h2>
      <p>To run the service you asked for, keep it secure, meet legal duties and answer support requests. We do not sell personal data, show advertising or use tracking cookies. The only cookies we set keep you signed in.</p>
      <h2>Who else processes it</h2>
      <ul>
        <li><strong>Supabase</strong> hosts the database, sign-in and files.</li>
        <li><strong>Our hosting provider</strong> runs the website and processing workers.</li>
        <li><strong>Paystack</strong> processes payments.</li>
        <li><strong>Apple</strong> receives builds and requests only when your organization connects its account.</li>
      </ul>
      <h2>Who can see it</h2>
      <p>Members of your organization, according to their permissions. Platform administrators can see account, organization and application records to run the service, and their actions are logged. They cannot see your Apple private key.</p>
      <h2>How long we keep it</h2>
      <p>Rejected uploads are deleted straight away. Builds are kept until your team deletes them. Audit and payment records are kept as long as the law requires.</p>
      <h2>Your choices</h2>
      <p>You can correct your name in your account settings. Depending on where you live, you may also have the right to access, correct, export or erase your data. Contact the platform operator to ask.</p>
    </Prose>
  );
}
