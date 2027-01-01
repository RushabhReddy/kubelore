"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { deleteChat, listChats, signOut } from "@/chat/client";
import type { ChatInfo } from "@/chat/types";
import type { View } from "@/chat/path";
import { Icon } from "./Icon";
import { Mascot } from "./Mascot";

const item = "flex min-h-11 items-center gap-2.5 rounded-md px-3 text-sm transition-colors hover:bg-hover";
const current = "bg-hover font-medium";

type Props = {
  view: View;
  /** Changes when a chat was added. */
  version: number;
  /** Missing when there is no login. */
  userName?: string;
  onNewChat: () => void;
  onDeleted: (id: string) => void;
};

export function Sidebar({ view, version, userName, onNewChat, onDeleted }: Props) {
  const [chats, setChats] = useState<ChatInfo[] | null>(null);
  const [words, setWords] = useState("");
  const [asking, setAsking] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => {
      listChats(words).then(
        (found) => current && (setChats(found), setError("")),
        (problem: Error) => current && setError(problem.message),
      );
    }, words ? 250 : 0);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [words, version]);

  async function remove(id: string) {
    try {
      await deleteChat(id);
      setChats((all) => all?.filter((chat) => chat.id !== id) ?? null);
      onDeleted(id);
    } catch (problem) {
      setError((problem as Error).message);
    }
    setAsking("");
  }

  const open = view.name === "chat" ? view.id : null;
  const practising = view.name === "practice" || view.name === "task";

  return (
    <div className="flex h-full flex-col bg-side">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line px-5 text-xl font-medium tracking-tight">
        <Mascot size={30} />
        Kubelore
      </header>
      <nav aria-label="Main" className="px-2 pt-3">
        <button type="button" onClick={onNewChat} className={`w-full ${item}`}>
          <Icon name="plus" />
          New chat
        </button>
        <Link href="/practice" aria-current={practising ? "page" : undefined} className={`${item} ${practising ? current : ""}`}>
          <Icon name="target" />
          CKA practice
        </Link>
      </nav>
      <search className="mt-4 px-3">
        <input
          type="search"
          maxLength={100}
          value={words}
          onChange={(e) => setWords(e.target.value)}
          aria-label="Search chats"
          placeholder="Search chats"
          className="min-h-11 w-full rounded-md border border-field bg-surface px-3 text-base outline-none placeholder:text-muted focus:border-accent focus:ring-1 focus:ring-accent sm:text-sm"
        />
      </search>
      <nav aria-label="Chats" className="mt-3 min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        {error && <p role="alert" className="px-3 py-2 text-sm text-danger">{error}</p>}
        {chats?.length === 0 && !error && (
          <p className="px-3 py-2 text-sm text-muted">{words ? "No chats found." : "Your chats will appear here."}</p>
        )}
        <ul>
          {chats?.map((chat) =>
            asking === chat.id ? (
              <li key={chat.id} className="flex min-h-11 items-center gap-1 rounded-md bg-surface pl-3 text-sm">
                <span className="flex-1">Delete chat?</span>
                <button type="button" autoFocus onClick={() => setAsking("")} className="min-h-11 rounded-md px-2 text-muted hover:text-ink">Cancel</button>
                <button type="button" onClick={() => remove(chat.id)} className="min-h-11 rounded-md px-3 font-medium text-danger">Delete</button>
              </li>
            ) : (
              <li key={chat.id} className={`group flex items-center rounded-md transition-colors hover:bg-hover ${open === chat.id ? current : ""}`}>
                <Link
                  href={`/c/${chat.id}`}
                  title={chat.title}
                  aria-current={open === chat.id ? "page" : undefined}
                  className="flex min-h-11 min-w-0 flex-1 items-center pl-3 text-sm"
                >
                  <span className="truncate">{chat.title}</span>
                </Link>
                <button
                  type="button"
                  aria-label={`Delete chat: ${chat.title}`}
                  onClick={() => setAsking(chat.id)}
                  className="grid size-11 shrink-0 place-items-center text-muted hover:text-ink focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:hover)]:opacity-0"
                >
                  <Icon name="bin" size={16} />
                </button>
              </li>
            ),
          )}
        </ul>
      </nav>
      {userName && (
        <footer className="flex shrink-0 items-center gap-2 border-t border-line py-1.5 pr-2 pl-5 text-sm">
          <span title={userName} className="min-w-0 flex-1 truncate">{userName}</span>
          <button
            type="button"
            onClick={() => signOut().catch((problem: Error) => setError(problem.message))}
            className="min-h-11 shrink-0 rounded-md px-3 text-muted transition-colors hover:bg-hover hover:text-ink"
          >
            Sign out
          </button>
        </footer>
      )}
    </div>
  );
}
