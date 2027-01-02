"use client";

import { useEffect, useRef } from "react";
import { Mascot } from "./Mascot";

/** Makes the owl look at a point on the screen. */
function lookAt(owl: HTMLElement, x: number, y: number) {
  const box = owl.getBoundingClientRect();
  const [dx, dy] = [x - (box.left + box.width / 2), y - (box.top + box.height * 0.4)];
  // The pupils may move 3.5 within the drawing of 64, and only a little when the point is close
  const reach = 3.5 / Math.max(Math.hypot(dx, dy), box.width);
  owl.style.setProperty("--look-x", `${dx * reach}px`);
  owl.style.setProperty("--look-y", `${dy * reach}px`);
}

/** The owl, sitting on the top edge of the box around it. Its eyes follow the mouse. */
export function Greeter({ size, className = "" }: { size: number; className?: string }) {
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
    // The drawing has some empty space below the owl
    <div ref={owl} style={{ marginBottom: -size / 12 }} className={`greeter pointer-events-none absolute bottom-full ${className}`}>
      <Mascot size={size} />
    </div>
  );
}
