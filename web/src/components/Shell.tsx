"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { viewOf } from "@/chat/path";
import { Chat } from "./Chat";
import { Icon } from "./Icon";
import { Mascot } from "./Mascot";
import { Message } from "./Message";
import { PracticeHome } from "./PracticeHome";
import { PracticeTask } from "./PracticeTask";
import { Sidebar } from "./Sidebar";

const round = "grid size-11 place-items-center rounded-md text-muted transition-colors hover:bg-hover hover:text-ink";

/** Everything around the screens, and the screen that belongs to the address. */
export function Shell({ userName }: { userName?: string }) {
  const path = usePathname();
  const router = useRouter();
  const view = viewOf(path);
  const menu = useRef<HTMLDialogElement>(null);
  const [chatKey, setChatKey] = useState(0);
  const [version, setVersion] = useState(0);
  const [first, setFirst] = useState("");

  useEffect(() => menu.current?.close(), [path]);

  function newChat(question = "") {
    menu.current?.close();
    setFirst(question);
    setChatKey((key) => key + 1); // Starts empty, even if this already is a new chat
    router.push("/");
  }

  const sidebar = (
    <Sidebar
      view={view}
      version={version}
      userName={userName}
      onNewChat={() => newChat()}
      onDeleted={(id) => view.name === "chat" && view.id === id && newChat()}
    />
  );

  return (
    <div className="flex h-dvh">
      <div className="hidden w-64 shrink-0 border-r border-line lg:block">{sidebar}</div>
      <dialog
        ref={menu}
        aria-label="Menu"
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        className="menu m-0 h-dvh max-h-none w-72 max-w-[85vw] bg-side text-ink backdrop:bg-black/40"
      >
        {sidebar}
        <button type="button" aria-label="Close menu" onClick={() => menu.current?.close()} className={`absolute top-1.5 right-1.5 ${round}`}>
          <Icon name="close" />
        </button>
      </dialog>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-line px-2 lg:hidden">
          <button type="button" aria-label="Open menu" onClick={() => menu.current?.showModal()} className={round}>
            <Icon name="menu" size={22} />
          </button>
          <p className="flex items-center gap-2 text-xl font-medium tracking-tight">
            <Mascot size={30} />
            Kubelore
          </p>
          <button type="button" aria-label="New chat" onClick={() => newChat()} className={round}>
            <Icon name="plus" size={22} />
          </button>
        </header>
        {view.name === "chat" && (
          <Chat
            key={chatKey}
            id={view.id}
            first={first}
            onStart={(id) => {
              setFirst("");
              // Not router.push, which would load the page again
              window.history.pushState(null, "", `/c/${id}`);
            }}
            onSaved={() => setVersion((v) => v + 1)}
            onNewChat={() => newChat()}
          />
        )}
        {view.name === "practice" && <PracticeHome />}
        {view.name === "task" && <PracticeTask key={view.id} id={view.id} onAsk={newChat} />}
        {view.name === "missing" && <Message text="This page doesn’t exist." />}
      </div>
    </div>
  );
}
