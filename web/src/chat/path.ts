/** Which screen an address shows. */
export type View =
  | { name: "chat"; id: string | null }
  | { name: "practice" }
  | { name: "task"; id: string }
  | { name: "missing" };

export function viewOf(path: string): View {
  if (path === "/") return { name: "chat", id: null };
  if (path === "/practice") return { name: "practice" };
  const found = path.match(/^\/(c|practice)\/([A-Za-z0-9-]{1,64})$/);
  if (!found) return { name: "missing" };
  return found[1] === "c" ? { name: "chat", id: found[2] } : { name: "task", id: found[2] };
}
