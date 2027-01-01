import assert from "node:assert/strict";
import test from "node:test";
import { fileName, numberYaml } from "../src/chat/yaml.ts";

test("names a file after its first resource", () => {
  assert.equal(fileName("apiVersion: v1\nkind: Service\nmetadata:\n  labels:\n    app: a\n  name: web\n---\nkind: Pod\n"), "service-web.yaml");
  assert.equal(fileName("replicaCount: 2"), "kubernetes.yaml");
});

test("numbers only YAML blocks", () => {
  const pre = (language) => ({
    type: "element", tagName: "pre", properties: {},
    children: [{ type: "element", tagName: "code", properties: { className: [`language-${language}`] }, children: [] }],
  });
  const root = { type: "root", children: [pre("bash"), pre("yaml"), { type: "element", tagName: "li", properties: {}, children: [pre("yml")] }] };
  numberYaml()(root);
  assert.deepEqual(root.children.slice(0, 2).map((c) => c.properties["data-yaml"]), [undefined, 0]);
  assert.equal(root.children[2].children[0].properties["data-yaml"], 1);
});
