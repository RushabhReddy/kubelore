"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { Mascot } from "./Mascot";
import { Wordmark } from "./Wordmark";

/** Makes the owl look at a point on the screen. */
function lookAt(owl: HTMLElement, x: number, y: number) {
  const box = owl.getBoundingClientRect();
  const [dx, dy] = [x - (box.left + box.width / 2), y - (box.top + box.height * 0.4)];
  // The pupils may move 3.5 within the drawing of 64, and only a little when the point is close
  const reach = 3.5 / Math.max(Math.hypot(dx, dy), box.width);
  owl.style.setProperty("--look-x", `${dx * reach}px`);
  owl.style.setProperty("--look-y", `${dy * reach}px`);
}

/** Shown instead of everything else until someone signs in. */
export function SignIn() {
  const failed = useSearchParams().get("signin") === "failed";
  const owl = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const follow = (event: PointerEvent) => {
      if (owl.current && event.pointerType === "mouse") lookAt(owl.current, event.clientX, event.clientY);
    };
    window.addEventListener("pointermove", follow);
    return () => window.removeEventListener("pointermove", follow);
  }, []);

  return (
    <main className="sign-in grid min-h-dvh lg:grid-cols-2">
      <div className="flex flex-col px-6 pt-6 pb-12 sm:px-12 sm:pt-10 lg:px-16">
        <div className="mx-auto flex w-full max-w-lg items-center gap-2">
          <Mascot size={36} />
          <Wordmark height={17} />
        </div>
        <div className="mx-auto my-auto w-full max-w-lg pt-14 lg:py-14">
          <h1 className="text-4xl font-semibold tracking-tight leading-[1.1] text-balance sm:text-5xl sm:leading-[1.1]">Get better at Kubernetes</h1>
          <p className="mt-4 max-w-md text-lg text-muted text-pretty">
            Kubelore explains things simply, helps you fix broken Pods, and practises real interview questions with you.
          </p>
          {failed && <p role="alert" className="mt-5 text-danger">Signing in didn’t work. Please try again.</p>}
          {/* Not a Link, which could load it before anyone clicks */}
          <a
            href="/auth/login"
            className="sign-in-button mt-8 flex min-h-12 items-center justify-center gap-2.5 rounded-md bg-accent px-6 sm:w-fit font-medium text-on-accent transition-opacity hover:opacity-90"
          >
            <svg aria-hidden width={20} height={20} viewBox="0 0 16 16" fill="currentColor">
              <path d="M8 0a8 8 0 0 0-2.53 15.590c.4.070.55-.170.55-.380v-1.490c-2.010.370-2.530-.490-2.690-.940-.090-.230-.480-.940-.820-1.130-.280-.150-.680-.520-.010-.530.630-.010 1.080.580 1.230.820.720 1.210 1.870.870 2.330.660.070-.520.280-.870.510-1.070-1.780-.200-3.640-.890-3.640-3.950 0-.870.310-1.590.820-2.150-.080-.200-.360-1.020.080-2.120 0 0 .670-.210 2.200.820a7.600 7.600 0 0 1 4 0c1.530-1.040 2.200-.820 2.200-.820.440 1.100.160 1.920.080 2.120.510.560.820 1.270.820 2.150 0 3.070-1.870 3.750-3.650 3.950.290.250.540.730.540 1.480v2.200c0 .210.150.460.550.380A8 8 0 0 0 8 0z" />
            </svg>
            Sign in with GitHub
          </a>
          <p className="mt-4 max-w-md text-sm text-muted">
            Kubelore only sees your public GitHub profile. Your messages are sent to Groq or Google to be answered, so don’t paste anything confidential.
          </p>
        </div>
      </div>
      <Example>
        <div ref={owl} className={`greeter absolute right-8 bottom-full -mb-2 ${failed ? "sorry" : ""}`}>
          <Mascot size={96} />
        </div>
      </Example>
    </main>
  );
}

const code = "rounded-[3px] bg-hover px-1.5 py-0.5 font-mono text-[0.9em] whitespace-nowrap";

/** A piece of a practice interview, so that people see what Kubelore does before they sign in. */
function Example({ children }: { children: React.ReactNode }) {
  return (
    <figure className="grid place-items-center border-t border-line bg-side px-6 pt-28 pb-12 sm:px-12 lg:border-t-0 lg:border-l lg:py-28">
      <div className="relative w-full max-w-lg rounded-xl border border-line bg-bg p-6 sm:p-8">
        {children}
        <figcaption className="text-sm text-muted">Example from a practice interview</figcaption>
        <div className="mt-5 space-y-5 leading-relaxed">
          <p className="font-semibold">
            A Pod is in <code className={code}>CrashLoopBackOff</code>. What do you do?
          </p>
          <p className="ml-auto w-fit max-w-[85%] rounded-lg bg-hover px-4 py-2.5">
            I’d check the logs and describe the Pod to see what’s happening.
          </p>
          <p>
            Good start, those are the right two commands. Add <code className={code}>--previous</code> to the logs, or you may only see the new
            container and not the one that crashed.
          </p>
          <div>
            <p className="font-semibold">How you could say it:</p>
            <blockquote className="mt-2 border-l-2 border-accent pl-4 text-muted">
              “I start with <code className={code}>kubectl logs --previous</code>, because that shows the container that crashed. Then I describe the Pod
              for the exit code and the events.”
            </blockquote>
          </div>
        </div>
      </div>
    </figure>
  );
}
