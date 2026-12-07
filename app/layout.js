import { Bricolage_Grotesque, Geist } from "next/font/google";
import AppShell from "@/components/AppShell";
import { DataProvider } from "@/components/DataProvider";
import "./globals.css";

const display = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"], weight: ["500", "700", "800"] });
const body = Geist({ variable: "--font-geist", subsets: ["latin"] });

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata = {
  metadataBase: new URL(siteUrl),
  title: "Alerted — your year in alerts",
  description: "Turn your bank statement into a Wrapped-style story. Everything happens on your device — nothing is uploaded.",
  applicationName: "Alerted",
  openGraph: {
    title: "Alerted — your year in alerts",
    description: "Your bank statement as a Wrapped-style story. Nothing leaves your device.",
    siteName: "Alerted",
    type: "website",
    locale: "en_NG",
  },
  twitter: { card: "summary_large_image", title: "Alerted — your year in alerts", description: "Your bank statement as a Wrapped-style story. Nothing leaves your device." },
  appleWebApp: { title: "Alerted", statusBarStyle: "black-translucent" },
};

export const viewport = { themeColor: "#0d0d12" };

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">
        <DataProvider>
          <AppShell>{children}</AppShell>
        </DataProvider>
      </body>
    </html>
  );
}
