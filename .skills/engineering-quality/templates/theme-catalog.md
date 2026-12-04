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
