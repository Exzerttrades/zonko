# Zonko

*"looks good to me"*

[zonko.company](https://zonko.company/) has a button that opens Claude with the install ready to send.

Fewer pop-ups in Claude Code, and the ones that matter still reach you. Claude Code's Auto mode runs the routine work. Zonko checks what it runs against what you asked for, and stops it when he sees it spending money or doing something you never asked for.

Rather be asked first? In cautious mode you approve something once, twice or three times (you choose), and then Claude stops asking about that same thing in that project.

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
2. Zonko says what changes and waits. Press **Turn on** for the standard way, or **Cautious** to be asked first. Nothing changes until you press. If you don't see him, type `/zonko auto`.
3. For the standard way, click **Manual** under the message box and pick **Auto**. A plugin can't do that for you.

It needs Claude Code 2.1.292 or later (`claude --version`) and runs on your computer only, not in cloud sessions. It has been used on Windows 11 with the desktop app. It hasn't been tried on a Mac or Linux yet, so please open an issue if something breaks there.

## Typing instead of clicking

| Type | What happens |
| :- | :- |
| `/zonko auto` | Says what the standard way does. `/zonko auto yes` turns it on |
| `/zonko cautious` | Asks first. Money, passwords, publishing and deleting ask every time he spots them |
| `/zonko once`, `twice` or `three` | Turns on learning, with that many approvals before it learns |
| `/zonko daily` or `new` | Starting settings for someone who uses Claude Code most days, or is new to it |
| `/zonko start` | Lists the routine work it found in this project. `/zonko start yes` stops Claude asking about it |
| `/zonko answer Use TypeScript for new files` | Saves a standing answer of your own. `answer` alone shows them, `answer clear` removes them all |
| `/zonko list` | Shows what it learned |
| `/zonko show` | Zonko plays through his movements |
| `/zonko trick` | Zonko does a trick |
| `/zonko stay` or `/zonko roam` | Keeps him by the message box, or lets him roam the chat again |
| `/zonko restore` | Lists the files Claude changed. `/zonko restore last` puts the newest one back, `/zonko restore 12` a certain one |
| `/zonko undo 1` or `undo all` | Takes back one thing, or everything |
| `/zonko off` | Stops learning. What it already learned stays until you undo it |

## What runs without asking, and what still asks

| | Standard, in Auto mode | Cautious, in Manual |
| :- | :- | :- |
| Commands and file edits that fit what you asked for | Run. This can include deleting, publishing and reading passwords, when they're part of the job | Ask, until you've allowed the same thing often enough |
| Something you didn't ask for | Asks, and says why | Asks |
| Money | Asks whenever he spots it, even if you told Claude to buy. This can't be switched off, but he can miss an unusual command or service | The same |
| Deleting, publishing, passwords and keys | Ask only if you turn those on in `/zonko` | Ask whenever he spots them |
| What Auto mode blocks by itself | Stays blocked | Not applicable |

To tell what you asked for, Zonko sends Claude Haiku your last six messages, a short piece of what Claude said before a brief one like "yes", the request, and the text of any script it runs. This goes through your own Claude account and counts toward your plan. Zonko saves none of what it sends. In cautious mode none of this happens.

He can miss things, and so can Auto mode. If he can't check a request he says so, and Auto mode decides alone. Switch at any time with `/zonko cautious` or `/zonko auto`.

## What it does

- Counts only requests you were shown, said yes to, and that worked. Choosing Claude's own "always allow" option skips the counting, because Claude saves that rule itself.
- Saves an exact rule: that one command, that one file, or reading that one website. A different command still asks.
- Tells you each time it learns something, with an Undo button.
- In the desktop app Zonko roams the chat. He rests where nothing is written, passes behind the words, and does a trick when your tests pass or a long job finishes. You can pick him up and throw him. In VS Code he sits above the message box. In both he reacts as he counts, learns or asks. Untick him in `/zonko` if you'd rather not see him. In a terminal he's a still picture inside `/zonko`, where the terminal can show pictures.
- Keeps rules in the project's `.claude/settings.local.json`, so Claude Code itself enforces them and shows them in `/permissions`. Take one out there and Zonko forgets it too.
- Sends nothing to anyone but Claude. Claude gets your standing answers, if you set any.

## Putting a file back

Before Claude's file tools change a file, Zonko keeps a copy, so `/zonko restore last` can put it back. If the file changed again since, he says so first. Putting back can be undone too.

- **Covered:** files Claude edits, creates or overwrites with its file tools, up to 500 KB each. He keeps the newest 40 changes, or about 1.5 MB, across your projects.
- **Not covered:** files changed or deleted by a command or script, password and key files, bigger files, and anything done while Zonko is off.
- **Can't be undone this way:** anything that left your computer, such as a message, a payment or a published site.

The copies stay on your computer, in Zonko's saved data in your Claude folder. They have no say in what Claude asks you about.

## The head start

`/zonko` can look for a project's routine work: its own tests, builds and checks, shell scripts in its `scripts` folder, and, if you tick it, twelve well-known docs sites. You see the list, untick what you don't want, and approve the rest in one go. If you tick the head start in setup, each project offers this once by itself.

## Scripts

Zonko reads what a command starts: the `package.json` script, the shell script, and whatever those start in turn. If any of it touches money, passwords and keys, publishing or deleting, or he can't tell, Claude keeps asking. If a `package.json` script, a shell script or anything in the `scripts` folder changes after you allowed it, Claude asks again, and the new version has to be learned like the first. A learned `npm install` is held to the project's install scripts and its list of packages in the same way.

Your project's other code changes all the time, so a learned `node report.js` keeps running after an edit, unless the file starts to delete, pay, publish or run other programs. He doesn't look at other files that program loads.

How well you know Claude Code only fills in the starting choices. It never unlocks the four groups below.

## Standing answers

Claude also stops to ask multiple-choice questions. In setup you can tick preferences such as "For small choices, take your own recommendation", or add your own. Claude gets them with your first message in each session, and again if you change them.

One of them asks Claude to reuse the same command for repeated checks, and to save a longer check as a script. Zonko can only learn a command that stays the same, so this is the one that cuts repeated requests the most. It's off unless you tick it, and Claude may add a small file to your project's `scripts` folder.

They are preferences, not permissions. The plugin never answers a question for you, and Claude can still ask. The text also tells Claude to keep asking about money, passwords and keys, publishing, deleting and anything that can't be undone.

## What it never learns

- Money, passwords and keys, publishing, and deleting. They're never learned. In cautious mode they ask every time he spots them, in Auto mode too.
- An `npm run` command whose script does one of those. It reads the script to check, every time.
- Files that run as commands, such as `package.json` or a `.bat` file, and any file that a learned command runs.
- Any command outside a short list of everyday ones: running the project's own scripts, tests, builds, formatting, installing what the project already lists, and basic git. Installing something new, moving files or changing servers always asks.
- A program or script whose code deletes files, handles payments or starts other programs.
- Commands joined together, connected apps such as Gmail, and anything Claude does in your browser.

These groups are recognised by how commands are normally written, so an unusual one can be missed. A learned command also runs whatever your project's code says that day. Read what you approve.

## Remove it

1. Type `/zonko undo all`. Otherwise the rules it learned stay in your projects.
2. Run `claude plugin uninstall zonko@zonko`, or double-click **Uninstall** from the Windows zip.

## Update it

Run `claude plugin marketplace update zonko`, then `claude plugin update zonko@zonko`, and start a new session. On Windows you can also download the zip again and double-click **Install**.

**0.12.2** recognises more ways to delete files in PowerShell, and a learned `npm install` asks again when the project's package registry changes.

**0.12.1** fixes safety gaps. If you use cautious mode, update. A learned `npm install` now asks again when the project's install scripts or packages change. Scripts are read from the folder they really run in. Switching to cautious in one chat now holds in chats that were already open. More kinds of password files are recognised. `/zonko undo all` leaves rules you made yourself alone.

## Read the code

A mod runs with your permissions, so look before you install. It's a few short files in `hooks/`, plus the character, with no dependencies. The only thing it sends is the check in `check.js`, to Claude Haiku through your own Claude account. Found a command it should have asked about? Please open an issue.
