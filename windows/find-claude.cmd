@echo off
rem Sets CLAUDE_EXE to the Claude Code program: the one on the PATH, the usual install, or the copy inside the desktop app.
set "CLAUDE_EXE="
for %%C in (claude.exe claude.cmd) do if not defined CLAUDE_EXE set "CLAUDE_EXE=%%~$PATH:C"
rem A claude.exe under WindowsApps opens the desktop app itself, not Claude Code.
if not defined CLAUDE_EXE goto usual
if not "%CLAUDE_EXE:WindowsApps=%"=="%CLAUDE_EXE%" set "CLAUDE_EXE="
:usual
if defined CLAUDE_EXE exit /b
if exist "%USERPROFILE%\.local\bin\claude.exe" set "CLAUDE_EXE=%USERPROFILE%\.local\bin\claude.exe"
if defined CLAUDE_EXE exit /b
rem The desktop app keeps one folder per version. Oldest first, so the newest is the one left standing.
set "APP=%LOCALAPPDATA%\Claude-Data"
for /f "delims=" %%A in ('dir /b /ad "%APP%\claude_*" 2^>nul') do (
  for /f "delims=" %%V in ('dir /b /ad /od "%APP%\%%A\claude-code" 2^>nul') do (
    for /f "delims=" %%H in ('dir /b /ad /od "%APP%\%%A\claude-code\%%V" 2^>nul') do (
      if exist "%APP%\%%A\claude-code\%%V\%%H\claude.exe" set "CLAUDE_EXE=%APP%\%%A\claude-code\%%V\%%H\claude.exe"
    )
  )
)
