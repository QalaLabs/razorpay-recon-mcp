@echo off
REM Generate Razorpay merchant token from API key + secret

set /p KEY_ID="Enter Razorpay Key ID: "
set /p KEY_SECRET="Enter Razorpay Key Secret: "

echo %KEY_ID%:%KEY_SECRET% | openssl base64 -A

echo.
echo Copy the output above. It goes into your .env as RAZORPAY_AUTH_HEADER
echo Format: "Basic <output>"
