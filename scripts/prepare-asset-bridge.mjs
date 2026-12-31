// Prepare copies of two already-built Worker artifacts; never builds or deploys.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve, relative, isAbsolute, sep } from "node:path";
import { pathToFileURL } from "node:url";

const prefix = "_next/static/";
const hash = (file) => createHash("sha256").update(readFileSync(file)).digest("hex");
function inventory(root, dir = prefix) {
  const result = new Map();
  for (const name of readdirSync(join(root, dir))) {
    const path = dir + name;
    const stat = lstatSync(join(root, path));
    if (stat.isDirectory()) {
      for (const [key, value] of inventory(root, path + "/")) result.set(key, value);
    } else {
      assert.ok(stat.isFile() && !stat.isSymbolicLink(), `Not a regular asset: ${path}`);
      result.set(path, hash(join(root, path)));
    }
  }
  return result;
}

export function verifyManifest(root, assets) {
  const manifest = JSON.parse(readFileSync(join(root, ".vite/manifest.json"), "utf8"));
  assert.ok(Object.keys(manifest).length, "Empty Vite manifest");
  for (const [key, entry] of Object.entries(manifest)) {
    for (const path of [entry.file, ...(entry.css ?? []), ...(entry.assets ?? [])]) {
      assert.ok(typeof path === "string" && assets.has(path), `Missing or non-static manifest asset: ${key}: ${path}`);
    }
    for (const dependency of [...(entry.imports ?? []), ...(entry.dynamicImports ?? [])]) {
      assert.ok(Object.hasOwn(manifest, dependency), `Missing manifest dependency: ${dependency}`);
    }
  }
}

function distinct(a, b) {
  const outside = (from, to) => { const path = relative(from, to); return path === ".." || path.startsWith(".." + sep) || isAbsolute(path); };
  return outside(a, b) && outside(b, a);
}

export function prepareBridge(previous, candidate, bridgeOutput, releaseOutput) {
  const roots = [previous, candidate, bridgeOutput, releaseOutput].map(p => resolve(p));
  for (let i = 0; i < roots.length; i++) for (let j = i+1; j < roots.length; j++) {
    assert.ok(distinct(roots[i], roots[j]), "Input and output directories must be separate and not nested");
  }
  const [oldRoot, newRoot, bridge, release] = roots;
  assert.ok(!existsSync(bridge) && !existsSync(release), "Output directories must not exist");
  const oldAssets = join(oldRoot, "assets"), newAssets = join(newRoot, "assets");
  const oldFiles = inventory(oldAssets), newFiles = inventory(newAssets);
  verifyManifest(oldAssets, oldFiles);
  verifyManifest(newAssets, newFiles);
  assert.ok(oldFiles.size && newFiles.size, "Both builds must contain static files");
  const union = new Map(oldFiles);
  for (const [path, digest] of newFiles) {
    assert.ok(!union.has(path) || union.get(path) === digest, `Asset collision with different bytes: ${path}`);
    union.set(path, digest);
  }
  const header = readFileSync(join(newAssets, "_headers"), "utf8");
  assert.match(header, /(?:^|\n)\/_next\/static\/\*\n\s+Cache-Control: public, max-age=0, must-revalidate(?:\n|$)/i,
    "Candidate must specify revalidation for static assets");
  const oldHeader = join(oldAssets, "_headers");
  const oldPolicy = existsSync(oldHeader) ? readFileSync(oldHeader, "utf8") : "";
  const oldDirectives = oldPolicy.split(/\r?\n/).filter(line => line.trim() && !line.trim().startsWith("#")).map(line => line.trim());
  assert.ok(!oldPolicy || oldPolicy === header || JSON.stringify(oldDirectives) === JSON.stringify([
    "/_next/static/*", "Cache-Control: public, max-age=31536000, immutable"
  ]), "Existing baseline headers differ; reconcile explicitly before proceeding");
  for (const root of [oldRoot,newRoot]) {
    assert.ok(lstatSync(join(root, "worker.config.json")).isFile());
    assert.ok(lstatSync(join(root, "bundle/index.js")).isFile());
  }
  for (const [source, output] of [[oldRoot, bridge], [newRoot, release]]) {
    cpSync(source, output, {recursive:true, errorOnExist:true, force:false});
    for (const [path, digest] of union) {
      const destination = join(output, "assets", path);
      if (!existsSync(destination)) {
        mkdirSync(dirname(destination), {recursive:true});
        cpSync(join(oldFiles.has(path) ? oldAssets : newAssets, path), destination);
      }
      assert.equal(hash(destination), digest, path);
    }
    writeFileSync(join(output, "assets/_headers"), header);
    assert.equal(hash(join(output, "bundle/index.js")), hash(join(source, "bundle/index.js")), "Runtime changed");
    assert.deepEqual(inventory(join(output, "assets")), union, "Output asset inventory differs");
  }
  return { previous: oldFiles.size, candidate: newFiles.size, union: union.size,
    files: Object.fromEntries([...union].sort(([a],[b])=>a.localeCompare(b))) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  assert.equal(process.argv.length, 6, "Usage: node scripts/prepare-asset-bridge.mjs PREVIOUS_WORKER CANDIDATE_WORKER BRIDGE_OUTPUT RELEASE_OUTPUT");
  console.log(JSON.stringify(prepareBridge(...process.argv.slice(2)), null, 2));
}
