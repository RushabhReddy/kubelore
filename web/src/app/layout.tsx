import { cookies } from "next/headers";
import type { Metadata, Viewport } from "next";
import "@fontsource-variable/ibm-plex-sans";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import { SESSION } from "@/auth/cookies";
import { readSession } from "@/auth/session";
import { loginSettings } from "@/auth/settings";
import { Shell } from "@/components/Shell";
import { SignIn } from "@/components/SignIn";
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

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = (await cookies()).get(SESSION)?.value;
  const settings = loginSettings();
  const user = settings && readSession(session, settings.sessionSecret);
  return (
    <html lang="en">
      <body className="font-sans antialiased">
        {/* Not in metadata, which would undo the title of each screen (see useTitle) */}
        <title>Kubelore: Kubernetes assistant</title>
        {settings && !user ? <SignIn /> : <Shell userName={user?.name} />}
        {children}
      </body>
    </html>
  );
}
