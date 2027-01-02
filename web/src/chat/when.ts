const names = ["Today", "Yesterday", "Last 7 days", "Earlier"];

/** Puts chats under the day they were last used, by the calendar of whoever is looking. Keeps their order. */
export function groupByDay<T extends { updated_at: string }>(chats: T[], now = new Date()) {
  // The start of a day some days ago. Not 24 hours times the days, because a day can have 23 or 25 hours.
  const start = (days: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - days).getTime();
  const starts = [start(0), start(1), start(6)];
  const groups = names.map((name) => ({ name, chats: [] as T[] }));
  for (const chat of chats) {
    const time = new Date(chat.updated_at).getTime();
    const found = starts.findIndex((begin) => time >= begin);
    groups[found === -1 ? 3 : found].chats.push(chat);
  }
  return groups.filter((group) => group.chats.length);
}
