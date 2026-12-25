# Zonko

*"looks good to me"*

[zonko.company](https://zonko.company/) has a button that opens Claude with the install ready to send.

You approve something in Claude Code. After you've approved that same thing once, twice or three times (you choose), Zonko saves the rule and Claude stops asking about it in that project. Money, passwords and keys, publishing and deleting keep asking.

Not made or endorsed by Anthropic.

## Install

Type this in a Claude Code session, in the terminal:

```text
/plugin install zonko --marketplace https://zonko.company/marketplace.json
```

Or run the same thing from your shell:

```bash
claude plugin install zonko --marketplace https://zonko.company/marketplace.json
```

**Windows, with only the Claude desktop app:** download [zonko-windows.zip](https://github.com/Exzerttrades/zonko/raw/main/dist/zonko-windows.zip), right-click it, choose **Extract All**, then double-click **Install**. Windows may warn that it doesn't recognise the file, because it isn't signed.

Claude Code may warn that a hook can approve or rewrite tool calls. It says that about plugins that check commands, because it can't tell what they do. Zonko never approves a request for you. He only makes Claude ask more often, and saves a rule after your own yeses or `/zonko start yes`.

Then:

1. Start a new session in the terminal, VS Code or the desktop app's Code tab.
2. Set the mode to **Manual** or **Accept edits**. In Auto, Claude rarely asks, so there is nothing to learn.
3. Zonko asks how many yeses he should wait for. Pick a number and he's on. **More choices**, or `/zonko` at any time, opens the full setup. If you don't see him, type `/zonko twice`.

It needs Claude Code 2.1.292 or later (`claude --version`) and runs on your computer only, not in cloud sessions. It has been used on Windows 11 with the desktop app. It hasn't been tried on a Mac or Linux yet, so please open an issue if something breaks there.

## Typing instead of clicking

| Type | What happens |
| :- | :- |
| `/zonko once`, `twice` or `three` | Turns it on, with that many approvals before it learns |
| `/zonko daily` or `new` | Starting settings for someone who uses Claude Code most days, or is new to it |
| `/zonko start` | Lists the routine work it found in this project. `/zonko start yes` stops Claude asking about it |
| `/zonko answer Use TypeScript for new files` | Saves a standing answer of your own. `answer` alone shows them, `answer clear` removes them all |
| `/zonko list` | Shows what it learned |
| `/zonko show` | Zonko plays through his movements |
| `/zonko undo 1` or `undo all` | Takes back one thing, or everything |
| `/zonko off` | Stops learning. What it already learned stays until you undo it |

## What it does

- Counts only requests you were shown, said yes to, and that worked. Choosing Claude's own "always allow" option skips the counting, because Claude saves that rule itself.
- Saves an exact rule: that one command, that one file, or reading that one website. A different command still asks.
- Tells you each time it learns something, with an Undo button.
- Zonko sits above the message box in the desktop app and VS Code, and reacts as he counts, learns or asks. Untick him in `/zonko` if you'd rather not see him. In a terminal he's a still picture inside `/zonko`, where the terminal can show pictures.
- Keeps rules in the project's `.claude/settings.local.json`, so Claude Code itself enforces them and shows them in `/permissions`. Take one out there and Zonko forgets it too.
- Sends nothing to anyone but Claude. Claude gets your standing answers, if you set any.

## The head start

`/zonko` can look for a project's routine work: its own tests, builds and checks, shell scripts in its `scripts` folder, and, if you tick it, twelve well-known docs sites. You see the list, untick what you don't want, and approve the rest in one go. If you tick the head start in setup, each project offers this once by itself.

## Scripts

Zonko reads what a command starts: the `package.json` script, the shell script, and whatever those start in turn. If any of it touches money, passwords and keys, publishing or deleting, or he can't tell, Claude keeps asking. If a `package.json` script, a shell script or anything in the `scripts` folder changes after you allowed it, Claude asks again, and the new version has to be learned like the first.

Your project's other code changes all the time, so a learned `node report.js` keeps running after an edit, unless the file starts to delete, pay, publish or run other programs. He doesn't look at other files that program loads.

How well you know Claude Code only fills in the starting choices. It never unlocks the four groups below.

## Standing answers

Claude also stops to ask multiple-choice questions. In setup you can tick preferences such as "For small choices, take your own recommendation", or add your own. Claude gets them with your first message in each session, and again if you change them.

One of them asks Claude to reuse the same command for repeated checks, and to save a longer check as a script. Zonko can only learn a command that stays the same, so this is the one that cuts repeated requests the most. It's off unless you tick it, and Claude may add a small file to your project's `scripts` folder.

They are preferences, not permissions. The plugin never answers a question for you, and Claude can still ask. The text also tells Claude to keep asking about money, passwords and keys, publishing, deleting and anything that can't be undone.

## What it never learns

- Money, passwords and keys, publishing, and deleting. These ask every time, in Auto mode too, unless you untick them in setup. Then Claude's usual settings decide.
- An `npm run` command whose script does one of those. It reads the script to check, every time.
- Files that run as commands, such as `package.json` or a `.bat` file, and any file that a learned command runs.
- Any command outside a short list of everyday ones: running the project's own scripts, tests, builds, formatting, installing what the project already lists, and basic git. Installing something new, moving files or changing servers always asks.
- A program or script whose code deletes files, handles payments or starts other programs.
- Commands joined together, connected apps such as Gmail, and anything Claude does in your browser.

These groups are recognised by how commands are normally written, so an unusual one can be missed. A learned command also runs whatever your project's code says that day. Read what you approve.

## Remove it

1. Type `/zonko undo all`. Otherwise the rules it learned stay in your projects.
2. Run `claude plugin uninstall zonko@zonko`, or double-click **Uninstall** from the Windows zip.

## Read the code

A mod runs with your permissions, so look before you install. It's five short files in `hooks/`, plus the character, with no dependencies and no network requests. Found a command it should have asked about? Please open an issue.
