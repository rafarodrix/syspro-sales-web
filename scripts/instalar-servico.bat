@echo off
setlocal
cd /d "%~dp0.."

echo ===[ SysproERP Reports - instalacao segura ]===
node -v >nul 2>&1
if errorlevel 1 (
  echo [ERRO] Node.js 26.15.0 nao encontrado.
  pause
  exit /b 1
)

node -e "const [a,b]=process.versions.node.split(String.fromCharCode(46)).map(Number);if(a!==26||b<15)process.exit(1)"
if errorlevel 1 (
  echo [ERRO] Runtime incompatível. Instale Node.js 26.15.0 ou superior dentro da série 26.
  exit /b 1
)
call npm --version
if errorlevel 1 exit /b 1
for /f "tokens=1-3 delims=." %%a in ('npm --version') do (
  if not "%%a"=="12" exit /b 1
  if %%b LSS 2 exit /b 1
  if %%b EQU 2 if %%c LSS 3 exit /b 1
)

if not exist ".env" (
  copy ".env.production.example" ".env" >nul
  echo [ACAO NECESSARIA] Edite .env antes de continuar.
  echo Defina URL HTTPS, segredo Better Auth, allowlist Syspro e administrador inicial.
  pause
)

findstr /C:"GERAR-COM" ".env" >nul && (
  echo [ERRO] Gere e configure BETTER_AUTH_SECRET no .env.
  pause
  exit /b 1
)
findstr /C:"TROQUE-POR" ".env" >nul && (
  echo [ERRO] Defina uma senha forte para SEED_ADMIN_PASSWORD no .env.
  pause
  exit /b 1
)

where pm2 >nul 2>&1
if errorlevel 1 (
  call npm install -g pm2
  if errorlevel 1 exit /b 1
)
call pm2 describe syspro-erp-reports >nul 2>&1
if not errorlevel 1 (
  echo Parando servico antes de atualizar dependencias e build...
  call pm2 stop syspro-erp-reports
  if errorlevel 1 exit /b 1
)

echo Instalando dependencias...
call npm ci
if errorlevel 1 ( pause & exit /b 1 )

echo Build de producao...
call npm run build
if errorlevel 1 ( pause & exit /b 1 )

if exist ".next\standalone\.next" xcopy /E /I /Y ".next\static" ".next\standalone\.next\static" >nul
if exist "public" xcopy /E /I /Y "public" ".next\standalone\public" >nul

echo Backup consistente antes das migrations...
node scripts\backup-sqlite.cjs
if errorlevel 1 ( pause & exit /b 1 )

echo Migrations e bootstrap inicial...
call npm run db:ensure
if errorlevel 1 ( pause & exit /b 1 )
call npx prisma migrate deploy
if errorlevel 1 ( pause & exit /b 1 )
echo Validando e contraindo credenciais legadas...
call npx tsx --env-file=.env prisma/contrair-credenciais.ts
if errorlevel 1 ( pause & exit /b 1 )
set "SYSPRO_MIGRATION_CONFIRMED=yes"
call npx tsx --env-file=.env prisma/contrair-credenciais.ts --apply
if errorlevel 1 ( pause & exit /b 1 )
set "SYSPRO_MIGRATION_CONFIRMED="
call npx tsx prisma/seed.ts
if errorlevel 1 ( pause & exit /b 1 )

echo Removendo dependencias exclusivas de desenvolvimento...
call npm prune --omit=dev
if errorlevel 1 ( pause & exit /b 1 )

call pm2 delete syspro-erp-reports >nul 2>&1
call pm2 start ecosystem.config.cjs
if errorlevel 1 exit /b 1
call pm2 save
if errorlevel 1 exit /b 1

echo [OK] Instalado. O host de escuta e definido por HOST no .env.
echo Em producao, prefira HOST=127.0.0.1 com um proxy HTTPS.
pause
