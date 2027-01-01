// Static inventory, not a reachability or feature-completion test. No queries,
// secrets, user records or network access. Run from the repo root.
import ts from "typescript";
import { routeReview } from "./dwai-route-review.mjs";
import fs from "node:fs";
import path from "node:path";
const read=f=>fs.readFileSync(f,"utf8");
const sf=f=>ts.createSourceFile(f,read(f),ts.ScriptTarget.Latest,true,f.endsWith(".tsx")?ts.ScriptKind.TSX:ts.ScriptKind.TS);
const walk=(n,visit)=>{visit(n);ts.forEachChild(n,c=>walk(c,visit));};
const files=(root)=>fs.readdirSync(root,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name)).flatMap(i=>i.isDirectory()?files(path.join(root,i.name)):[path.join(root,i.name)]);
const esc=s=>String(s??"").replaceAll("|","\\|").replaceAll("\n"," ").trim();
const table=(headers,rows)=>["| "+headers.join(" | ")+" |","| "+headers.map(()=>"---").join(" | ")+" |",...rows.map(row=>"| "+row.map(esc).join(" | ")+" |")].join("\n");
const loc=(source,node)=>source.fileName+":"+(source.getLineAndCharacterOfPosition(node.getStart(source)).line+1);
const val=(n,source)=>!n?"":ts.isStringLiteralLike(n)?n.text:n.getText(source);
let router=[],reg=[],api=[],schemas=[],flags=[];
const app=sf("client/src/App.tsx");
walk(app,n=>{
 if((ts.isJsxSelfClosingElement(n)||ts.isJsxOpeningElement(n))&&n.tagName.getText(app)==="Route"){
  const at=k=>n.attributes.properties.find(a=>ts.isJsxAttribute(a)&&a.name.getText(app)===k)?.initializer;
  const p=at("path");if(!p)return;
  const redirect=ts.isJsxOpeningElement(n)?n.parent.getText(app).match(/<Redirect\s+to=(?:"([^"]+)"|\{([^}]+)\})/):null;
  router.push({path:val(p,app),sur:redirect?"Redirect → "+(redirect[1]??redirect[2]):val(at("component"),app)||"Inline/guarded",loc:loc(app,n)});
 }
});
const registry=sf("client/src/routes/registry.ts");
walk(registry,n=>{
 if(!ts.isObjectLiteralExpression(n))return;
 const get=k=>n.properties.find(x=>ts.isPropertyAssignment(x)&&x.name.getText(registry)===k)?.initializer;
 if(!get("id")||!get("path")||!get("label")||!get("type"))return;
 reg.push({path:val(get("path"),registry),label:val(get("label"),registry),type:val(get("type"),registry),visibility:[val(get("menuSection"),registry),get("requiredFlag")?"flag="+val(get("requiredFlag"),registry):"",get("enabled")?"enabled="+val(get("enabled"),registry):""].filter(Boolean).join("; "),loc:loc(registry,n)});
});
const serverFiles=["server/routes.ts",...files("server/routes").filter(f=>f.endsWith(".ts")&&!f.includes(".test."))];
for(const f of serverFiles){
 const source=sf(f), main=f==="server/routes.ts";
 const imported=main||read("server/routes.ts").includes('routes/'+path.basename(f,".ts")+'"')||read("server/routes.ts").includes("routes/"+path.basename(f,".ts")+"'");
 walk(source,n=>{
  if(!ts.isCallExpression(n)||!ts.isPropertyAccessExpression(n.expression))return;
  let method=n.expression.name.text;
  if(!["get","post","put","patch","delete","all"].includes(method)||!["app","router"].includes(n.expression.expression.getText(source)))return;
  let p=n.arguments[0];if(!p)return;let route=val(p,source);
  if(!route.startsWith("/")&&ts.isStringLiteralLike(p))return;
  api.push({method:method.toUpperCase(),path:route,loc:loc(source,n),direct:imported?"Main/direct-import candidate":"No direct main import found"});
 });
}
const schema=sf("shared/schema.ts");
walk(schema,n=>{if(ts.isVariableDeclaration(n)&&n.initializer&&ts.isCallExpression(n.initializer)&&n.initializer.expression.getText(schema)==="pgTable")schemas.push([n.name.getText(schema),val(n.initializer.arguments[0],schema),loc(schema,n)]);});
const f=sf("client/src/config/featureFlags.ts");
walk(f,n=>{if(ts.isPropertyAssignment(n)&&[ts.SyntaxKind.TrueKeyword,ts.SyntaxKind.FalseKeyword].includes(n.initializer.kind))flags.push([n.name.getText(f),n.initializer.getText(f),loc(f,n)]);});
const pages=files("client/src/pages").filter(f=>f.endsWith(".tsx")&&!f.includes(".test.")&&!f.includes(".spec."));
const a=new Set(router.map(r=>r.path)),b=new Set(reg.map(r=>r.path));
const groups=new Map();
for(const r of api){const k=r.method+" "+r.path;if(!r.path.startsWith("/"))continue;const arr=groups.get(k)??[];arr.push(r.loc);groups.set(k,arr);}
const duplicate=[...groups].filter(([,v])=>v.length>1);
const out=[
"# DWAI static whole-app surface inventory",
"",
"Generated reproducibly by `node scripts/audit-dwai-inventory.mjs`. This is a source census, not a claim of live functionality, safety, reachability, or unused code. Source line references refer to this revision. No records, credentials, or external services were read. Dynamic paths, indirect imports, conditional flags, nested routes and generated UI need separate runtime evidence.",
"",
"- "+router.length+" declared JSX route entries ("+a.size+" unique paths); "+router.filter(r=>r.sur.startsWith("Redirect")).length+" explicit redirect entries.",
"- "+reg.length+" route registry entries ("+b.size+" unique paths).",
"- "+pages.length+" page modules (excluding test files).",
"- "+api.length+" API declaration candidates, including dynamic path expressions and potential legacy modules; "+duplicate.length+" repeated literal method/path groups.",
"- "+schemas.length+" directly declared PostgreSQL tables in shared/schema.ts.",
"",
"## Client route map",table(["Path","Surface or redirect","Source"],router.map(x=>[x.path,x.sur,x.loc])),
"","## Registry entries, including hidden/flagged paths",table(["Path","Label","Type","Visibility","Source"],reg.map(x=>[x.path,x.label,x.type,x.visibility,x.loc])),
"","## Registry / router differences (investigate, do not remove)","Registry-only: "+([...b].filter(x=>!a.has(x)).join(", ")||"none"),"Router-only: "+([...a].filter(x=>!b.has(x)).join(", ")||"none"),
"","## All page modules",table(["Module","Literal direct App import"],pages.map(f=>[f,read("client/src/App.tsx").includes(f.replace("client/src/","@/").replace(/\.tsx$/,""))||read("client/src/App.tsx").includes(f.replace("client/src/","./").replace(/\.tsx$/,""))?"Found":"Not found; may be indirect, aliased, or legacy"])),
"","## API declarations",table(["Method","Path or expression","Source","Registration signal"],api.map(x=>[x.method,x.path,x.loc,x.direct])),
"","## Repeated literal endpoints — ownership investigation","Identical declarations can be compatibility routes, split modules, intentional shadowing, or real duplicates. This is not authorization to delete or switch route order.",table(["Method/path","Source locations"],duplicate.map(([k,v])=>[k,v.join("; ")])),
"","## Direct schema table inventory",table(["Symbol","Table name","Source"],schemas),
"","## Literal feature-flag defaults (not effective runtime values)",table(["Flag","Literal","Source"],flags),
"","See [comprehensive product audit](DWAI-comprehensive-product-audit.md) for the independent product comparison, evidence and release decisions."
].join("\n");
fs.writeFileSync("docs/product/DWAI-route-review.md", routeReview(router, reg, table));
fs.writeFileSync("docs/product/DWAI-surface-inventory.md",out+"\n");
fs.writeFileSync("client/src/routes/router-contract.json", JSON.stringify(
 router.map(({ path, sur }) => ({ path, surface: sur })), null, 2
)+"\n");
console.log(router.length+" routes, "+reg.length+" registry entries, "+pages.length+" pages, "+api.length+" API candidates, "+schemas.length+" direct tables, "+duplicate.length+" repeated groups");
