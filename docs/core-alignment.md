# Alinhamento do Syspro Reports ao Engineering Core — ALIGN01–19

Referência: Core `c885e2bd0b19c4e4a251e54dd7ec13e14a37aa1f`. O consumidor mantém seus contratos de domínio, autorização e relatórios; não modifica o Core. Este documento registra implementação, não homologação.

| ID | Entrega | Evidência prevista na validação |
| --- | --- | --- |
| ALIGN01 | Painel de visualização em Exibição, Colunas, Ordem e Larguras | E2E de compras |
| ALIGN02 | Restauração por seção e aplicação atômica | Testes do motor e E2E |
| ALIGN03 | Restauração visual preserva ordenação, modo e paginação | Motor e E2E |
| ALIGN04 | Identidades, colunas obrigatórias e posições fixas | Testes do motor |
| ALIGN05 | Larguras em pixels por teclado, limites e automático | E2E e motor |
| ALIGN06 | Leitura versionada, compatibilidade com registros legados | Testes de preferência |
| ALIGN07 | Revisão do registro e rejeição de concorrência | Testes de ação |
| ALIGN08 | Catálogo de superfícies canônicas e identidade Original | Testes do consumidor |
| ALIGN09 | Semântica de cores, tipografia e eliminação de cores utilitárias de status | Auditoria de fonte |
| ALIGN10 | 32 combinações reais de aparência, pares semânticos de contraste | Chromium e WebKit |
| ALIGN11 | Bordas, foco e contraste dos controles reais | Evidência visual |
| ALIGN12 | Auditoria de fonte nas áreas manuscritas da UI | ui:source-audit |
| ALIGN13 | Scorecard oficial, observações verificáveis | ui:scorecard |
| ALIGN14 | Capturas e medições de reflow, foco e controles | Rotas /login, /estoque e /oportunidades |
| ALIGN15 | Chromium e WebKit, quatro larguras | test:e2e:core |
| ALIGN16 | Evidência associada ao SHA limpo e resultado agregado | alignment-summary.json |
| ALIGN17 | Motor compartilhado, paginação e limites | Testes, benchmark e E2E |
| ALIGN18 | Exportação independente da página e ordenação | Testes dos geradores e E2E |
| ALIGN19 | Verificação de conteúdo CSV, XLSX e PDF | Testes dos geradores; download CSV de compras |

## Decisões

- As preferências continuam no armazenamento atual. O leitor aceita versão 1 e o formato sem versão, e rejeita uma versão futura desconhecida. A escrita conserva o formato compatível com o leitor anterior, sem migração de banco. A revisão é derivada do registro bruto; uma gravação concorrente não sobrepõe silenciosamente a outra. Em conflito o usuário pode recarregar a configuração confirmada, descartando seu rascunho local.
- O painel aplica o rascunho apenas ao confirmar; o reset visual não altera o tamanho da página, a ordenação ou o modo de apresentação. Aba/ordem/largura têm controles de teclado. A primeira coluna fixa, quando declarada pelo consumidor, permanece obrigatória. A autorização do catálogo precede a preferência.
- A identidade institucional Original permanece específica do produto. A auditoria permite apenas literais da identidade registrados por contexto e prova exata; não inclui código gerado. A matriz de contraste usa cores computadas no navegador, não um catálogo CSS plano.
- Não foram acrescentadas dependências nem migrations. As rotinas de evidência usam o toolkit privado já fixado e não ampliam a CI remota. Os testes de navegador usam o SQLite sintético, nunca a base de cliente.

## Uma validação consolidada (depois de concluir as implementações)

```powershell
npm.cmd ci
npm.cmd run engineering:install
npm.cmd exec -- playwright install chromium webkit
npm.cmd run engineering:validate:alignment
```

O comando executa a validação existente, auditoria de fonte, benchmark, E2E existente, E2E Core e scorecard. A saída em `.engineering-evidence/<SHA>/` contém JSON por auditoria, PNGs e `alignment-summary.json`. Execução anterior não qualifica um novo SHA. Nenhum resultado é pré-aprovado; o resumo falha em etapa malsucedida, revisão alterada ou observações obrigatórias ausentes.

## Homologação e limites da evidência

Revisar os PNGs e os resultados das medições. São referências das três rotas representativas, não comparação pixel a pixel com uma baseline já aprovada. A suíte de compras é repetida em WebKit mobile. Testes dos geradores verificam o conteúdo integral filtrado de PDF/XLSX/CSV; o download de navegador incluído cobre CSV. A homologação de PDF/XLSX no fluxo real, rotas adicionais e dispositivos físicos continua necessária para declarar paridade completa.

O scorecard não trata declarações como provas de execução. Os itens que requerem observação humana/runtime não observados ficam sem confirmação. Após a inspeção, registrar somente observações realmente verificadas em `.engineering-evidence/<SHA>/manual-review.json`, conforme o contrato oficial do toolkit (`id`, `revision`, `executed`, `method`, `source`, `command` quando aplicável, `status`; respeitar método e evidência exigidos por item). Não substituir auditorias automáticas por observações manuais. Reavaliar com `npm.cmd run ui:scorecard` no mesmo SHA; se houver mudança de código, repetir o gate agregado no SHA novo. Não declarar pronto para merge até que o gate conjunto e a revisão necessária sejam aprovados.

O custo de aquisição/reposição é uma regra específica do Syspro; este alinhamento não altera nem substitui os conceitos de custo por uma regra genérica do Core.
