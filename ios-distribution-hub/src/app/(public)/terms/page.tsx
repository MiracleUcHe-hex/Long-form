import type { Metadata } from "next";
import { Prose } from "@/components/marketing/prose";

export const metadata: Metadata = { title: "Terms of service" };

export default function Terms() {
  return (
    <Prose title="Terms of service" intro="The rules for using iOS Distribution Hub.">
      <h2>Your account</h2>
      <p>You must give accurate information, keep your password private and be authorized to act for any organization you register. You are responsible for what members you invite do on the platform.</p>
      <h2>Your apps</h2>
      <p>You keep all rights to what you upload. You allow us to store and process it only as needed to provide the service. You confirm that your organization owns each app or is authorized to distribute it, and that it was signed with your organization’s own Apple Developer credentials.</p>
      <h2>Apple’s rules apply</h2>
      <p>You must follow the Apple Developer Program License Agreement and the agreements for any other Apple service you use. You may not use the platform to:</p>
      <ul>
        <li>sell, share or borrow signing certificates, provisioning profiles or API keys;</li>
        <li>distribute apps you have no right to distribute, or modified copies of someone else’s app;</li>
        <li>distribute enterprise-signed apps to anyone outside the organization they were signed for;</li>
        <li>upload malware, or probe or disrupt the service.</li>
      </ul>
      <h2>What we do not promise</h2>
      <p>Apple alone decides whether an app is approved and where it can be installed. We do not guarantee approval, installation on any device or uninterrupted service. Our validation does not replace Apple’s.</p>
      <h2>Plans and payment</h2>
      <p>Paid plans renew automatically through Paystack until cancelled. Cancelling stops the next renewal; the current period stays active until it ends.</p>
      <h2>Suspension</h2>
      <p>We may suspend an account or organization that breaks these terms, puts others at risk or is reported by Apple or a rights holder. We record the reason and will tell you unless the law prevents it.</p>
      <h2>Ending your use</h2>
      <p>You can stop using the service at any time. Download any builds you want to keep first.</p>
    </Prose>
  );
}
