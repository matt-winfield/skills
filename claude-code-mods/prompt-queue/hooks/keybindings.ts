// The keybindings the queue's buttons answer. Claude Code has no keybinding a
// plugin can own and reads only the person's keybindings.json, so each binds
// an action that has no default key and whose only built-in handler runs in
// its own dialog: at the prompt and in a pane, a mod's Button with that
// `action` gets the chord. An action with default keys would not do: the
// Button answers those too (diff:nextFile's `j` moved an item on every j).
export const OPEN_ACTION = 'diff:back'
export const MOVE_DOWN_ACTION = 'permission:toggleDebug'
export const MOVE_UP_ACTION = 'confirm:previousField'

// What 0.1.2 to 0.2.0 bound, replaced on merge: their default j and k keys
// reached the move buttons.
const LEGACY_ACTIONS: Readonly<Record<string, string>> = {
  'shift+j': 'diff:nextFile',
  'shift+k': 'diff:previousFile',
}

// j and k walk a pane's buttons as Tab and shift+Tab do, handled by Claude
// Code itself. They replace the editor's j and k hotkeys, which would catch
// shift+j and shift+k first: hotkeys are lowercased and run before bindings.
// Typing j or k in another pane's text field is unaffected: a text field
// takes a printable key before any binding.
export const QUEUE_BINDINGS: readonly Binding[] = [
  { context: 'Chat', key: 'ctrl+x q', action: OPEN_ACTION },
  { context: 'Pane', key: 'j', action: 'abovePrompt:next' },
  { context: 'Pane', key: 'k', action: 'abovePrompt:previous' },
  { context: 'Pane', key: 'shift+j', action: MOVE_DOWN_ACTION },
  { context: 'Pane', key: 'shift+k', action: MOVE_UP_ACTION },
]

export type Binding = { context: string; key: string; action: string }

export type MergeResult =
  | { kind: 'merged'; text: string; added: Binding[]; skipped: Binding[] }
  | { kind: 'unreadable'; reason: string }

// Whether every queue binding is in the file's text (absent file: none).
export function hasQueueBindings(text: string | undefined): boolean {
  if (text === undefined) {
    return false
  }
  const parsed = parse(text)

  return parsed !== undefined && QUEUE_BINDINGS.every(binding => boundAction(parsed, binding) === binding.action)
}

// Adds the queue bindings to keybindings.json's text, keeping every binding
// already there: a key the person bound to something else is left alone.
export function mergeQueueBindings(text: string | undefined): MergeResult {
  const parsed = text === undefined || text.trim() === '' ? emptyFile() : parse(text)
  if (parsed === undefined) {
    return { kind: 'unreadable', reason: 'it is not valid JSON with a "bindings" array' }
  }

  const added: Binding[] = []
  const skipped: Binding[] = []
  for (const binding of QUEUE_BINDINGS) {
    const current = boundAction(parsed, binding)
    if (current === binding.action) {
      continue
    }
    if (current !== undefined && current !== LEGACY_ACTIONS[binding.key]) {
      skipped.push(binding)
      continue
    }
    setBinding(parsed, binding)
    added.push(binding)
  }

  return { kind: 'merged', text: `${JSON.stringify(parsed, null, 2)}\n`, added, skipped }
}

type File = { bindings: Block[]; [key: string]: unknown }
type Block = { context: string; bindings: Record<string, string | null> }

function parse(text: string): File | undefined {
  try {
    const value: unknown = JSON.parse(text)
    if (!isRecord(value) || !Array.isArray(value.bindings) || !value.bindings.every(isBlock)) {
      return undefined
    }

    return value as File
  } catch {
    return undefined
  }
}

function emptyFile(): File {
  return {
    $schema: 'https://www.schemastore.org/claude-code-keybindings.json',
    $docs: 'https://code.claude.com/docs/en/keybindings',
    bindings: [],
  }
}

// The action a key is bound to in a context (null when unbound by the person).
function boundAction(file: File, binding: Binding): string | null | undefined {
  let found: string | null | undefined
  for (const block of file.bindings) {
    if (block.context === binding.context && binding.key in block.bindings) {
      found = block.bindings[binding.key]
    }
  }

  return found
}

// Sets the key in the last block of its context that binds it (the one that
// wins), else in the context's first block.
function setBinding(file: File, binding: Binding): void {
  const blocks = file.bindings.filter(block => block.context === binding.context && binding.key in block.bindings)
  const block = blocks.at(-1) ?? contextBlock(file, binding.context)
  block.bindings[binding.key] = binding.action
}

function contextBlock(file: File, context: string): Block {
  const existing = file.bindings.find(block => block.context === context)
  if (existing !== undefined) {
    return existing
  }
  const block: Block = { context, bindings: {} }
  file.bindings.push(block)

  return block
}

function isBlock(value: unknown): value is Block {
  return isRecord(value) && typeof value.context === 'string' && isRecord(value.bindings)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
