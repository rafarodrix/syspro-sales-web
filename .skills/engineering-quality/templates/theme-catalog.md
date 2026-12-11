# Catálogo e configuração de aparência

## Inventário obrigatório
Revisão do consumidor, arquivo canônico de tokens, versão de biblioteca, temas efetivos, provider/resolvedor, armazenamento atual, configuração de marca, consumidores CSS/JS/SVG/charts, portal de diálogo e impressão. Registrar lacunas sem inventar implementação.

## Contrato
- Superfície/base: catálogo local de identificadores permitidos, com fonte e revisão. Exemplos de famílias Tailwind: slate, zinc, stone. Não confundir com baseColor do CLI.
- Acento primário: catálogo independente de pares primary/primary-foreground e foco, por modo efetivo. Exemplos: blue, teal, indigo. Tokens de status/domínio não são sobrescritos por marca.
- Modo: light/dark/system. Contraste: normal ou opções de acessibilidade aprovadas. Cada combinação disponibilizada deve ser homologada; não oferecer combinações inválidas.
- Marca: padrão institucional autorizado, override por empresa/unidade somente quando necessário e autorizado; ausência de override significa herança declarada. Não herdar autorização operacional ou credenciais.
- Preferência pessoal: modo/contraste e paleta quando a política permitir. Persistir por conta quando autenticada e exigir isolamento na troca de conta. Uma única resolução e uma única tela de configuração por responsabilidade. Sem CSS arbitrário fornecido pelo usuário.

## Composição
Resolver marca efetiva no servidor; resolver preferências allowlisted e modo efetivo com SSR consistente. Aplicar valores aos tokens canônicos do produto; preservar aliases semânticos e não criar segundo theme provider. Prévia local com portais coerentes, restaurar padrão explicitamente, não salvar antes de confirmação institucional.

## Aceite
Inventariar todas as combinações ofertadas. Contraste de texto normal >=4.5:1, grande >=3:1 e não textual aplicável >=3:1. Testar composição alfa e cores computadas no browser; incluir shell, sidebar, diálogos, tabela, gráficos, status, foco, hover e disabled conforme WCAG. Verificar 320px/390px e desktop, troca de modo do sistema, reload, troca de conta/empresa, autorização negativa de marca, ausência de flash e restauração. Registrar SHA, comando, capturas e resultados reais. Não declarar WCAG integral a partir de auditoria estática.

## Referências
https://ui.shadcn.com/docs/theming
https://ui.shadcn.com/colors
https://ui.shadcn.com/docs/components-json
https://tailwindcss.com/docs/theme
https://www.w3.org/TR/WCAG22/

## Refinamento de componentes e evidência de mercado
- Preferir tokens semânticos e pares de superfície/foreground (shadcn/ui, Spectrum e Atlassian). Separar bordas decorativas de limites necessários à identificação de controles; preservar contraste funcional e foco conforme WCAG 2.2. Não reduzir opacidade global para obter estética. Contraste elevado explícito do produto não equivale a prefers-contrast do sistema.
- Seletores de paleta/superfície devem mostrar amostras do catálogo canônico por modo efetivo, nome textual e estado selecionado não dependente exclusivamente de cor. Evitar segunda tabela manual de cores; gerar ou resolver amostras da mesma fonte e testar paridade. Prévia reversível sem escrita até confirmação; restauração em cancelamento, navegação ou falha. Após confirmação, reconciliar resposta persistida do servidor; não mascarar falha de leitura com preview permanente. Preservar autoridade institucional e preferências pessoais, inclusive contraste mínimo.
- Quando migrar classes para atributos independentes, inventariar SSR, provider, CSS, portais, scripts, observadores de mutação (inclusive gráficos), testes e documentação. Testar mudanças de atributo e cores computadas, não apenas contagem de pares. Remover classes antigas somente quando não houver consumidores comprovados. Não copiar persistência de um produto pessoal para um multiempresa.
- Primitivas: ações primárias explícitas, secundárias/ghost conforme hierarquia; status passivo sem hover que sugira ação; card somente por agrupamento semântico; tabela delega densidade à primitive sem alterar consulta, paginação ou totais; diálogo/sheet usam scrim, superfícies elevadas e rodapés consistentes com foco/restauração e reduced motion. Navegação ativa conserva aria-current, texto e peso além de cor. Formulários têm ações consistentes sem duplicar submit. Gráficos observam todos os eixos de aparência e mantêm semântica dos dados.
- Verificar mudanças com inventário de consumidores, lint por ocorrência (não esconder violações), build, testes de interação e matriz visual. Auditoria estática, redução de avisos duplicados e PR publicado não equivalem a homologação. Não promover biblioteca ou infraestrutura sem benchmark/necessidade, licença, compatibilidade, manutenção e custo de migração.
- Evidência de origem: Portal, PR354 / main eeee8e491a3fb820dcdee356591ba8bc6789c217; migração data-palette implementada, validação visual relatada pelo operador; refinamento subsequente em refactor/design-refinement ainda sem homologação integral. Manter decisões locais até aprovação e paridade.
- Referências consultadas em 2026-12-07: https://ui.shadcn.com/docs/theming ; https://spectrum.adobe.com/page/design-tokens/ ; https://atlassian.design/foundations/tokens/design-tokens ; https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast .

## Persistência e recuperação — aceite de nova sessão
- Separar prévia transitória de estado confirmado. Após gravação institucional, reler pela mesma fonte utilizada no SSR e comparar todos os eixos antes de declarar sucesso; divergência ou indisponibilidade deve ser explicitada.
- Banco é autoridade; snapshot de apresentação validado é apenas fallback e nunca deve sobrescrever dados oficiais. Não compartilhar preferências pessoais entre contas. Registrar origem (confirmada, fallback ou default), sem credenciais.
- Testar nova sessão sem armazenamento de aparência, cliente autorizado independente, reinício de backend/frontend e falha transitória. Comparar atributos e cores computadas; testar alterações realmente persistidas em ambiente dedicado, restaurando o estado original. Não tratar teste de reload na mesma sessão como prova de persistência.

## Regressão de primeira pintura e hidratação

Usar catálogo canônico único para CSS inicial e atualização em runtime; não duplicar valores em scripts, providers e CSS. Resolver aparência institucional por contexto autorizado. Preferência pessoal e snapshot visual não são autoridade institucional; nenhum hint não escopado pode carregar marca de outro tenant ou conta. Em ambiente novo, não criar migração ou fallback de persistência local sem necessidade comprovada; para preferências que precisam sincronizar, usar fonte autenticada oficial. Se a primeira pintura não conhece o contexto, usar shell neutro consistente, não a última marca indiscriminadamente.

Testar captura de primeira pintura antes de hidratação e após estabilização, incluindo F5, hard reload, nova sessão, armazenamento bloqueado, troca rápida de contexto, logout, preferência do sistema e portais. Comparar cores computadas, atributos, layout e estado selecionado; não confundir ausência de warning de hidratação com ausência de flash. Remover definições concorrentes somente após paridade; não ocultar página indefinidamente.
