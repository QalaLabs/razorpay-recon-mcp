@echo off
REM Razorpay Recon Setup Script
REM Run this after cloning to set up your environment

echo ========================================
echo Razorpay Reconciliation MCP - Setup
echo ========================================
echo.

REM Install dependencies
call npm install
if %ERRORLEVEL% neq 0 (
    echo ERROR: npm install failed
    exit /b 1
)
echo [OK] Dependencies installed

REM Create .env from example if not exists
if not exist .env (
    copy .env.example .env
    echo [OK] .env created from .env.example
    echo IMPORTANT: Edit .env with your credentials
) else (
    echo [SKIP] .env already exists
)

REM Build TypeScript
call npx tsc
if %ERRORLEVEL% neq 0 (
    echo ERROR: TypeScript build failed
    exit /b 1
)
echo [OK] TypeScript build complete

echo.
echo ========================================
echo Setup complete!
echo.
echo Next steps:
echo 1. Edit .env with your Razorpay API keys
echo 2. Edit .env with Odoo credentials
echo 3. Edit .env with Convertway WhatsApp credentials
echo 4. Run: npm run dev
echo 5. For backtest: npm run backtest
echo ========================================
