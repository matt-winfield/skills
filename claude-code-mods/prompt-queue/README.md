# Prompt Queue

A Claude Code mod that queues the messages you send while Claude is working, and sends them one at a time once each turn has finished: Cursor Agent's queued messages, for Claude Code. Claude Code's own behaviour, delivering a message after the next tool call, is still there as the **steer** mode.

```text
Queue · 2 · ↑ in an empty prompt or ctrl+x q to open · ctrl+x enter to steer once
● 1. then add tests for the parser
○ 2. idea: rename the config module
```

## Send modes

What Enter does while Claude is working:

| Mode        | What happens                                                                                         |
| ----------- | ---------------------------------------------------------------------------------------------------- |
| `queue`     | The message waits in the queue and is sent when the whole turn finishes, not after a tool call.      |
| `steer`     | Claude Code's own behaviour: the message reaches Claude after the next tool call.                    |
| `interrupt` | The turn stops and the message is sent straight away.                                                |

`ctrl+x enter` does the other of queue and steer for one message: it steers in queue mode, and queues in steer or interrupt mode. The current mode is shown among the footer's mode labels. Change it with `/queue-mode <mode>` (no argument cycles through them), `m` in the queue editor, or the `defaultMode` option in `/config`.

The queue sends its first enabled item after a turn ends with an answer. After Esc or an error it pauses instead; press `r` in the editor to resume.

## The queue

The list above the prompt shows what is queued, and only appears when something is. `●` items are sent in order; `○` items are disabled and skipped, for keeping a todo list of ideas you don't want started yet. `/todo <prompt>` adds a disabled item.

Open the queue editor with **↑ in an empty prompt**, **`ctrl+x q`** from anywhere (see below), or `/queue`. Any draft in the prompt is set aside while it is open and put back when it closes.

| Key     | In the queue editor                                                       |
| ------- | ------------------------------------------------------------------------- |
| `↑` `↓` `j` `k` | Select an item                                                    |
| `enter` | Edit the item in the prompt box. Enter there saves it back to its place.  |
| `t`     | Turn the item on or off                                                   |
| `x`     | Delete the item                                                           |
| `ctrl+p` `ctrl+n` | Move the item up or down (`p` `n` until the keybindings below are added) |
| `b`     | Add the keybindings below (shown only while they are missing)             |
| `m`     | Cycle the send mode                                                       |
| `s`     | Send the next item now (`r` resumes a paused queue)                       |
| `esc`   | Close the editor                                                          |

While an item is being edited in the prompt box, Enter saves it back to the queue without sending it, and clearing the prompt cancels the edit.

### Keybindings: `ctrl+x q`, `ctrl+n`, `ctrl+p`

Everything works straight after installing, except two extras that need entries in `~/.claude/keybindings.json`: `ctrl+x q` to open the queue from anywhere (even with text in the prompt), and `ctrl+n`/`ctrl+p` to move an item. Until they are there, the editor moves items with `n`/`p` and offers **`b: add keybindings`**, which merges them into the file and leaves your other bindings alone (a key you have bound to something else is skipped and reported). Claude Code watches the file; restart if they don't work straight away.

Why the file: Claude Code reads keybindings only from that file, and a mod has no keybinding of its own. So the mod's buttons answer bindings for actions that have no default key and whose only built-in handlers run inside their own dialogs: `diff:back` opens the queue, `permission:toggleDebug` and `confirm:previousField` move an item. (An action with default keys won't do: the button answers those too.) To add them by hand:

```json
{
  "$schema": "https://www.schemastore.org/claude-code-keybindings.json",
  "bindings": [
    { "context": "Chat", "bindings": { "ctrl+x q": "diff:back" } },
    { "context": "Pane", "bindings": { "ctrl+n": "permission:toggleDebug", "ctrl+p": "confirm:previousField" } }
  ]
}
```

Why `ctrl+n`/`ctrl+p` and not `shift+j`/`shift+k`: tried in a real session, a pane hands a shifted letter to the prompt as typing, so `shift+j` can never move an item. `ctrl+n`, `ctrl+p`, `ctrl+k`, `ctrl+down`, `alt+j` and `ctrl+x` chords all reach the mod; `ctrl+j` (a newline to the terminal) and `shift+down` don't. Pressing `b` also removes the `shift+j`/`shift+k` (and `j`/`k`) bindings that versions 0.1.2 to 0.2.2 added.

## Saved with the session

Each session's queue, todo items, send mode and paused state are saved to `~/.claude/prompt-queue/sessions/<session id>.json` (under `$CLAUDE_CONFIG_DIR` if set) on every change, so:

- **`claude --resume`, `/resume`**: the session's queue comes back with it.
- **Sessions running at once**: each has its own file, so one never sees or overwrites another's queue.
- **`/clear` and forks**: the queue carries over into the new session; the old session keeps its own copy.

A session's file stays after its queue empties (it then holds an empty queue); delete the folder to clear them out.

## Settings

In `/config`:

| Option             | Default | What it does                                                |
| ------------------ | ------- | ----------------------------------------------------------- |
| `defaultMode`      | `queue` | What Enter does while Claude works: queue, steer, interrupt |
| `showModeInFooter` | `true`  | Show the send mode among the footer's mode labels           |

## Limitations

- Claude Code has no silent way for a mod to stop a submitted prompt, so queueing a message shows `Prompt dropped by a hook: Queued (#n)`. The text Claude Code puts back in the box is cleared.
- Messages with pasted images skip the queue. Claude Code doesn't expand `@file` mentions in a prompt a mod sends, so a queued `@file` arrives as plain text.
- A press doesn't say which key made it, so Space can't be told apart from Enter in the editor: `t`, not Space, toggles an item.

## Install

From Claude Code:

```text
/plugin marketplace add matt-winfield/skills
/plugin install prompt-queue@matt-winfield-skills
```

Or from the shell:

```bash
claude plugin marketplace add matt-winfield/skills
claude plugin install prompt-queue@matt-winfield-skills
```

## How it works

The hooks module is [`hooks/register.tsx`](hooks/register.tsx).

- A `prompt.submit` hook sees each message typed during a turn (`e.turnId` set). In queue mode it stores the message and drops it; in steer mode it passes it on; in interrupt mode it stops the turn with `$.turn.abort` and passes the prompt on, which Claude Code then sends as the next turn.
- A `turn.complete` hook on the main loop sends the first enabled item with `$.prompt.submit({ asUser: true })`, which runs once the session is idle.
- The list is a `ui.render` hook on `AbovePrompt`. The editor is a focused `Pane` with one `Button` per item, so the arrow keys walk the items; a `ui.focus` hook keeps the ring off the shortcut row.
- Up in an empty prompt is caught by `prompt.edit`, with a `prompt.change` fallback for a history recall. `ctrl+x q` presses a band `Button` whose `action` is `diff:back`.
- The queue is saved by a `state.set` hook to a file named by `$.session.id()`. `session.start` loads it in a new process; a `classic.SessionStart` hook follows `/resume`, `/clear` and forks inside one (Claude Code empties a plugin's session state then, so `/clear` reads the queue back from the previous session's file).
- [`hooks/keybindings.ts`](hooks/keybindings.ts) checks keybindings.json for the bindings (read with `$.fs`, at `$CLAUDE_CONFIG_DIR` or `~/.claude`) and merges them in when you press `b`.
- The mode label is a `ui.render` hook on `SessionMode`.

## Development

```bash
claude plugin validate ./claude-code-mods/prompt-queue   # from the repository root
claude plugin test ./claude-code-mods/prompt-queue       # runs hooks/*.test.tsx against the engine
claude --plugin-dir ./claude-code-mods/prompt-queue      # try it in a session; edits hot-reload
```

MIT © Matthew Winfield. See [LICENSE](LICENSE).
