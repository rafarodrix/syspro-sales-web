# SysproERP Reports

Aplicação web local (Next.js) para **consultar e apresentar as vendas do Syspro ERP** via API de exportação. Roda no servidor do cliente; o navegador nunca acessa a API do Syspro diretamente (o backend filtra por empresa).

## Stack

- Next.js (App Router) + React + TypeScript
- Tailwind CSS + shadcn/ui
- Better Auth (usuário/senha/sessão, RBAC por perfil)
- Prisma + SQLite
- API do Syspro: rota `/api/exporta/...` (sem IIS) ou `/sysproserverisapi.dll/api/exporta/...` (com IIS)

## Requisitos

- Node.js 26.15.0 e npm 12.2.3
- API de exportação do Syspro acessível na rede (ex.: `http://localhost:1234`)

## Setup

```bash
npm install
# criar .env a partir de .env.production.example e configurar os valores obrigatorios
npx prisma migrate dev
npx prisma generate
npm run dev
```

Acesse `http://localhost:3000`.

### Bootstrap (primeiro admin)

```bash
SEED_ADMIN_EMAIL=admin@empresa.com SEED_ADMIN_PASSWORD="senha-forte-com-12-ou-mais" npx tsx prisma/seed.ts
```

O bootstrap cria somente um administrador e apenas quando o banco nao possui usuarios.
Ele nunca redefine senhas ou cria contas demonstrativas. Em producao, publique o app
atras de HTTPS e configure `SYSPRO_ALLOWED_ORIGINS` com as origens exatas do Syspro.

## Qualidade e testes

```bash
npm run check          # lint + TypeScript + testes unitários
npm run test:coverage  # cobertura dos testes unitários
npm run test:coverage:critical # exige >=70% nos serviços críticos
npm run build          # build standalone de produção
npm run test:e2e       # smoke tests no navegador
```

O comando `npm start` inicia o build standalone e, por isso, requer um `npm run build`
anterior. Em produção, `DATABASE_URL` relativa é resolvida a partir da pasta de instalação.

## Estrutura

```
app/
  login/          página pública de login
  vendas/         consulta de vendas (CNPJ + período)
  usuarios/       admin: gerencia usuários e CNPJs liberados
  configuracoes/  admin: URL/IIS da API + cadastro CNPJ ↔ empresa_codigo
  api/
    auth/         Better Auth
    vendas/       POST — consulta (backend → API Syspro, filtra empresa)
    estoque/      POST — movimentações/Kardex
    relatorios/   relatórios, incluindo compras
    empresas/     admin — cadastro de empresa
    usuarios/     admin — criar usuário / liberar CNPJ
    configuracao/ admin — salvar conexão
lib/
  api-route.ts    autenticação, JSON, rate limit e empresa autorizada nas APIs
  auth.ts         instância Better Auth
  database.ts     PrismaClient (adapter SQLite)
  syspro-api.ts   cliente da API Syspro (rotas do manual)
prisma/schema.prisma  User/Session/Account/Empresa/UserEmpresa/Configuracao
.skills/              Skills de projeto (ver abaixo)
```

## Skills do projeto (.skills/)

Skills versionadas no repo (formato SKILL.md), referenciadas pelo `AGENTS.md`:

- `SysproERP Reports` — arquitetura, estrutura, comandos e armadilhas do app
- `syspro-api-exporta` — API de exportação do Syspro (URLs com/sem IIS, datas, campos)
- Referências locais de arquitetura, performance, testes, cache e ergonomia: consultar o roteamento em `AGENTS.md`; não são skills independentes.
- `syspro-erp-reports-deploy` — instalação e atualização do standalone no cliente

## Fluxo de segurança

Usuário loga → seleciona CNPJ autorizado → Next identifica `empresa_codigo` → consulta API do Syspro no backend → filtra empresa → apresenta.

## URLs da API Syspro (confirmadas)

- Sem IIS: `http://servidor:porta/api/exporta/produto/venda?dt_inicial=DD/MM/AAAA&dt_final=DD/MM/AAAA`
- Com IIS: `http://servidor:porta/sysproserverisapi.dll/api/exporta/produto/venda?dt_inicial=DD/MM/AAAA&dt_final=DD/MM/AAAA`

A escolha é feita na tela **Configurações**.
