"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadPractice } from "@/chat/client";
import type { Practice } from "@/chat/types";
import { Message } from "./Message";

export function PracticeHome() {
  const [practice, setPractice] = useState<Practice | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    loadPractice().then(setPractice, (problem: Error) => setError(problem.message));
  }, []);

  if (!practice) return <Message text={error} />;
  const tasks = practice.parts.flatMap((part) => part.tasks);
  const solved = tasks.filter((task) => task.solved).length;
  const next = tasks.find((task) => task.id === practice.next);

  return (
    <main className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto max-w-2xl px-4 pt-6 pb-16 lg:pt-12">
        <h1 className="text-3xl font-medium tracking-tight">CKA practice</h1>
        <p className="mt-2 text-muted">
          Write the YAML for each task, and Kubelore checks it. These are original tasks, not questions from the exam.
        </p>
        <div className="mt-6 rounded-2xl border border-line p-5">
          <label className="flex justify-between text-sm" htmlFor="progress">
            <span className="font-medium">Your progress</span>
            <span className="text-muted">{solved} of {tasks.length} solved</span>
          </label>
          <progress id="progress" value={solved} max={tasks.length} className="progress mt-3" />
          {next ? (
            <Link href={`/practice/${next.id}`} className="mt-5 flex min-h-11 w-fit items-center rounded-full bg-accent px-5 py-2 text-sm font-medium text-on-accent">
              {solved ? "Next" : "Start"}: {next.title}
            </Link>
          ) : (
            <p className="mt-4">You’ve solved every task. Try them again from memory before your exam.</p>
          )}
        </div>
        {practice.parts.map((part) => (
          <section key={part.name} aria-label={part.name} className="mt-10">
            <h2 className="flex items-baseline justify-between font-medium">
              {part.name}
              <span className="text-sm font-normal text-muted">{part.weight}% of the exam</span>
            </h2>
            <ul className="mt-2">
              {part.tasks.map((task) => (
                <li key={task.id} className="border-b border-line">
                  <Link href={`/practice/${task.id}`} className="-mx-2 flex min-h-12 items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-surface">
                    <span className="flex-1">{task.title}</span>
                    <span className={`shrink-0 text-sm ${task.solved ? "text-success" : "text-muted"}`}>
                      {task.solved ? "✓ Solved" : task.tried ? "Try again" : `${task.minutes} min`}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <p className="mt-10 text-sm text-muted">
          The real exam also tests commands on live clusters, such as upgrading with kubeadm and backing up etcd. Practise
          those in a terminal too.
        </p>
      </div>
    </main>
  );
}
