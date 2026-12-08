# Grupos corporativos Syspro

Estado: **fase de expansão concluída** (schema + criptografia + resolução + backfill).
O campo legado `Empresa.sysproToken` continua preenchido como fallback e será removido
na contração, depois de a equivalência ser comprovada em produção.

## Modelo

```
GrupoSyspro (conexão)                 Empresa / CNPJ (credencial)
  id, nome (livre)                      id, cnpj, empresaCodigo
  baseUrl (DDNS)                        grupoId            → herda origem e modo
  useIis (SysproServer | IIS)           baseUrlOverride?   → vence o grupo
                                        useIisOverride?    → vence o grupo
                                        tokenCifrado       → AES-256-GCM, único por CNPJ
```

Resolução (mais específico primeiro):

```
origem  = empresa.baseUrlOverride ?? grupo.baseUrl ?? empresa.sysproBaseUrl (legado)
modo    = empresa.useIisOverride  ?? grupo.useIis  ?? empresa.sysproUseIis  (legado)
token   = empresa.tokenCifrado    ?? empresa.sysproToken (legado)
```

O grupo **nunca** fornece token: credencial é sempre do CNPJ.

## Por que assim

- O Syspro emite credencial por CNPJ; origem/DDNS e o modo (SysproServer x IIS) são a
  mesma coisa para todas as empresas de um grupo.
- Trocar o DDNS de um grupo é 1 edição e vale para todas as filiais.
- Vazamento de um token afeta um CNPJ, não o grupo.
- Grupos não precisam ser matriz/filial: Vitrine (5 lojas) e Supra (2 empresas) são
  grupos corporativos.

## Criptografia

```
SYSPRO_CREDENTIAL_KEY = 32 bytes em hexadecimal (64 caracteres), fora do banco
envelope = v1.<iv base64url>.<tag base64url>.<dados base64url>
AAD      = ["syspro-company-token", "v1", empresaId]
```
Copiar o cifrado de uma empresa para outra falha na autenticação. Se a chave for perdida,
as credenciais cifradas não podem ser recuperadas — guarde-a em cofre separado.

## Operação

```
npm run groups:preflight     # relatório: grupos sugeridos, empresas, impressão do token
SYSPRO_MIGRATION_CONFIRMED=yes npm run groups:migrate   # escreve: cria grupos, vincula, cifra
```

O backfill agrupa por `(baseUrl, useIis)`, usa o primeiro nome da razão social como nome do
grupo (editável) e não sobrescreve credencial já cifrada.

## Contração (pendente)

1. Comparar resultados (vendas, compras, margens) com a mesma empresa/período antes e depois.
2. Confirmar que nenhuma empresa depende do legado (`sysproToken` nulo em todas).
3. Remover `Empresa.sysproToken` e o fallback em `config-syspro.ts`.
