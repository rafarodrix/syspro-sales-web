import { createInterface } from "node:readline";

// Entrada: JSON Lines do processo Reports, ou linha PM2 prefixada antes do JSON.
const eventos = new Set(["syspro_cache_load", "syspro_http", "syspro_kardex_exportacao", "syspro_kardex_horas", "syspro_kardex_cobertura_horas", "syspro_cache_state", "syspro_cache_hit", "syspro_cache_miss", "syspro_inflight_join", "syspro_cache_overload", "syspro_inflight_abandoned"]);
const grupos = new Map();
const entrada = createInterface({ input: process.stdin, crlfDelay: Infinity });
for await (const linha of entrada) {
  const inicio = linha.indexOf("{");
  if (inicio < 0) continue;
  let dado;
  try { dado = JSON.parse(linha.slice(inicio)); } catch { continue; }
  if (!dado || !eventos.has(dado.event)) continue;
  const dominio = ["vendas","entregas","estoque","devolucoes","financeiro","producao"].includes(dado.dominio) ? dado.dominio : "outro";
  // Os eventos HTTP já registram a rota, nunca URL com query ou credencial.
  const rota = dado.event === "syspro_http" && typeof dado.route === "string" && /^\/[a-zA-Z0-9/_ .-]+$/.test(dado.route) ? dado.route : undefined;
  const chave = JSON.stringify([dado.event, dominio, rota]);
  const grupo = grupos.get(chave) ?? { evento: dado.event, dominio, rota, total: 0, falhas: 0, tempos: [], entradasMax: 0, pesoMax: 0, rssProcessoMaxBytes: 0, expiradas: 0, removidasPorLimite: 0, ativosMax: 0, movimentos: 0, chavesConciliadas: 0 };
  grupo.total++;
  if (dado.success === false) grupo.falhas++;
  if (typeof dado.durationMs === "number" && Number.isFinite(dado.durationMs) && dado.durationMs >= 0) grupo.tempos.push(dado.durationMs);
  for (const [origem,destino] of [["entradas","entradasMax"],["peso","pesoMax"],["rssBytes","rssProcessoMaxBytes"],["ativos","ativosMax"]]) {
    if (typeof dado[origem] === "number" && Number.isFinite(dado[origem])) grupo[destino] = Math.max(grupo[destino], dado[origem]);
  }
  for (const nome of ["expiradas","removidasPorLimite","movimentos","chavesConciliadas"]) if (typeof dado[nome] === "number" && Number.isFinite(dado[nome])) grupo[nome] += dado[nome];
  grupos.set(chave, grupo);
}
for (const grupo of grupos.values()) {
  const { tempos, ...dados } = grupo;
  tempos.sort((a,b)=>a-b);
  const percentil = p => tempos.length ? tempos[Math.max(0,Math.ceil(tempos.length*p)-1)] : null;
  console.log(JSON.stringify({ ...dados, amostrasLatencia: tempos.length, p50Ms: percentil(.50), p95Ms: percentil(.95), maxMs: tempos.at(-1) ?? null }));
}
