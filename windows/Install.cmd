@echo off
setlocal
title Zonko
if not exist "%~dp0find-claude.cmd" (
  echo The files are still inside the zip. Right-click the zip, choose Extract All, then open Install again.
  goto stop
)

call "%~dp0find-claude.cmd"
if not defined CLAUDE_EXE (
  echo Claude Code isn't installed on this computer yet. Get it from
  echo https://code.claude.com/docs/en/quickstart and open Install again.
  goto stop
)

rem Already added before? Then get the newest list first, or an older Zonko would stay as it is.
call "%CLAUDE_EXE%" plugin marketplace update zonko >nul 2>&1
if errorlevel 1 goto first
call "%CLAUDE_EXE%" plugin install zonko@zonko
if errorlevel 1 goto failed
call "%CLAUDE_EXE%" plugin update zonko@zonko
if errorlevel 1 goto failed
goto done

:first
call "%CLAUDE_EXE%" plugin install zonko --marketplace https://raw.githubusercontent.com/Exzerttrades/zonko/main/marketplace.json
if errorlevel 1 goto failed
call "%CLAUDE_EXE%" plugin update zonko@zonko
if errorlevel 1 goto failed

:done
echo.
echo Zonko is installed and up to date. Start a new Claude Code session and type /zonko
goto stop

:failed
echo.
echo Claude Code didn't accept the plugin. The reason is in the lines above.
echo If it mentions an unknown option, update Claude Code and open Install again.

:stop
echo.
pause
