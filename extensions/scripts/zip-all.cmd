@echo off
rem Creates one ZIP per extension in extensions\dist\.  Usage: zip-all.cmd [07 12 ...]
rem Double-click from Explorer, or run from a terminal. Set NOPAUSE=1 to skip the final pause.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0zip-all.ps1" %*
set EXITCODE=%ERRORLEVEL%
if not defined NOPAUSE (echo %cmdcmdline% | find /i "/c" >nul && pause)
exit /b %EXITCODE%
