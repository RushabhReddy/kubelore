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
const row = "min-h-11 pointer-fine:min-h-10";

type Props = {
  view: View;
  /** Changes when a chat was added. */
  version: number;
  /** Missing when there is no login. */
  userName?: string;
  onNewChat: () => void;
  onDeleted: (id: string) => void;
};

/** With the words that were searched for marked, or a note when they're only in the messages. */
function Title({ text, found }: { text: string; found: string }) {
  const at = found ? text.toLowerCase().indexOf(found.toLowerCase()) : -1;
  if (!found) return <span className="min-w-0 flex-1 truncate">{text}</span>;
  if (at === -1)
    return (
      <span className="min-w-0 flex-1 py-2">
        <span className="block truncate">{text}</span>
        <span className="block text-xs font-normal text-muted">Found in the messages</span>
      </span>
    );
  return (
    <span className="min-w-0 flex-1 truncate">
      {text.slice(0, at)}
      <mark className="rounded-xs bg-accent/25 text-ink">{text.slice(at, at + found.length)}</mark>
      {text.slice(at + found.length)}
    </span>
  );
}

export function Sidebar({ view, version, userName, onNewChat, onDeleted }: Props) {
  const [chats, setChats] = useState<ChatInfo[] | null>(null);
  const [words, setWords] = useState("");
  /** The words that the chats on the screen were found with. */
  const [found, setFound] = useState("");
  const [asking, setAsking] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => {
      listChats(words).then(
        (list) => current && (setChats(list), setFound(words.trim()), setError("")),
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
  const isNew = view.name === "chat" && !view.id;

  const count = chats?.length ?? 0;
  const groups = !found ? groupByDay(chats ?? []) : count ? [{ name: count === 1 ? "1 chat found" : `${count} chats found`, chats: chats ?? [] }] : [];

  return (
    <div className="flex h-full flex-col bg-side">
      <header className="flex h-14 shrink-0 items-center gap-2 px-5 pt-2">
        <Mascot size={34} />
        <Wordmark height={16} />
      </header>
      {/* Two plain lines. Only one of them stands out at a time: the search looks like a field while it's used. */}
      <div className="group/top space-y-1.5 px-3 pt-4">
        <button
          type="button"
          onClick={onNewChat}
          aria-current={isNew ? "page" : undefined}
          className={`flex w-full items-center gap-2.5 rounded-lg px-3 text-sm font-medium transition-colors ${isNew && !words ? "bg-selected group-has-[input:focus]/top:bg-transparent" : "hover:bg-hover"} ${row}`}
        >
          <span className="text-accent"><Icon name="plus" /></span>
          New chat
        </button>
        <search
          className={`flex items-center gap-2.5 rounded-lg px-3 text-muted transition-colors focus-within:bg-surface focus-within:ring-1 focus-within:ring-accent focus-within:ring-inset hover:not-focus-within:bg-hover ${words ? "bg-surface ring-1 ring-field ring-inset" : ""} ${row}`}
        >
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
      <nav aria-label="Chats" className="min-h-0 mt-3 flex-1 overflow-y-auto px-3 pb-6">
        {error && <p role="alert" className="px-3 pt-6 text-sm text-danger">{error}</p>}
        {chats?.length === 0 && !error && (
          <p className="px-3 pt-6 text-sm break-words text-muted">{found ? `No chats with “${found}”.` : "Your chats will appear here."}</p>
        )}
        {groups.map((group) => (
          <section key={group.name} aria-label={group.name}>
            <h2 className="px-3 pt-6 pb-2 text-xs font-medium text-muted">{group.name}</h2>
            <ul className="space-y-1">
              {group.chats.map((chat) =>
                asking === chat.id ? (
                  <li key={chat.id} className={`flex items-center gap-1 rounded-lg bg-surface pl-3 text-sm ${row}`}>
                    <span className="flex-1">Delete chat?</span>
                    <button type="button" autoFocus onClick={() => setAsking("")} className={`rounded-md px-2 text-muted hover:text-ink ${row}`}>Cancel</button>
                    <button type="button" onClick={() => remove(chat.id)} className={`rounded-md px-3 font-medium text-danger ${row}`}>Delete</button>
                  </li>
                ) : (
                  <li key={chat.id} className={`group relative rounded-lg transition-colors ${open === chat.id ? "bg-selected font-medium" : "hover:bg-hover"}`}>
                    <Link
                      href={`/c/${chat.id}`}
                      title={chat.title}
                      aria-current={open === chat.id ? "page" : undefined}
                      // The bin lies over the end of the name, which fades out there. So nothing moves when it appears.
                      className={`flex items-center rounded-lg px-3 text-sm [--fade:linear-gradient(to_left,transparent_1.75rem,#000_3.25rem)] group-hover:*:[mask-image:var(--fade)] group-has-[button:focus-visible]:*:[mask-image:var(--fade)] [@media(hover:none)]:pr-11 ${row}`}
                    >
                      <Title text={chat.title} found={found} />
                    </Link>
                    <button
                      type="button"
                      aria-label={`Delete chat: ${chat.title}`}
                      onClick={() => setAsking(chat.id)}
                      className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-lg text-muted pointer-fine:w-10 hover:text-ink [@media(hover:hover)]:not-focus-visible:not-group-hover:opacity-0"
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
