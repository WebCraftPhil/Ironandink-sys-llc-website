import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
// @ts-expect-error standalone JS release utility
import { prepareBridge } from "../scripts/prepare-asset-bridge.mjs";

let root: string;
const headers = "/_next/static/*\n  Cache-Control: public, max-age=0, must-revalidate\n";
function put(path: string, text: string) { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, text); }
function build(name: string, chunks: Record<string,string>, policy = false) {
  const dir = join(root, name);
  put(join(dir,"worker.config.json"), "{}");
  put(join(dir,"bundle/index.js"), name);
  const manifest: Record<string, { file:string }> = {};
  for (const [name, bytes] of Object.entries(chunks)) {
    const file = "_next/static/chunks/" + name;
    put(join(dir,"assets",file), bytes);
    manifest[name] = {file};
  }
  put(join(dir,"assets/.vite/manifest.json"), JSON.stringify(manifest));
  if (policy) put(join(dir,"assets/_headers"),headers);
  return dir;
}
beforeEach(()=>{root=mkdtempSync(join(tmpdir(),"asset-bridge-"));});
afterEach(()=>rmSync(root,{recursive:true,force:true}));
describe("asset release bridge",()=>{
  it("keeps both asset sets in both artifacts while retaining the corresponding runtime",()=>{
    const previous=build("previous",{"a.js":"a","shared.js":"shared"});
    const candidate=build("candidate",{"b.js":"b","shared.js":"shared"},true);
    const bridge=join(root,"bridge"), release=join(root,"release");
    expect(prepareBridge(previous,candidate,bridge,release)).toMatchObject({previous:2,candidate:2,union:3});
    for(const dir of [bridge,release]) {
      for(const f of ["a.js","b.js","shared.js"]) expect(existsSync(join(dir,"assets/_next/static/chunks",f))).toBe(true);
      expect(readFileSync(join(dir,"assets/_headers"),"utf8")).toBe(headers);
    }
    expect(readFileSync(join(bridge,"bundle/index.js"),"utf8")).toBe("previous");
    expect(readFileSync(join(release,"bundle/index.js"),"utf8")).toBe("candidate");
    expect(existsSync(join(previous,"assets/_next/static/chunks/b.js"))).toBe(false);
  });
  it("fails before writing on different bytes under the same path",()=>{
    const a=build("old",{"same.js":"old"}), b=build("new",{"same.js":"new"},true);
    expect(()=>prepareBridge(a,b,join(root,"bridge"),join(root,"release"))).toThrow(/collision/);
    expect(existsSync(join(root,"bridge"))).toBe(false);
  });
  it("rejects a build missing an imported file",()=>{
    const a=build("old",{"a.js":"a"}), b=build("new",{"b.js":"b"},true);
    put(join(b,"assets/.vite/manifest.json"),JSON.stringify({entry:{file:"_next/static/chunks/b.js",imports:["missing"]}}));
    expect(()=>prepareBridge(a,b,join(root,"bridge"),join(root,"release"))).toThrow(/dependency/);
  });
  it("rejects nested output and missing cache policy",()=>{
    const a=build("old",{"a.js":"a"}), b=build("new",{"b.js":"b"});
    expect(()=>prepareBridge(a,b,join(a,"bridge"),join(root,"release"))).toThrow(/separate/);
    expect(()=>prepareBridge(a,b,join(root,"bridge"),join(root,"release"))).toThrow();
  });
});
