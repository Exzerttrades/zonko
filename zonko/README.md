# Zonko

*"looks good to me"*

You approve something in Claude Code. After you've approved that same thing once, twice or three times (you choose), Zonko saves the rule and Claude stops asking about it in that project. Money, passwords and keys, publishing and deleting keep asking.

Not made or endorsed by Anthropic.

## Install

Type this in a Claude Code session, in the terminal:

```text
/plugin install zonko --marketplace https://raw.githubusercontent.com/Exzerttrades/zonko/main/marketplace.json
```

Or run the same thing from your shell:

```bash
claude plugin install zonko --marketplace https://raw.githubusercontent.com/Exzerttrades/zonko/main/marketplace.json
```

**Windows, with only the Claude desktop app:** download [zonko-windows.zip](https://github.com/Exzerttrades/zonko/raw/main/dist/zonko-windows.zip), right-click it, choose **Extract All**, then double-click **Install**. Windows may warn that it doesn't recognise the file, because it isn't signed.

Then:

1. Start a new session in the terminal, VS Code or the desktop app's Code tab.
2. Set the mode to **Manual** or **Accept edits**. In Auto, Claude rarely asks, so there is nothing to learn.
3. Type `/zonko`, pick a number and press **Start**. If no panel opens, type `/zonko twice`.

It needs Claude Code 2.1.292 or later (`claude --version`) and runs on your computer only, not in cloud sessions. It has been used on Windows 11 with the desktop app. It hasn't been tried on a Mac or Linux yet, so please open an issue if something breaks there.

## Typing instead of clicking

| Type | What happens |
| :- | :- |
| `/zonko once`, `twice` or `three` | Turns it on, with that many approvals before it learns |
| `/zonko daily` or `new` | Starting settings for someone who uses Claude Code most days, or is new to it |
| `/zonko start` | Accepts the head start offered in this project |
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

If you tick it in setup, each project gets one offer: stop asking about this project's own tests, builds and checks, and about reading twelve well-known docs sites. Nothing is allowed until you say yes in that project. If a `package.json` script changes after you allowed it, Claude asks again.

How well you know Claude Code only fills in the starting choices. It never unlocks the four groups below.

## Standing answers

Claude also stops to ask multiple-choice questions. In setup you can tick preferences such as "For small choices, take your own recommendation", or add your own. Claude gets them with your first message in each session, and again if you change them.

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

A mod runs with your permissions, so look before you install. It's four short files in `hooks/`, plus the character, with no dependencies and no network requests. Found a command it should have asked about? Please open an issue.
