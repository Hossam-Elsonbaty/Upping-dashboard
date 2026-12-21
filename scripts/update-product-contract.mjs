import fs from "node:fs";
import ts from "typescript";
const path = "docs/api-contract.md";
let doc = fs.readFileSync(path,"utf8").replaceAll("\r\n","\n");
doc = doc.replace(/## Product tools\n[\s\S]*?(?=## Wire conventions)/, "")
  .replace(/\n## Product tools DTOs\n[\s\S]*$/, "");
function declarations(path) {
  const source=ts.createSourceFile(path,fs.readFileSync(path,"utf8"),ts.ScriptTarget.Latest,true);
  return source.statements.filter(n => ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n))
    .map(n=>({name:n.name.text, text:n.getText(source).replace(/^export /,"")}));
}
for (const d of declarations("src/lib/api/catalog-types.ts").filter(d=>["ProductRow","ProductFilters"].includes(d.name))) {
  const pattern=new RegExp("(?:interface|type) "+d.name+"\\b[\\s\\S]*?\\n}","m");
  doc=doc.replace(pattern,()=>d.text);
}
const types=declarations("src/lib/api/product-tools.ts").map(d=>d.text).join("\n\n");
const rows=[
["downloadFile","GET product template, export or report"],["uploadPreview","POST /products/{import|update}/preview"],
["issues","GET /products/import/{sessionId}/issues"],["diff","GET /products/update/{sessionId}/diff"],
["applySession","POST /products/{import|update}/{sessionId}/apply"],["grid","GET /products/bulk"],
["saveGrid","PATCH /products/bulk"],["websiteSettings","GET /settings/website-price-list"],
["websitePreview","POST /settings/website-price-list/preview"],["websiteApply","PUT /settings/website-price-list"]
].map(([name,path])=>`| \`${name}\` | \`${path}\` | Product tools | See DTOs | See OpenAPI |`).join("\n");
doc=doc.replace("## Wire conventions","## Product tools\n\nThe bulk PATCH accepts the public BulkChange shape. Its OpenAPI response describes an internal GridMutation. Export and template downloads use authenticated blobs.\n\n| Client | Endpoint | Query | Body | Response |\n| --- | --- | --- | --- | --- |\n"+rows+"\n\n## Wire conventions");
doc += "\n\n## Product tools DTOs\n\n```ts\n"+types+"\n```\n";
fs.writeFileSync(path,doc);

