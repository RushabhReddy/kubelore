import type { Source } from "@/chat/types";

function origin({ source, author }: Source) {
  if (source === "docs") return "Official docs";
  if (source === "failure") return "Example of a failing Pod";
  return author ? `Stack Overflow, answer by ${author}` : "Stack Overflow";
}

export function SourceLink({ source }: { source: Source }) {
  return (
    <a href={source.url} target="_blank" rel="noopener noreferrer" className="block w-fit py-2 text-sm underline-offset-4 hover:underline">
      <span className="text-accent">{[source.title, source.heading].filter(Boolean).join(": ")}</span>
      <span className="block text-muted">
        {origin(source)}
        <span className="sr-only"> (opens in a new tab)</span>
      </span>
    </a>
  );
}

function List({ items }: { items: Source[] }) {
  return (
    <ol className="mt-1 list-decimal pl-6 text-sm marker:font-mono marker:text-muted">
      {items.map((source, i) => <li key={i} className="pl-1"><SourceLink source={source} /></li>)}
    </ol>
  );
}

export function Sources({ title, items }: { title: string; items: Source[] }) {
  if (!items.length) return null;
  return (
    <section aria-label={title} className="mt-6 border-t border-line pt-4">
      <h3 className="text-sm font-semibold">{title}</h3>
      <List items={items} />
    </section>
  );
}

/** What the search also returned. Closed, because the answer didn't use it. */
export function AlsoFound({ items }: { items: Source[] }) {
  if (!items.length) return null;
  return (
    <details className="mt-3 border-t border-line pt-1 text-sm">
      <summary className="w-fit cursor-pointer py-3 text-muted hover:text-ink">Also found, but not used ({items.length})</summary>
      <List items={items} />
    </details>
  );
}
