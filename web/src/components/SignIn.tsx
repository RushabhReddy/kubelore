"use client";

import { useSearchParams } from "next/navigation";
import { Mascot } from "./Mascot";

/** Shown instead of everything else until someone signs in. */
export function SignIn() {
  const failed = useSearchParams().get("signin") === "failed";
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="w-full max-w-sm">
        <Mascot size={56} />
        <h1 className="mt-5 text-2xl font-medium tracking-tight">Sign in to Kubelore</h1>
        <p className="mt-2 text-muted">
          Ask about Kubernetes, find out what’s wrong, and practise for the CKA. Your chats and progress are saved to your account.
        </p>
        {failed && <p role="alert" className="mt-5 text-sm text-danger">Signing in didn’t work. Please try again.</p>}
        {/* Not a Link, which could load it before anyone clicks */}
        <a
          href="/auth/login"
          className="mt-6 flex min-h-12 items-center justify-center gap-2.5 rounded-md bg-accent px-4 font-medium text-on-accent transition-opacity hover:opacity-90"
        >
          <svg aria-hidden width={20} height={20} viewBox="0 0 16 16" fill="currentColor">
            <path d="M8 0a8 8 0 0 0-2.53 15.590c.4.070.55-.170.55-.380v-1.490c-2.010.370-2.530-.490-2.690-.940-.090-.230-.480-.940-.820-1.130-.280-.150-.680-.520-.010-.530.630-.010 1.080.580 1.230.820.720 1.210 1.870.870 2.330.660.070-.520.280-.870.510-1.070-1.780-.200-3.640-.890-3.640-3.950 0-.870.310-1.590.820-2.150-.080-.200-.360-1.020.080-2.120 0 0 .670-.210 2.200.820a7.600 7.600 0 0 1 4 0c1.530-1.040 2.200-.820 2.200-.820.440 1.100.160 1.920.080 2.120.510.560.820 1.270.820 2.150 0 3.070-1.870 3.750-3.650 3.950.290.250.540.730.540 1.480v2.200c0 .210.150.460.550.380A8 8 0 0 0 8 0z" />
          </svg>
          Sign in with GitHub
        </a>
        <p className="mt-4 text-sm text-muted">
          Kubelore only sees your public GitHub profile. Your messages are sent to Groq or Google to be answered, so don’t paste anything confidential.
        </p>
      </div>
    </main>
  );
}
