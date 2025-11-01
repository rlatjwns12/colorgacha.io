@echo off
echo [SERVER] Color Gacha 서버 시작 중...
echo.

cd /d "%~dp0server"

echo [INSTALL] 의존성 설치 중...
call npm install

echo.
echo [DB] 데이터베이스 초기화 중...
call npm run init-db

echo.
echo [START] 서버 시작 중...
echo 브라우저에서 http://localhost:3000 에 접속하세요!
echo.

call npm start

pause