# Zonko

*"looks good to me"*

See him move at [zonko.company](https://zonko.company/).

Fewer pop-ups in Claude Code, and the ones that matter still reach you. Claude Code's Auto mode runs the routine work. Zonko checks what it runs against what you asked for, stops it for money, and tells you when it did something you never asked for.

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

**With only the Claude desktop app:** open a new chat in the Code tab and send this. Claude may stop and ask before it installs, and you decide. Tried on Windows 11.

```text
Install the Zonko plugin for me by running this one command:

claude plugin install zonko --marketplace https://zonko.company/marketplace.json

If "claude" isn't found, run it with the Claude Code program you're already running in. The CLAUDE_PID environment variable holds its process id, so you can look up its path. Don't change anything else. When it's done, tell me to open a new chat.
```

**Windows, by double-click (not tried from start to finish yet):** download [zonko-windows.zip](https://github.com/Exzerttrades/zonko/raw/main/dist/zonko-windows.zip), right-click it, choose **Extract All**, then double-click **Install**. Windows may warn that it doesn't recognise the file, because it isn't signed.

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
| `/zonko restore` | Lists copies of files from just before Claude changed them. `/zonko restore last` puts the newest one back |
| `/zonko once`, `twice` or `three` | Turns on learning, with that many approvals before it learns |
| `/zonko daily` or `new` | Starting settings for someone who uses Claude Code most days, or is new to it |
| `/zonko start` | Lists the routine work it found in this project. `/zonko start yes` stops Claude asking about it |
| `/zonko answer Use TypeScript for new files` | Saves a standing answer of your own. `answer` alone shows them, `answer clear` removes them all |
| `/zonko list` | Shows what it learned |
| `/zonko extras` | Shows the seven extras and switches them, like `/zonko extras next` or `extras on` |
| `/zonko show` | Zonko plays through his movements |
| `/zonko trick` | Zonko does a trick |
| `/zonko stay` or `/zonko roam` | Keeps him by the message box, or lets him roam the chat again |
| `/zonko undo 1` or `undo all` | Takes back one thing, or everything |
| `/zonko off` | Stops all of it: checking, asking and learning. What it already learned stays until you undo it, and Auto mode stays on until you pick Manual |

## What runs without asking, and what still asks

| | Standard, in Auto mode | Cautious, in Manual |
| :- | :- | :- |
| Commands and file edits that fit what you asked for | Run. This can include deleting, publishing and reading passwords, when they're part of the job | Ask, until you've allowed the same thing often enough |
| Something you didn't ask for | Runs, and Zonko tells you after. A sent message or a deleted file may be gone for good. Files Claude edited can be put back with `/zonko restore` | Asks |
| Money: payments, orders, crypto, domains, renting servers | Asks | Asks |
| Deleting, publishing, passwords and keys | Run. Turn any of these on in `/zonko` to be asked | Ask whenever he spots them |
| What Auto mode blocks by itself | Stays blocked | Not applicable |

To tell what you asked for, Zonko sends Claude Haiku your last six messages, a short piece of what Claude said before a brief one like "yes", the request, the start of the last twelve things that ran, and the text of any script it runs, with keys and passwords he recognizes blanked out. This goes through your own Claude account and counts toward your plan. Zonko saves none of it. In cautious mode none of this happens.

He looks at the same requests that Auto mode checks. Reading files, editing files in your project and anything you've already allowed run without either of them looking, apart from the money rule and any switch you turn on.

He knows money by how commands and scripts are normally written, so he can miss an unusual one, most often a paid cloud service. He can't see Claude press a Buy button in a browser. Keep a spending limit where a service offers one.

Updating from 0.12? He goes on asking first about things you didn't ask for, until you press **Only stop for money**.

He can miss things, and so can Auto mode. If he can't check a request he says so, and Auto mode decides alone. Switch at any time with `/zonko cautious` or `/zonko auto`.

## What it does

- Counts only requests you were shown, said yes to, and that worked. Choosing Claude's own "always allow" option skips the counting, because Claude saves that rule itself.
- Saves an exact rule: that one command, that one file, or reading that one website. A different command still asks.
- When he stops something, he says why, in the chat and beside the question, until you answer.
- Tells you each time it learns something, with an Undo button.
- In the desktop app Zonko roams the chat. He rests where nothing is written, passes behind the words, and does tricks, always one when your tests pass or a long job finishes. Pick him up and throw him: he swings, skips, slides, bounces off the side or comes straight back, depending on the throw. While Claude runs a command he dives into the line that says so: it turns to smooth black goo and he slides through it until the command is done, then springs out. At a pop-up he comes up beside it and says why he stopped it. Reading and listing don't count, and when commands come fast he skips to the newest. Claude never waits for him. In VS Code he sits above the message box. In both he reacts as he counts, learns or asks. Untick him in `/zonko` if you'd rather not see him. In a terminal he's a still picture inside `/zonko`, where the terminal can show pictures.
- Keeps rules in the project's `.claude/settings.local.json`, so Claude Code itself enforces them and shows them in `/permissions`. Take one out there and Zonko forgets it too.
- Sends nothing to anyone but Claude. Claude gets your standing answers, if you set any.

## Extras

Seven switches in `/zonko`, all off until you tick them. Only the last one asks a model.

- **Sum up a long turn.** After a turn of three minutes or more, one line says what ran, what changed and how the tests went.
- **Offer the next step.** One press to say "keep going" when that's all Claude asks, to run the tests when code changed since they last passed, to fix them when they fail, or to make Claude try another way when the same command has failed three times.
- **Ping me when Claude waits.** A notification when a question has waited a minute, or a long turn has finished.
- **Cut noise from command output.** Claude pays for everything a command prints, again at each later step. Zonko takes out progress bars, colour codes, the same line over and over, and long lists of passed tests, downloads and installs. Lines about errors and warnings stay word for word, output of a command that failed isn't touched, and neither is a file or a diff Claude reads. The full output goes to a file in Claude's temporary folder on your computer, and Claude is told where. Claude often keeps output short by itself, and then there's nothing for him to cut.
- **Step in when Claude is stuck.** When the same error comes back a third time, Zonko adds a note beside it: write down what's known and what's ruled out, then try another way. At the sixth he tells Claude to stop and come to you. Different errors are progress, so he leaves those alone.
- **Check "done".** Zonko keeps a list of the tests, builds and checks that really ran. If Claude ends with "all tests pass" and the last run failed, or none ran since the code changed, he sends it back once to run them or say they weren't run. That takes a little more of your plan. It only covers what he can look up: a job done halfway or the wrong way still needs your eye.
- **Look for what was left out.** When Claude finishes a job with more than one part, Claude Haiku compares what you asked for with what Claude did. If something seems to be missing, Zonko names it and offers one button that asks Claude to finish. Nothing goes to the chat until you press it. Haiku gets your last six messages, a short piece of what Claude said before a brief one, what Claude ran and wrote since the last of them (cut short, never the contents of a password file, and with keys and passwords he recognizes blanked out), and Claude's closing message. This goes through your own Claude account and counts toward your plan, and Zonko saves none of it. It can miss things, and it can be wrong.

## Putting a file back

Zonko keeps a copy of a file from just before Claude's own file tools change it: up to 40 copies and 2 MB together, on your computer only. Bigger files, password and key files, and files changed by a command or a script aren't covered.

## The head start

`/zonko` can look for a project's routine work: its own tests, builds and checks, shell scripts in its `scripts` folder, and, if you tick it, twelve well-known docs sites. You see the list, untick what you don't want, and approve the rest in one go. If you tick the head start in setup, each project offers this once by itself.

## Scripts

Zonko reads what a command starts: the `package.json` script, the shell script, and whatever those start in turn. For money he looks further: through other folders, Makefiles, commands that programs start, and the project files a program loads. If any of it touches money, passwords and keys, publishing or deleting, or he can't tell, Claude keeps asking. If a `package.json` script, a shell script or anything in the `scripts` folder changes after you allowed it, Claude asks again, and the new version has to be learned like the first.

Your project's other code changes all the time, so a learned `node report.js` keeps running after an edit, unless the file starts to delete, pay, publish or run other programs. Apart from money, he doesn't look at other files that program loads.

How well you know Claude Code only fills in the starting choices. It never unlocks the four groups below.

## Standing answers

Claude also stops to ask multiple-choice questions. In setup you can tick preferences such as "For small choices, take your own recommendation", or add your own. Claude gets them with your first message in each session, and again if you change them.

One of them asks Claude to reuse the same command for repeated checks, and to save a longer check as a script. Zonko can only learn a command that stays the same, so this is the one that cuts repeated requests the most. It's off unless you tick it, and Claude may add a small file to your project's `scripts` folder.

They are preferences, not permissions. The plugin answers nothing for you, and Claude can still ask. The text also tells Claude to keep asking about money, passwords and keys, publishing, deleting and anything that can't be undone.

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
2. If you use Auto mode, pick **Manual** under the message box to be asked again.
3. Run `claude plugin uninstall zonko@zonko`, or double-click **Uninstall** from the Windows zip.

## Update it

Run `claude plugin marketplace update zonko`, then `claude plugin update zonko@zonko`, and start a new session. On Windows you can also download the zip again and double-click **Install**.

**0.15.1** makes him about twice as quick to draw inside a command's line, so he stays smooth in a wide window.

**0.16.1** blanks out more kinds of keys and passwords before Haiku sees anything, including ones inside files Claude writes and in your own messages. The short line about something you didn't ask for no longer leaves out a second thing it did.

**0.16.0** adds a seventh extra: when Claude finishes a bigger job, Zonko looks for parts of your request that were left out. It's off until you tick it. Zonko himself is drawn with about a third fewer pieces inside a command's line, so he moves more smoothly, and he's easier to spot while he jumps. In a chat you open again he reads back up to five of your earlier messages from it, so "do it all again" makes sense to him. What ran without being asked for is one short line now. Keys and passwords written into a command or script are blanked out before Haiku sees any of it. He goes by their shape, so an unusual one can slip through.

**0.15.3** fixes the extra that cuts noise from command output. It could shorten a file that a command had read into a variable first, and now leaves that alone.

**0.15.2** also cuts noise when Claude adds a word of its own to a command, such as an exit code. The three extras that watch Claude no longer claim to save usage: in 12 test runs on small jobs they had nothing to do. The README has an install for people with only the desktop app.

**0.15.0** is the big one. In the standard way only money pops up now. If Claude does something you didn't ask for, it runs and Zonko tells you after. He roams the chat in the desktop app, and dives into the line of a command while it runs. Six extras are new, all off until you tick them. Three of them watch how Claude works: less noise from commands, a nudge when Claude is stuck, and a check when it says "done". He also recognises far more ways to spend money. If you're updating, your settings stay as they were.

**0.12.2** recognises more ways to delete files in PowerShell, and a learned `npm install` asks again when the project's package registry changes.

**0.12.1** fixes safety gaps. If you use cautious mode, update. A learned `npm install` now asks again when the project's install scripts or packages change. Scripts are read from the folder they really run in. Switching to cautious in one chat now holds in chats that were already open. More kinds of password files are recognised. `/zonko undo all` leaves rules you made yourself alone.

## Read the code

A mod runs with your permissions, so look before you install. It's eighteen files in `hooks/`, plus the character, with no dependencies. The only things it sends are the check in `check.js` and, if you turn it on, the look back in `whole.js`, both to Claude Haiku through your own Claude account. Found a command it should have asked about? Please open an issue.
