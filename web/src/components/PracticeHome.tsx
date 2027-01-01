"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadPractice } from "@/chat/client";
import { useTitle } from "@/chat/title";
import type { Practice } from "@/chat/types";
import { Message } from "./Message";

export function PracticeHome() {
  const [practice, setPractice] = useState<Practice | null>(null);
  const [error, setError] = useState("");
  useTitle("CKA practice");

  useEffect(() => {
    loadPractice().then(setPractice, (problem: Error) => setError(problem.message));
  }, []);

  if (!practice) return <Message text={error} />;
  const tasks = practice.parts.flatMap((part) => part.tasks);
  const solved = tasks.filter((task) => task.solved).length;
  const next = tasks.find((task) => task.id === practice.next);

  return (
    <main className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-8 lg:pt-12">
        <h1 className="text-3xl font-semibold tracking-tight">CKA practice</h1>
        <p className="mt-2 text-muted">
          Write the YAML for each task, and Kubelore checks it. These are original tasks, not questions from the exam.
        </p>
        <div className="mt-6 rounded-lg border border-line bg-surface p-5">
          <label className="flex justify-between text-sm" htmlFor="progress">
            <span className="font-medium">Your progress</span>
            <span className="text-muted">{solved} of {tasks.length} solved</span>
          </label>
          <progress id="progress" value={solved} max={tasks.length} className="progress mt-3" />
          {next ? (
            <Link href={`/practice/${next.id}`} className="mt-5 flex min-h-11 w-fit items-center rounded-md bg-accent px-5 py-2 text-sm font-medium text-on-accent">
              {solved ? "Next" : "Start"}: {next.title}
            </Link>
          ) : (
            <p className="mt-4">You’ve solved every task. Try them again from memory before your exam.</p>
          )}
        </div>
        {practice.parts.map((part) => (
          <section key={part.name} aria-label={part.name} className="mt-8 overflow-hidden rounded-lg border border-line bg-surface">
            <h2 className="flex items-baseline justify-between gap-3 border-b border-line px-4 py-3 font-semibold">
              {part.name}
              <span className="font-mono text-sm font-normal text-muted">{part.weight}% of the exam</span>
            </h2>
            <ul>
              {part.tasks.map((task) => (
                <li key={task.id} className="border-b border-line last:border-0">
                  <Link href={`/practice/${task.id}`} className="flex min-h-12 items-center gap-3 px-4 py-2 -outline-offset-2! transition-colors hover:bg-hover">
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
