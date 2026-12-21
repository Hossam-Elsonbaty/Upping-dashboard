import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import ts from "typescript";
describe("backend handoff", () => {
  it("documents every exported HTTP client function exactly once", () => {
    const names = readdirSync("src/lib/api")
      .flatMap((file) =>
        [...readFileSync("src/lib/api/" + file, "utf8").matchAll(/export async function (\w+)/g)].map(
          (m) => m[1],
        ),
      )
      .sort();
    const doc = readFileSync("docs/api-contract.md", "utf8");
    const documented = [...doc.matchAll(/^\| `(\w+)` \| `(?:GET|POST|PATCH|DELETE|PUT) /gm)]
      .map((m) => m[1])
      .sort();
    expect(documented).toEqual(names);
  });
  it("includes current wire DTO declarations from the client modules", () => {
    const doc = readFileSync("docs/api-contract.md", "utf8").replaceAll("\r\n", "\n");
    for (const file of readdirSync("src/lib/api")) {
      const source = ts.createSourceFile(
        file,
        readFileSync("src/lib/api/" + file, "utf8"),
        ts.ScriptTarget.Latest,
        true,
      );
      for (const n of source.statements)
        if ((ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n)) && n.name.text !== "ApiError")
          expect(doc).toContain(
            n
              .getText(source)
              .replace(/^export /, "")
              .replaceAll("\r\n", "\n"),
          );
    }
  });
});
