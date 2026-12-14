# TypeScript e contratos Zod
## Fronteiras
Identificar schema, DTO, consumidores, exports e versão. Tipo estático não valida JSON, env, webhook ou resposta upstream. Usar unknown na entrada não confiável e parse na fronteira conforme API instalada; mapear falha a erro tipado sem payload sensível.
## Implementação
- Preservar strict e regras existentes; não adicionar any, casts ou ts-ignore para esconder falha. Avaliar noUncheckedIndexedAccess e exactOptionalPropertyTypes separadamente, com migração e testes; não ativar globalmente por estética.
- Distinguir campo ausente, undefined, null, false e zero. PATCH parcial não é substituição; rejeitar campos imutáveis e payload vazio conforme contrato. Não coagir dinheiro, datas ou quantidades ambiguamente.
- Usar uniões discriminadas para estados e operações mutuamente exclusivos; exhaustiveness e tipos de erro explícitos. Diferenciar tipos de entrada e saída quando schema transforma valores.
- Schema compartilhado somente quando fronteira e ownership justificam; não importar ORM/backend no frontend. Evitar duplicar tipos gerados; atualizar exports e consumidores em conjunto.
## Aceite
Testar inválido, campos desconhecidos conforme contrato, limites, ausência/null, transformações e serialização; rodar typecheck, testes de contrato e build aplicável. Registrar incompatibilidades e versão; não alterar formato público silenciosamente.
Fontes: [strict](https://www.typescriptlang.org/tsconfig/strict.html), [exactOptionalPropertyTypes](https://www.typescriptlang.org/tsconfig/exactOptionalPropertyTypes.html), [noUncheckedIndexedAccess](https://www.typescriptlang.org/tsconfig/noUncheckedIndexedAccess.html). Zod: verificar documentação e API instalada antes de implementar.

## Superfície pública e projeções
- Manter exportações apenas quando houver consumidores ou contrato público intencional. Investigar imports dinâmicos, geração e integrações antes de restringir símbolos; não apagar implementação ou contrato apenas por alerta de scanner.
- Ao alterar projeções de leitura, atualizar contrato, consumidores e testes conjuntamente. Campos históricos exigidos não devem desaparecer nem ser reconstruídos a partir de configuração vigente.

## Nomes e módulos
Tipos, interfaces, classes e componentes em PascalCase; funções e variáveis camelCase; UPPER_SNAKE_CASE para constantes institucionais realmente constantes. Não exigir prefixos I/T nem sufixo Type indiscriminadamente. Arquivos kebab-case, sufixos semânticos .schema.ts, .types.ts, .test.ts ou .spec.ts conforme runner; não criar arquivo de tipos para um tipo privado simples. Usar import type quando adequado à configuração, aliases coerentes entre compilador, runtime, bundler e testes; preservar exports de package e resolução ESM/CJS, inclusive extensões exigidas pelo runtime. Não introduzir barrel global ou duplicar tipos inferíveis do schema. Referência: https://www.typescriptlang.org/docs/handbook/modules/reference.html .
