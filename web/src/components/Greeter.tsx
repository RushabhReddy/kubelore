"use client";

import { useEffect, useRef } from "react";
import { Mascot } from "./Mascot";

/** Makes the axolotl look at a point on the screen. */
function lookAt(mascot: HTMLElement, x: number, y: number) {
  const box = mascot.getBoundingClientRect();
  const [dx, dy] = [x - (box.left + box.width / 2), y - (box.top + box.height * 0.4)];
  // The eyes may move 3.5 within the drawing of 64, and only a little when the point is close
  const reach = 3.5 / Math.max(Math.hypot(dx, dy), box.width);
  mascot.style.setProperty("--look-x", `${dx * reach}px`);
  mascot.style.setProperty("--look-y", `${dy * reach}px`);
}

/** The axolotl, looking over the top edge of the box around it. Its eyes follow the mouse. */
export function Greeter({ size, className = "" }: { size: number; className?: string }) {
  const mascot = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const follow = (event: PointerEvent) => {
      if (mascot.current && event.pointerType === "mouse") lookAt(mascot.current, event.clientX, event.clientY);
    };
    window.addEventListener("pointermove", follow);
    return () => window.removeEventListener("pointermove", follow);
  }, []);

  return (
    // The drawing has some empty space below the head
    <div ref={mascot} style={{ marginBottom: -size / 8 }} className={`greeter pointer-events-none absolute bottom-full ${className}`}>
      <Mascot size={size} hands />
    </div>
  );
}
