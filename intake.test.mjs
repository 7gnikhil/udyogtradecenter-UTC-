import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import ts from "typescript";

// Exercise the actual TypeScript handler without live credentials.
const require = createRequire(import.meta.url);
function load(path, imports = {}) {
  const source = ts.transpileModule(readFileSync(path, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const exports = {};
  new Function("exports", "require", source)(
    exports,
    (name) => imports[name] ?? require(name),
  );
  return exports;
}
const industries = load("industries.ts");
assert.equal(new Set(industries.industries).size, industries.industries.length);
for (const name of industries.industries) {
  assert(industries.validCategory(name), name);
  for (const g of industries.goals)
    assert(industries.questions(name, g).length >= 4);
}
assert(
  industries
    .questions("Poultry & eggs", "Find customers")
    .some((x) => x.includes("trays")),
);
assert(
  industries
    .questions("Tooling & Moulds", "Find customers")
    .some((x) => x.includes("moulds")),
);
const { POST } = load("app/api/questions/route.ts", {
  "../../../industries": industries,
});

for (const [summary, expected] of [
  ["We rent tractors to farmers", "Rental"],
  ["We sell eggs in trays", "Poultry & eggs"],
  ["CNC machining and injection moulds", "Production"],
  ["Teach evening classes", "Learning"],
]) {
  const r = await POST(
    new Request("http://localhost", {
      method: "POST",
      body: JSON.stringify({
        category: "Other",
        goal: industries.goals[0],
        summary,
      }),
    }),
  );
  const body = await r.json();
  assert(body.topics.includes(expected));
  assert(body.questions.length >= 3);
}
assert.equal(
  (
    await POST(
      new Request("http://localhost", {
        method: "POST",
        body: "x".repeat(5000),
      }),
    )
  ).status,
  400,
);
console.log("Industry templates and question matching passed");
