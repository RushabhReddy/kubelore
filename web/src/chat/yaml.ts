import type { Element, Root } from "hast";

/** Markdown plugin that numbers the YAML files, so each can show its own check result. */
export function numberYaml() {
  return (root: Root) => {
    let next = 0;
    const walk = (parent: Root | Element) => {
      for (const child of parent.children) {
        if (child.type !== "element") continue;
        const code = child.tagName === "pre" ? child.children.find((c) => c.type === "element") : undefined;
        const language = String((code as Element | undefined)?.properties.className ?? "");
        if (/^language-ya?ml$/i.test(language)) child.properties["data-yaml"] = next++;
        walk(child);
      }
    };
    walk(root);
  };
}

/** A name such as deployment-web.yaml, from the first resource in the file. */
export function fileName(yaml: string) {
  const kind = yaml.match(/^kind:\s*["']?([\w-]+)/m)?.[1];
  const name = yaml.match(/^metadata:\s*\n(?:[ \t]+.*\n)*?[ \t]+name:\s*["']?([\w.-]+)/m)?.[1];
  return `${[kind, name].filter(Boolean).join("-").toLowerCase() || "kubernetes"}.yaml`;
}
