import type { Element, Root, Text } from "hast";

const PER_WORD = 35;
const LONGEST = 6000;

const isText = (node: { type: string }): node is Text => node.type === "text";
const isElement = (node: { type: string }): node is Element => node.type === "element";

function countWords(node: Root | Element): number {
  let count = 0;
  for (const child of node.children) {
    if (isText(child)) count += child.value.match(/\S+/g)?.length ?? 0;
    else if (isElement(child) && child.tagName !== "pre") count += countWords(child);
  }
  return count;
}

/** Markdown plugin that fades an answer in word by word. The full text is on the page from the start. */
export function revealWords() {
  return (root: Root) => {
    const perWord = Math.min(PER_WORD, LONGEST / Math.max(countWords(root), 1));
    let word = 0;
    const delay = () => `animation-delay:${Math.round(word * perWord)}ms`;

    const walk = (parent: Root | Element) => {
      parent.children = parent.children.flatMap((child): typeof parent.children => {
        if (isElement(child)) {
          // Brings in bullets, lines and backgrounds together with their first word
          child.properties = { ...child.properties, className: ["reveal"], style: delay() };
          // Code appears in one piece, so it can be read and copied straight away
          if (child.tagName !== "pre") walk(child);
          return [child];
        }
        if (!isText(child)) return [child];
        return child.value.split(/(\s+)/).filter(Boolean).map((part) => {
          if (!part.trim()) return { type: "text", value: part };
          const span: Element = {
            type: "element",
            tagName: "span",
            properties: { className: ["reveal"], style: delay() },
            children: [{ type: "text", value: part }],
          };
          word++;
          return span;
        });
      }) as typeof parent.children;
    };
    walk(root);
  };
}

/** How long the animation of an answer takes, for what comes after it. */
export function revealTime(answer: string) {
  const words = answer.replace(/```[\s\S]*?```/g, "");
  return Math.min((words.match(/\S+/g)?.length ?? 0) * PER_WORD, LONGEST);
}
