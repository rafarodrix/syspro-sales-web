import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {spawnSync} from "node:child_process";
const root=resolve(import.meta.dirname,"../..");
const read=p=>JSON.parse(readFileSync(resolve(root,p),"utf8"));
const cli=resolve(import.meta.dirname,"node_modules/@engineering-core/toolkit/bin/engineering.mjs");
const run=cmd=>spawnSync(process.execPath,[cli,cmd],{cwd:root,encoding:"utf8"});
test("isolated pinned dependency",()=>{const p=read("tools/engineering/package.json"),l=read("tools/engineering/package-lock.json");assert.deepEqual(Object.keys(p.devDependencies),["@engineering-core/toolkit"]);assert.deepEqual(Object.keys(p.dependencies??{}),[]);assert.deepEqual(Object.keys(l.packages).sort(),["","node_modules/@engineering-core/toolkit"]);assert.equal(l.packages["node_modules/@engineering-core/toolkit"].resolved.split("#")[1],p.devDependencies["@engineering-core/toolkit"].split("#")[1]);assert.ok(!Object.keys(read("package-lock.json").packages??{}).some(k=>k.includes("@engineering-core/toolkit")));});
test("catalog and managed integrity",()=>{const r=run("check");assert.equal(r.status,0,r.stderr);});
test("unobserved evaluations never pass",()=>{const r=run("eval");assert.equal(r.status,1);const result=JSON.parse(r.stdout);assert.equal(result.passed,false);assert.equal(result.complete,false);assert.deepEqual(result.errors,[]);});

test("managed skills and isolated toolkit share the same immutable Core revision",()=>{
 const config=read("engineering.config.json"),managedLock=read("engineering.lock.json"),p=read("tools/engineering/package.json"),l=read("tools/engineering/package-lock.json");
 const target=config.managed.revision, spec=p.devDependencies["@engineering-core/toolkit"];
 assert.match(target,/^[a-f0-9]{40}$/);
 assert.equal(config.managed.source,"rafarodrix/Engineering-Core");
 assert.equal(managedLock.source,config.managed.source);
 assert.equal(managedLock.revision,target);
 assert.equal(managedLock.destination,config.skills);
 assert.equal(spec,"github:rafarodrix/Engineering-Core#"+target);
 assert.equal(l.packages[""].devDependencies["@engineering-core/toolkit"],spec);
 assert.equal(l.packages["node_modules/@engineering-core/toolkit"].resolved.split("#").at(-1),target);
});


test("local specialization preserves seven entrypoints and five routed references",()=>{
 const suite=read(".skills-evaluations.json"),config=read("engineering.config.json");
 const expected=["engineering-governance","engineering-quality","syspro-api-exporta","syspro-erp-reports","syspro-erp-reports-deploy","syspro-mcp","syspro-reports-design-system"];
 assert.deepEqual([...suite.requiredSkills].sort(),[...expected].sort());
 const refs=[".skills/syspro-erp-reports/references/architecture-local.md",".skills/syspro-erp-reports/references/frontend-performance.md",".skills/syspro-reports-design-system/references/mobile-accessibility.md",".skills/syspro-erp-reports/references/testing-ci.md",".skills/syspro-erp-reports/references/scalability-observability.md"];
 const routes=readFileSync(resolve(root,"AGENTS.md"),"utf8");
 for(const ref of refs){assert.ok(readFileSync(resolve(root,ref),"utf8").startsWith("# "));assert.ok(routes.includes(ref),ref);}
 assert.equal(suite.cases.length,6);
 assert.deepEqual(config.managed.skills,["engineering-governance","engineering-quality"]);
});
