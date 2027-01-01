import type { Metadata, Viewport } from "next";
import "@fontsource-variable/ibm-plex-sans";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import { Shell } from "@/components/Shell";
import "./globals.css";

export const metadata: Metadata = {
  description: "Understand Kubernetes, find out what's wrong, and get YAML that's been checked.",
};

// Matches --bg, so a phone's browser bar blends in
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#131419" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">
        {/* Not in metadata, which would undo the title of each screen (see useTitle) */}
        <title>Kubelore: Kubernetes assistant</title>
        <Shell />
        {children}
      </body>
    </html>
  );
}
