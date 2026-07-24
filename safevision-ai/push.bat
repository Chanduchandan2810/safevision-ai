@echo off
set GIT="C:\Program Files\Git\cmd\git.exe"

echo Initializing repository...
%GIT% init

echo Setting mock config for commit...
%GIT% config user.email "safevision@example.com"
%GIT% config user.name "SafeVision Admin"

echo Adding files...
%GIT% add .

echo Committing...
%GIT% commit -m "First commit: SafeVision full dashboard implementation Phase 1-8"

echo Branching to main...
%GIT% branch -M main

echo Adding remote...
%GIT% remote add origin https://github.com/Chanduchandan2810/testing-frontend-of-detection.git

echo.
echo =========================================================
echo Done! Now, to push your code to GitHub, please type:
echo "%GIT%" push -u origin main
echo.
echo (This step might open a browser window to ask you to sign into GitHub to authorize the push).

