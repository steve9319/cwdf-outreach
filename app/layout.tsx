import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import { OutreachProvider } from "@/components/providers/outreach-provider";
import { ServiceWorkerRegistration } from "@/components/service-worker";
import { deploymentMode } from "@/lib/config";

const font = Atkinson_Hyperlegible({ subsets: ["latin"], weight: ["400", "700"] });

export const metadata: Metadata = {
  title: { default: "CDWF Outreach", template: "%s · CDWF Outreach" },
  description: "Household outreach and assistance management for community volunteers. Test environment. Do not enter real resident data.",
  applicationName: "CDWF Outreach",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "CDWF Outreach", statusBarStyle: "default" },
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#0e2a47",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${font.className} bg-paper text-ink antialiased`}>
        <OutreachProvider mode={deploymentMode()}>
          <Suspense fallback={<p className="p-6 text-lg">Loading…</p>}>{children}</Suspense>
        </OutreachProvider>
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
