@echo off
setlocal
set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"
set "MYSQLD=C:\xampp\mysql\bin\mysqld.exe"
set "MYSQL_INI=C:\xampp\mysql\bin\my.ini"
set "PHP=C:\xampp\php\php.exe"

echo [1/3] Verificando MariaDB en el puerto 3307...
netstat -ano | findstr ":3307" | findstr "LISTENING" >nul
if errorlevel 1 (
    echo      Iniciando MariaDB...
    start "MariaDB GameZone" /min "%MYSQLD%" --defaults-file="%MYSQL_INI%" --port=3307 --console
    timeout /t 7 /nobreak >nul
) else (
    echo      MariaDB ya esta corriendo.
)

echo [2/3] Verificando servidor PHP en el puerto 8000...
netstat -ano | findstr ":8000" | findstr "LISTENING" >nul
if errorlevel 1 (
    echo      Iniciando servidor PHP...
    start "UltiHub PHP" /min "%PHP%" -S 127.0.0.1:8000 -t "%ROOT%" "%ROOT%\router.php"
    timeout /t 3 /nobreak >nul
) else (
    echo      El servidor PHP ya esta corriendo.
)

echo [3/3] Abriendo UltiHub en el navegador...
start "" "http://127.0.0.1:8000"

echo.
echo Listo. Si es la primera vez, importa:
echo   database\gamezone_proyecto_final.sql
echo.
endlocal
