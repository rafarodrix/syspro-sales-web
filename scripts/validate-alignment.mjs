import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const rev=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim();
if(execFileSync("git",["status","--porcelain","--untracked-files=no"],{encoding:"utf8"}).trim())throw Error("Valide um HEAD limpo. Alterações rastreadas não podem ser atribuídas ao SHA.");
const dir=join(".engineering-evidence",rev);
mkdirSync(dir,{recursive:true});
// Não reutilizar resultados automáticos de uma tentativa anterior. Preservar apenas revisão humana explícita do mesmo SHA.
for(const file of ["source-audit","source-observation","appearance-chromium","appearance-webkit","visual-chromium","visual-webkit","scorecard","scorecard-input","alignment-summary"]){
 const path=join(dir,file+".json"); if(existsSync(path))rmSync(path);
}
const npm=process.env.npm_execpath;
if(!npm)throw Error("Execute npm run engineering:validate:alignment");
const stages=[
 ["engineering:validate:full"],
 ["ui:source-audit"],
 ["benchmark:table"],
 ["benchmark:dashboard"],
 ["test:e2e"],
 ["test:e2e:core"],
 ["ui:scorecard"],
];
const results=[];
for(const [script] of stages){
 console.log("\n=== "+script+" ===");
 const r=spawnSync(process.execPath,[npm,"run",script],{stdio:"inherit",env:process.env});
 const dirty=execFileSync("git",["status","--porcelain","--untracked-files=no"],{encoding:"utf8"}).trim();
 const current=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim();
 results.push({script,exitCode:r.status,signal:r.signal,error:r.error?.message,revision:current,clean:!dirty,passed:r.status===0&&!r.error&&!dirty&&current===rev});
 if(dirty||current!==rev){console.error("Checkout mudou durante a execução; evidência não qualificada.");break;}
}
const passed=results.length===stages.length&&results.every(r=>r.passed);
const summary={revision:rev,environment:{node:process.version,platform:process.platform},passed,results};
writeFileSync(join(dir,"alignment-summary.json"),JSON.stringify(summary,null,2));
console.log(JSON.stringify(summary,null,2));
process.exitCode=passed?0:1;
