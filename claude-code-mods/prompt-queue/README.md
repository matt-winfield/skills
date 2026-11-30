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
| `shift+k` `shift+j` | Move the item up or down (`p` `n` until the keybindings below are added) |
| `b`     | Add the keybindings below (shown only while they are missing)             |
| `m`     | Cycle the send mode                                                       |
| `s`     | Send the next item now (`r` resumes a paused queue)                       |
| `esc`   | Close the editor                                                          |

While an item is being edited in the prompt box, Enter saves it back to the queue without sending it, and clearing the prompt cancels the edit.

### Keybindings: `ctrl+x q`, `shift+j`, `shift+k`

Everything works straight after installing, except two extras that need entries in `~/.claude/keybindings.json`: `ctrl+x q` to open the queue from anywhere (even with text in the prompt), and `shift+j`/`shift+k` to move an item. Until they are there, the editor moves items with `n`/`p` and offers **`b: add keybindings`**, which merges them into the file and leaves your other bindings alone (a key you have bound to something else is skipped and reported). Claude Code watches the file; restart if they don't work straight away.

Why the file: Claude Code reads keybindings only from that file, and a mod has no keybinding of its own, while a hotkey can't tell `shift+j` from `j`. So the mod's buttons answer bindings for actions that have no default key and whose only built-in handlers run inside their own dialogs: `diff:back` opens the queue, `permission:toggleDebug` and `confirm:previousField` move an item. (An action with default keys won't do: the button answers those too.) Pressing `b` also replaces the `diff:nextFile`/`diff:previousFile` bindings that version 0.2.0 and earlier used, whose default `j`/`k` moved items. To add them by hand:

```json
{
  "$schema": "https://www.schemastore.org/claude-code-keybindings.json",
  "bindings": [
    { "context": "Chat", "bindings": { "ctrl+x q": "diff:back" } },
    {
      "context": "Pane",
      "bindings": {
        "j": "abovePrompt:next",
        "k": "abovePrompt:previous",
        "shift+j": "permission:toggleDebug",
        "shift+k": "confirm:previousField"
      }
    }
  ]
}
```

`j` and `k` are bound too, to the pane's own next and previous (what Tab and shift+Tab do): without the keybindings the editor gives `j` and `k` hotkeys, but a hotkey is lowercased and runs before keybindings, so it would catch `shift+j` first. Typing `j` or `k` in another mod's pane text field is unaffected.

## Settings

In `/config`:

| Option             | Default | What it does                                                |
| ------------------ | ------- | ----------------------------------------------------------- |
| `defaultMode`      | `queue` | What Enter does while Claude works: queue, steer, interrupt |
| `showModeInFooter` | `true`  | Show the send mode among the footer's mode labels           |

## Limitations

- Claude Code has no silent way for a mod to stop a submitted prompt, so queueing a message shows `Prompt dropped by a hook: Queued (#n)`. The text Claude Code puts back in the box is cleared.
- Messages with pasted images skip the queue. Claude Code doesn't expand `@file` mentions in a prompt a mod sends, so a queued `@file` arrives as plain text.
- The queue lasts for the session.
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

- A `prompt.submit` hook sees each message typed during a turn (`e.turnId` set). In queue mode it stores the message and drops it; in steer mode it passes it on; in interrupt mode it aborts the turn with `$.turn.abort`.
- A `turn.complete` hook on the main loop sends the first enabled item with `$.prompt.submit({ asUser: true })`, which runs once the session is idle.
- The list is a `ui.render` hook on `AbovePrompt`. The editor is a focused `Pane` with one `Button` per item, so the arrow keys walk the items; a `ui.focus` hook keeps the ring off the shortcut row.
- Up in an empty prompt is caught by `prompt.edit`, with a `prompt.change` fallback for a history recall. `ctrl+x q` presses a band `Button` whose `action` is `diff:back`.
- [`hooks/keybindings.ts`](hooks/keybindings.ts) checks keybindings.json for the bindings (read with `$.fs`, at `$CLAUDE_CONFIG_DIR` or `~/.claude`) and merges them in when you press `b`.
- The mode label is a `ui.render` hook on `SessionMode`.

## Development

```bash
claude plugin validate ./claude-code-mods/prompt-queue   # from the repository root
claude plugin test ./claude-code-mods/prompt-queue       # runs hooks/*.test.tsx against the engine
claude --plugin-dir ./claude-code-mods/prompt-queue      # try it in a session; edits hot-reload
```

MIT © Matthew Winfield. See [LICENSE](LICENSE).
