import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { Shell } from "@/components/Shell";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kubelore: Kubernetes assistant",
  description: "Understand Kubernetes, find out what's wrong, and get YAML that's been checked.",
};

// Matches --bg, so a phone's browser bar blends in
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#151716" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={GeistSans.variable}>
      <body className="font-sans antialiased">
        <Shell />
        {children}
      </body>
    </html>
  );
}
