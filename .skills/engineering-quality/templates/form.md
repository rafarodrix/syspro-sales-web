# Formulário
## Gatilho
Cadastro, edição, configuração ou cadastro contextual.
## Pré-requisitos e fontes de verdade
Schema, defaults, contrato de persistência, formulário mestre, permissões e dados sensíveis.
Consultar skill proprietária e versões instaladas; adaptar ao contrato real.
## Procedimento
Reusar primitives; definir parse de unidades e ausência/null; validar no servidor; labels, erro associado, foco, submit único e rascunho preservado; retorno DTO persistido; segredo write-only.
## Exemplo conceitual
Exemplo: schema → formulário → comando autorizado → DTO → feedback e retorno ao contexto original.
## Antipadrões
Escritor paralelo, duplo submit, coerção ambígua, preencher segredo real, limpar rascunho na falha.
## Testes e aceite
Testar inválido, conflito, falha de rede, autorização, sucesso, teclado, fechamento e retorno contextual.
## Evidência
Registrar SHA, ambiente, comandos, casos aprovados/falhos e limites. Não declarar execução inexistente nem autorizar produção.

## Checklist mobile adicional
Campos compartilhados com fonte computada de 16px em mobile, ações de 44px, espaçamento adequado, labels e erro associado, teclado e inputmode apropriados, foco restaurado, safe area e scroll no diálogo/bottom sheet. Não bloquear zoom, não depender de hover/swipe, preservar rascunho durante mudança de tema, falha de rede e aviso de atualização PWA. Não persistir segredo ou mutação em cache offline por padrão.

## Cadastro contextual e escopo
Formulário rápido reutiliza mestre, contrato e autorização. Preservar rascunho pai, seleção, foco e dados não salvos. Evitar submissão aninhada e gravação antecipada; retornar DTO confirmado. Preferências pessoais não modificam identidade institucional; validar troca de unidade/usuário, persistência e autorização.

Uma ação contextual (+) junto ao campo, com nome acessível, somente quando permitida; uma opção direta, múltiplas em menu existente. Não duplicar ação equivalente nem usar opção sentinela de criação. Preservar ações de coleção distintas. Testar retorno do foco e seleção do DTO após gravação; cancelar ou falhar não modifica rascunho pai.
