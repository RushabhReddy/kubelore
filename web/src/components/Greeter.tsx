"use client";

import { useEffect, useRef } from "react";
import { Mascot } from "./Mascot";

/** Makes the axolotl look at a point on the screen. */
function lookAt(mascot: HTMLElement, x: number, y: number) {
  const box = mascot.getBoundingClientRect();
  const [dx, dy] = [x - (box.left + box.width / 2), y - (box.top + box.height * 0.6)];
  // Only a little when the point is close. The face is wide, so it can turn further sideways than up or down.
  const distance = Math.max(Math.hypot(dx, dy), box.width);
  mascot.style.setProperty("--look-x", `${(dx / distance) * 3}px`);
  mascot.style.setProperty("--look-y", `${(dy / distance) * 2}px`);
}

/** Straight ahead again. */
function lookAhead(mascot: HTMLElement) {
  mascot.style.removeProperty("--look-x");
  mascot.style.removeProperty("--look-y");
}

/** The axolotl, looking over the top edge of the box around it. Its eyes follow the mouse. */
export function Greeter({ size, className = "" }: { size: number; className?: string }) {
  const mascot = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const follow = (event: PointerEvent) => {
      if (mascot.current && event.pointerType === "mouse") lookAt(mascot.current, event.clientX, event.clientY);
    };
    const leave = () => mascot.current && lookAhead(mascot.current);
    const page = document.documentElement;
    window.addEventListener("pointermove", follow);
    page.addEventListener("pointerleave", leave);
    return () => {
      window.removeEventListener("pointermove", follow);
      page.removeEventListener("pointerleave", leave);
    };
  }, []);

  return (
    // The drawing has some empty space below the head
    <div ref={mascot} style={{ marginBottom: -size / 8 }} className={`greeter pointer-events-none absolute bottom-full ${className}`}>
      <Mascot size={size} hands />
    </div>
  );
}
