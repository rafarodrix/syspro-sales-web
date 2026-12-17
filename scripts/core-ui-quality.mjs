import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const cli="tools/engineering/node_modules/@engineering-core/toolkit/bin/engineering.mjs";
const contract="tools/engineering/node_modules/@engineering-core/toolkit/templates/ui-quality-contract.json";
const read=path=>JSON.parse(readFileSync(path,"utf8"));
const revision=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim();
if(!/^[a-f0-9]{40}$/.test(revision))throw Error("Revisão Git inválida");
const dir=join(".engineering-evidence",revision);
mkdirSync(dir,{recursive:true});
function run(args,name){
  const r=spawnSync(process.execPath,[cli,...args],{encoding:"utf8",maxBuffer:32*1024*1024});
  if(r.stderr)process.stderr.write(r.stderr);
  const out=join(dir,name+".json");
  if(r.stdout)writeFileSync(out,r.stdout);
  if(r.error)throw r.error;
  if(!r.stdout)throw Error("Core não retornou evidência: "+name);
  const data=JSON.parse(r.stdout);
  console.log(JSON.stringify({name,path:out,passed:data.passed,status:r.status,blockers:data.blockers,errors:data.errors?.slice(0,10)}));
  return {status:r.status,data};
}
const command=process.argv[2];
if(command==="source"){
  const r=run(["audit-source","tools/engineering/source-audit.json"],"source-audit");
  writeFileSync(join(dir,"source-observation.json"),JSON.stringify({
    id:"tokens",revision,executed:true,method:"static",source:join(dir,"source-audit.json"),
    command:"npm run ui:source-audit",status:r.status===0&&r.data.passed?"passed":"failed",
  },null,2));
  process.exitCode=r.status===0&&r.data.passed?0:1;
} else if(command==="scorecard"){
  const browsers=read(contract).policy.browsers;
  const appearance=read("tools/engineering/appearance-contract.json");
  const visual=read("tools/engineering/visual-contract.json");
  const runs=kind=>browsers.flatMap(browser=>{
    const source=join(dir,kind+"-"+browser+".json");
    if(!existsSync(source))return [];
    return [{browser,source,evidence:read(source)}];
  });
  const source=join(dir,"source-observation.json");
  const manual=join(dir,"manual-review.json");
  const observacoes=existsSync(manual)?read(manual):[];
  if(!Array.isArray(observacoes))throw Error("manual-review.json deve conter um array de observações verificadas");
  if(observacoes.some(o=>["tokens","contrast-matrix","visual-regression"].includes(o.id)))throw Error("Auditorias automáticas não podem ser substituídas por declaração manual");
  const input={
    project:"syspro-sales-web",revision,
    observations:[...(existsSync(source)?[read(source)]:[]),...observacoes],
    appearance:{expected:appearance,runs:runs("appearance")},
    visual:{expected:visual,runs:runs("visual")},
  };
  const path=join(dir,"scorecard-input.json");
  writeFileSync(path,JSON.stringify(input,null,2));
  const r=run(["ui-scorecard",contract,path],"scorecard");
  console.log("Observações ainda não verificadas:",r.data.results?.filter(x=>x.status==="unverified").map(x=>x.id).join(", "));
  process.exitCode=r.status===0&&r.data.passed?0:1;
} else throw Error("Use source ou scorecard");
