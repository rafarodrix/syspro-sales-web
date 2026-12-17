---
name: mobile-accessibility
description: Use em alterações de interação, navegação ou layout adaptativo do Reports; não para consultas, contratos ou migrations sem efeito na UI.
---

# Mobile e acessibilidade

Consultar [UX central](../engineering-quality/references/ui.md) para metodologia transversal. Os limites e padrões abaixo são específicos do Reports.

## Invariantes

- Projeto mobile de referência: 390×844; verificar também 320px quando pertinente, desktop e viewport amplo com touch. Não confundir viewport de teste com largura mínima suportada.
- Controle tocável essencial tem pelo menos 44×44 CSS px quando `any-pointer: coarse`, inclusive em dispositivo híbrido ou viewport amplo. Densidade compacta não deve reduzir esses alvos; inputs touch com fonte computada de pelo menos 16px. Aplicar os fundamentos centrais de foco e zoom.
- Não pode existir overflow horizontal da página. Tabelas podem rolar dentro de região nomeada e com indicação visual.
- Drawer/modal possui nome acessível, foco inicial, fechamento por Escape, bloqueio de scroll e devolução de foco.
- Ícone isolado exige `aria-label`; estado expandido usa `aria-expanded` e `aria-controls`.
- Erros usam `role="alert"`; carregamentos e resultados usam status compreensível sem depender somente de cor.
- Formulários mantêm label, autocomplete, `aria-invalid` e mensagem associada.

## Validação

Rode o projeto Playwright `mobile` e o desktop afetado; quando mudar ergonomia, cobrir também viewport amplo com touch. Inspecione console, clipping, alvos de toque, teclado, drawer e ao menos uma interação real. Para tabelas, teste dados suficientes para provocar paginação e rolagem.
