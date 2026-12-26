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
| `/zonko undo job` | Puts back the files Claude edited in the last job. Type it again to bring the edits back |
| `/zonko once`, `twice` or `three` | Turns on learning, with that many approvals before it learns |
| `/zonko start` | Lists the routine work it found in this project. `/zonko start yes` stops Claude asking about it |
| `/zonko list` | Shows what it learned |
| `/zonko check on` or `off` | Switches "Check the work". `/zonko check` alone says what it does and what it costs |
| `/zonko show` | Zonko plays through his movements |
| `/zonko trick` | Zonko does a trick |
| `/zonko stay` or `/zonko roam` | Keeps him by the message box, or lets him roam the chat again |
| `/zonko undo 1` or `undo all` | Takes back one thing, or everything |
| `/zonko off` | Stops all of it: checking, asking and learning. What it already learned stays until you undo it, and Auto mode stays on until you pick Manual |

## What runs without asking, and what still asks

| | Standard, in Auto mode | Cautious, in Manual |
| :- | :- | :- |
| Commands and file edits that fit what you asked for | Run. This can include deleting, publishing and reading passwords, when they're part of the job | Ask, until you've allowed the same thing often enough |
| Something you didn't ask for | Runs, and Zonko tells you after. A sent message or a deleted file may be gone for good. Files Claude edited can be put back with one press | Asks |
| Money: payments, orders, crypto, domains, renting servers | Asks | Asks |
| Deleting, publishing, passwords and keys | Run. Turn any of these on in `/zonko` to be asked | Ask whenever he spots them |
| An edit to a file you said not to touch | Asks | Asks |
| What Auto mode blocks by itself | Stays blocked | Not applicable |

To tell what you asked for, Zonko sends Claude Haiku your last six messages, a short piece of what Claude said before a brief one like "yes", the request, the start of the last twelve things that ran, and the text of any script it runs, with keys and passwords he recognizes blanked out. This goes through your own Claude account and counts toward your plan. Zonko saves none of it. In cautious mode none of this happens.

He looks at the same requests that Auto mode checks. Reading files, editing files in your project and anything you've already allowed run without either of them looking, apart from the money rule, files you said not to touch, and any switch you turn on.

He knows money by how commands and scripts are normally written, so he can miss an unusual one, most often a paid cloud service. He can't see Claude press a Buy button in a browser. Keep a spending limit where a service offers one.

Updating from 0.12? He goes on asking first about things you didn't ask for, until you press **Only stop for money**.

He can miss things, and so can Auto mode. If he can't check a request he says so, and Auto mode decides alone. Switch at any time with `/zonko cautious` or `/zonko auto`.

## What it does

- Counts only requests you were shown, said yes to, and that worked. Choosing Claude's own "always allow" option skips the counting, because Claude saves that rule itself.
- Saves an exact rule: that one command, that one file, or reading that one website. A different command still asks.
- When he stops something, he says why, in the chat and beside the question, until you answer.
- Tells you each time it learns something, with an Undo button.
- In the desktop app Zonko roams the chat. He rests where nothing is written, passes behind the words, and does tricks, always one when your tests pass or a long job finishes. Pick him up and throw him: he hangs from your cursor by one arm, then swings, skips, slides, rolls, bounces off the side, whips round your cursor or comes straight back, depending on the throw. While Claude runs a command he dives into the line that says so: it turns to smooth black goo and he slides through it until the command is done, then springs out. At a pop-up he comes up beside it and says why he stopped it. Reading and listing don't count, and when commands come fast he skips to the newest. Claude never waits for him. In VS Code he sits above the message box. In both he reacts as he counts, learns or asks. Untick him in `/zonko` if you'd rather not see him. In a terminal he's a still picture inside `/zonko`, where the terminal can show pictures.
- Keeps rules in the project's `.claude/settings.local.json`, so Claude Code itself enforces them and shows them in `/permissions`. Take one out there and Zonko forgets it too.
- Sends nothing to anyone but Claude.

## The receipt

When a job changed files, one line says which files, how many commands ran and how the tests went. It comes with up to two buttons: undo Claude's file edits, and run or fix the tests when they need it. No model is involved.

Undo puts every file Claude edited in that job back to how it was before, and removes the ones Claude made. Another press brings Claude's version back. A file that changed again after Claude was done is left alone, and Claude is told about the undo with your next message. It covers up to 200 edits and 2 MB together, kept on your computer only. Bigger files, password and key files, and anything a command or script changed aren't covered. Claude Code's own `/rewind` goes back further.

## "Don't touch the config"

Say it, and Zonko holds Claude to it. In Auto mode edits inside your project run without a second look. If one goes to a file you ruled out in this chat, he stops it and asks you. "Leave the login page alone", "don't edit `src/legacy` or the tests" and "only edit style.css" work too. Allow it once and that file is free again, or say "now update the config".

He goes by your words and the file's name, with no model, so an unusual way of saying it can be missed. It covers Claude's own file tools. What a command does to a file is left to Auto mode.

## Check the work

One switch in `/zonko`, off until you turn it on. It uses a little of your plan.

- **Claude is stuck.** When the same error comes back a third time, Zonko adds a note beside it: write down what's known and what's ruled out, then try another way. At the sixth he tells Claude to stop and come to you. Different errors are progress, so he leaves those alone.
- **"Done" that isn't.** Zonko keeps a list of the tests, builds and checks that really ran. If Claude ends with "all tests pass" and the last run failed, or none ran since the code changed, he sends it back once to run them or say they weren't run.
- **Something left out.** When Claude finishes a job with more than one part, Claude Haiku compares what you asked for with what Claude did. If something seems to be missing, Zonko names it and offers one button that asks Claude to finish. Nothing goes to the chat until you press it. Haiku gets your last six messages, a short piece of what Claude said before a brief one, what Claude ran and wrote since the last of them (cut short, never the contents of a password file, and with keys and passwords he recognizes blanked out), and Claude's closing message. This goes through your own Claude account and counts toward your plan, and Zonko saves none of it.

He can miss things, and he can be wrong.

## The head start

In cautious mode Zonko looks for a project's routine work: its own tests, builds and checks, shell scripts in its `scripts` folder, and twelve well-known docs sites. Each project offers it once. You see the list, untick what you don't want, and approve the rest in one go. `/zonko start` looks again.

## Scripts

Zonko reads what a command starts: the `package.json` script, the shell script, and whatever those start in turn. For money he looks further: through other folders, Makefiles, commands that programs start, and the project files a program loads. If any of it touches money, passwords and keys, publishing or deleting, or he can't tell, Claude keeps asking. If a `package.json` script, a shell script or anything in the `scripts` folder changes after you allowed it, Claude asks again, and the new version has to be learned like the first.

Your project's other code changes all the time, so a learned `node report.js` keeps running after an edit, unless the file starts to delete, pay, publish or run other programs. Apart from money, he doesn't look at other files that program loads.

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

**0.17.0** cleans up. New: a receipt after each job, with one press to undo Claude's file edits, and a guard for files you said not to touch. Three extras are one switch now, "Check the work". Gone: cutting noise from command output, notifications, standing answers and the question about how well you know Claude Code. If you had some of these on, he says what changed, and nothing new turns on until you press.

**0.15.1** makes him about twice as quick to draw inside a command's line, so he stays smooth in a wide window.

**0.16.1** blanks out more kinds of keys and passwords before Haiku sees anything, including ones inside files Claude writes and in your own messages. The short line about something you didn't ask for no longer leaves out a second thing it did.

**0.16.0** adds a seventh extra: when Claude finishes a bigger job, Zonko looks for parts of your request that were left out. It's off until you tick it. Zonko himself is drawn with about a third fewer pieces inside a command's line, so he moves more smoothly, and he's easier to spot while he jumps. In a chat you open again he reads back up to five of your earlier messages from it, so "do it all again" makes sense to him. What ran without being asked for is one short line now. Keys and passwords written into a command or script are blanked out before Haiku sees any of it. He goes by their shape, so an unusual one can slip through.

**0.15.3** fixes the extra that cuts noise from command output. It could shorten a file that a command had read into a variable first, and now leaves that alone.

**0.15.2** also cuts noise when Claude adds a word of its own to a command, such as an exit code. The three extras that watch Claude no longer claim to save usage: in 12 test runs on small jobs they had nothing to do. The README has an install for people with only the desktop app.

**0.15.0** is the big one. In the standard way only money pops up now. If Claude does something you didn't ask for, it runs and Zonko tells you after. He roams the chat in the desktop app, and dives into the line of a command while it runs. Six extras are new, all off until you tick them. Three of them watch how Claude works: less noise from commands, a nudge when Claude is stuck, and a check when it says "done". He also recognises far more ways to spend money. If you're updating, your settings stay as they were.

**0.12.2** recognises more ways to delete files in PowerShell, and a learned `npm install` asks again when the project's package registry changes.

**0.12.1** fixes safety gaps. If you use cautious mode, update. A learned `npm install` now asks again when the project's install scripts or packages change. Scripts are read from the folder they really run in. Switching to cautious in one chat now holds in chats that were already open. More kinds of password files are recognised. `/zonko undo all` leaves rules you made yourself alone.

## Read the code

A mod runs with your permissions, so look before you install. It's eighteen files in `hooks/`, plus the character, with no dependencies. The only things it sends are the check in `check.js` and, if you turn on "Check the work", the look back in `whole.js`, both to Claude Haiku through your own Claude account. Found a command it should have asked about? Please open an issue.
