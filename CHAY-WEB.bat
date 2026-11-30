@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Can cai Node.js 22.13 tro len. Nen dung Node.js 24 LTS.
  pause
  exit /b 1
)
node -e "const [major, minor] = process.versions.node.split('.').map(Number); process.exit(major > 22 || (major === 22 && minor >= 13) ? 0 : 1)"
if not "%errorlevel%"=="0" (
  echo Can Node.js 22.13 tro len. Hay dung Node.js 24.
  pause
  exit /b 1
)
node scripts\setup-local.mjs
if not "%errorlevel%"=="0" goto :error
node scripts\local-server.mjs --open
if not "%errorlevel%"=="0" goto :error
exit /b 0
:error
echo Chua chay duoc. Xem thong bao phia tren va huong dan README.md.
pause
exit /b 1
