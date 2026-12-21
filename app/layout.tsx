import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://missing-link-zeta.vercel.app"
  ),
  title: "The Missing Link — Daily Word Chain Game",
  description:
    "A daily 5-round word-chain game. 40 seconds per round. One word connects both.",
  openGraph: {
    title: "The Missing Link",
    description:
      "5 rounds. 40 seconds each. Can you find the missing link?",
    type: "website",
    siteName: "The Missing Link",
  },
  twitter: {
    card: "summary_large_image",
    title: "The Missing Link",
    description:
      "5 rounds. 40 seconds each. Can you find the missing link?",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
