@echo off
setlocal
title Zonko
echo Type /zonko undo all in Claude Code first. Otherwise the rules it learned stay in your projects.
echo Close this window to stop, or
pause
call "%~dp0find-claude.cmd"
if not defined CLAUDE_EXE (
  echo Claude Code wasn't found, so there is nothing to remove the plugin from.
  pause
  exit /b 1
)
call "%CLAUDE_EXE%" plugin uninstall zonko@zonko
echo.
pause
