// Read-only static web-entry inventory. An absent import is NOT proof of dead code:
// native entry points, runtime registration, tests and future gated features may use it.
import ts from "typescript";
import fs from "node:fs";
import path from "node:path";

const root=process.cwd(), client=path.join(root,"client/src");
const relative=p=>path.relative(root,p).split(path.sep).join("/");
const config=ts.readConfigFile(path.join(root,"tsconfig.json"),ts.sys.readFile);
if(config.error) throw new Error(ts.flattenDiagnosticMessageText(config.error.messageText,"\n"));
const opts=ts.parseJsonConfigFileContent(config.config,ts.sys,root).options;
const source=p=>/\.[cm]?tsx?$|\.[cm]?jsx?$/.test(p)&&!p.endsWith(".d.ts")&&!/\.(test|spec)\.[^.]+$/.test(p)&&!p.includes(path.sep+"__tests__"+path.sep);
function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):e.isFile()&&source(path.join(dir,e.name))?[path.join(dir,e.name)]:[]);}
const files=walk(client).sort(), visited=new Set(), dynamic=new Set(), unresolved=new Set();
const cache=ts.createModuleResolutionCache(root,p=>p,opts);
function visit(file){
  file=path.resolve(file);
  if(visited.has(file)||!source(file)||file.includes(path.sep+"node_modules"+path.sep)||!file.startsWith(root+path.sep)||!fs.existsSync(file))return;
  visited.add(file);
  const ast=ts.createSourceFile(file,fs.readFileSync(file,"utf8"),ts.ScriptTarget.Latest,true);
  function resolveImport(spec){
    const res=ts.resolveModuleName(spec,file,opts,ts.sys,cache).resolvedModule;
    if(res)visit(res.resolvedFileName);
    else if(spec.startsWith(".")||spec.startsWith("@/")||spec.startsWith("@shared/")||spec.startsWith("@web/")||spec.startsWith("@mobile/"))unresolved.add(relative(file)+": "+spec);
  }
  function node(n){
    if((ts.isImportDeclaration(n)||ts.isExportDeclaration(n))&&n.moduleSpecifier&&ts.isStringLiteral(n.moduleSpecifier))resolveImport(n.moduleSpecifier.text);
    if(ts.isCallExpression(n)){
      const call=n.expression;
      if(call.kind===ts.SyntaxKind.ImportKeyword||(ts.isIdentifier(call)&&call.text==="require")){
        if(n.arguments[0]&&ts.isStringLiteralLike(n.arguments[0]))resolveImport(n.arguments[0].text);
        else dynamic.add(relative(file)+":"+ast.getLineAndCharacterOfPosition(n.getStart(ast)).line);
      }
      if(ts.isPropertyAccessExpression(call)&&call.name.text==="glob")dynamic.add(relative(file)+":"+ast.getLineAndCharacterOfPosition(n.getStart(ast)).line);
    }
    ts.forEachChild(n,node);
  }
  node(ast);
}
visit(path.join(client,"main.tsx"));
const candidates=files.filter(p=>!visited.has(p)).map(relative);
console.log(JSON.stringify({entry:"client/src/main.tsx",clientFiles:files.length,reachableClientFiles:files.length-candidates.length,reviewCandidates:candidates,dynamicImportSites:[...dynamic].sort(),unresolvedLocalImports:[...unresolved].sort(),limitations:"Static TypeScript imports/re-exports and literal lazy imports only; not a native, CSS/assets, runtime, server or deletion audit."},null,2));
