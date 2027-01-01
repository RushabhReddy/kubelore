"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadPractice } from "@/chat/client";
import type { Practice } from "@/chat/types";

/** The next practice task, on the home screen. */
export function PracticeCard() {
  const [practice, setPractice] = useState<Practice | null>(null);
  useEffect(() => {
    loadPractice().then(setPractice, () => {}); // The home screen works without it
  }, []);

  const tasks = practice?.parts.flatMap((part) => part.tasks) ?? [];
  const next = tasks.find((task) => task.id === practice?.next);
  return (
    // Keeps its place while loading, so nothing jumps
    <div className="mt-6 min-h-19">
      {next && (
        <Link href={`/practice/${next.id}`} className="reveal flex min-h-19 items-center justify-between gap-4 rounded-lg border border-line bg-surface px-4 py-3 transition-colors hover:bg-hover">
          <span>
            <span className="block font-medium">CKA practice: {next.title}</span>
            <span className="text-sm text-muted">{tasks.filter((task) => task.solved).length} of {tasks.length} solved, about {next.minutes} minutes</span>
          </span>
          <span aria-hidden="true" className="text-xl text-accent">→</span>
        </Link>
      )}
    </div>
  );
}
