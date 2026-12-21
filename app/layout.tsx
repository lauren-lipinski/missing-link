import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "The Missing Link",
  description:
    "A daily 5-round word-chain game. 25 seconds per round. One word connects both.",
  openGraph: {
    title: "The Missing Link",
    description:
      "5 rounds. 25 seconds each. Can you find the missing link?",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
