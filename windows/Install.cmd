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

call "%CLAUDE_EXE%" plugin install zonko --marketplace https://raw.githubusercontent.com/Exzerttrades/zonko/main/marketplace.json
if errorlevel 1 (
  echo.
  echo Claude Code didn't accept the plugin. The reason is in the lines above.
  echo If it mentions an unknown option, update Claude Code and open Install again.
  goto stop
)

echo.
echo Installed. Start a new Claude Code session, set the mode to Manual, and type /zonko

:stop
echo.
pause
