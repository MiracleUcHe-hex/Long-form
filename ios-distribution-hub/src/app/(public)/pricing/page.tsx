import type { Metadata } from "next";
import { Plans } from "@/components/marketing/plans";

export const metadata: Metadata = { title: "Pricing" };

export default function Pricing() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Pricing</h1>
      <p className="mb-10 mt-4 max-w-2xl text-lg text-muted">Every plan includes validation, release tracking and the App Store Connect connection. Plans differ in how much you can store and who can join.</p>
      <Plans />
      <ul className="mt-8 max-w-3xl list-disc space-y-2 pl-5 text-sm text-muted">
        <li>Payments are handled by Paystack. We never see your card details.</li>
        <li>Cancel any time. Your plan stays active until the end of the period you paid for.</li>
        <li>After that you move to Free. Existing builds are kept; new uploads follow the Free limits.</li>
        <li>Apple Developer Program membership is separate and is paid to Apple.</li>
      </ul>
    </div>
  );
}
