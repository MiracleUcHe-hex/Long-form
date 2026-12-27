import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { connection } from "next/server";
import { Toaster } from "sonner";
import "./globals.css";

const sans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "iOS Distribution Hub", template: "%s · iOS Distribution Hub" },
  description: "Validate, version and track your organization's own iOS builds, from upload to App Store Connect.",
};
export const viewport: Viewport = { themeColor: "#09090a", colorScheme: "dark", viewportFit: "cover" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  await connection(); // every response needs its own CSP nonce, so nothing is prerendered
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} antialiased`}>
      <body className="min-h-dvh">
        {children}
        <Toaster theme="dark" position="bottom-right" toastOptions={{ style: { background: "var(--raised)", border: "1px solid var(--border)" } }} />
      </body>
    </html>
  );
}
