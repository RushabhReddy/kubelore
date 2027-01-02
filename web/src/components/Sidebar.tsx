"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { deleteChat, listChats } from "@/chat/client";
import type { ChatInfo } from "@/chat/types";
import type { View } from "@/chat/path";
import { groupByDay } from "@/chat/when";
import { Account } from "./Account";
import { Icon } from "./Icon";
import { Mascot } from "./Mascot";
import { Wordmark } from "./Wordmark";

// Easy to hit with a finger, and more chats on the screen with a mouse
const row = "min-h-11 pointer-fine:min-h-9";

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

  return (
    <div className="flex h-full flex-col bg-side">
      <header className="flex h-14 shrink-0 items-center gap-2 px-4">
        <Mascot size={34} />
        <Wordmark height={16} />
      </header>
      <div className="space-y-1 px-2 pt-2 pb-3">
        <button
          type="button"
          onClick={onNewChat}
          className="flex min-h-11 w-full items-center gap-2.5 rounded-lg border border-line bg-surface px-3 text-sm font-medium shadow-xs transition-colors hover:bg-hover"
        >
          <span className="text-accent"><Icon name="plus" /></span>
          New chat
        </button>
        <search className={`flex items-center gap-2.5 rounded-lg border border-transparent px-3 text-muted transition-colors focus-within:border-accent focus-within:bg-surface hover:not-focus-within:bg-hover ${row}`}>
          <Icon name="search" />
          <input
            type="search"
            maxLength={100}
            value={words}
            onChange={(e) => setWords(e.target.value)}
            aria-label="Search chats"
            placeholder="Search chats"
            className="min-w-0 flex-1 self-stretch bg-transparent text-base text-ink outline-none placeholder:text-muted sm:text-sm"
          />
        </search>
      </div>
      <nav aria-label="Chats" className="min-h-0 flex-1 overflow-y-auto border-t border-line px-2 pb-4">
        {error && <p role="alert" className="px-3 pt-4 text-sm text-danger">{error}</p>}
        {chats?.length === 0 && !error && (
          <p className="px-3 pt-4 text-sm text-muted">{words ? "No chats found." : "Your chats will appear here."}</p>
        )}
        {groupByDay(chats ?? []).map((group) => (
          <section key={group.name} aria-label={group.name}>
            <h2 className="px-3 pt-4 pb-1.5 text-xs font-medium text-muted">{group.name}</h2>
            <ul>
              {group.chats.map((chat) =>
                asking === chat.id ? (
                  <li key={chat.id} className={`flex items-center gap-1 rounded-lg bg-surface pl-3 text-sm ${row}`}>
                    <span className="flex-1">Delete chat?</span>
                    <button type="button" autoFocus onClick={() => setAsking("")} className={`rounded-md px-2 text-muted hover:text-ink ${row}`}>Cancel</button>
                    <button type="button" onClick={() => remove(chat.id)} className={`rounded-md px-3 font-medium text-danger ${row}`}>Delete</button>
                  </li>
                ) : (
                  <li key={chat.id} className={`group flex items-center rounded-lg transition-colors ${open === chat.id ? "bg-selected font-medium" : "hover:bg-hover"}`}>
                    <Link
                      href={`/c/${chat.id}`}
                      title={chat.title}
                      aria-current={open === chat.id ? "page" : undefined}
                      className={`flex min-w-0 flex-1 items-center rounded-lg px-3 text-sm ${row}`}
                    >
                      <span className="truncate">{chat.title}</span>
                    </Link>
                    <button
                      type="button"
                      aria-label={`Delete chat: ${chat.title}`}
                      onClick={() => setAsking(chat.id)}
                      className={`grid w-11 shrink-0 place-items-center overflow-hidden rounded-lg text-muted pointer-fine:w-9 hover:text-ink [@media(hover:hover)]:not-focus-visible:not-group-hover:w-0 ${row}`}
                    >
                      <Icon name="bin" size={16} />
                    </button>
                  </li>
                ),
              )}
            </ul>
          </section>
        ))}
      </nav>
      {userName && <Account name={userName} />}
    </div>
  );
}
