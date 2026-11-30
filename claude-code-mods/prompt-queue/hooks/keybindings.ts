// The keybindings the queue's buttons answer. Claude Code has no keybinding a
// plugin can own and reads only the person's keybindings.json, so each binds
// a diff dialog action: their only built-in handlers run inside that dialog,
// so at the prompt and in a pane a mod's Button with that `action` gets them.
export const OPEN_ACTION = 'diff:back'
export const MOVE_DOWN_ACTION = 'diff:nextFile'
export const MOVE_UP_ACTION = 'diff:previousFile'

export const QUEUE_BINDINGS: readonly Binding[] = [
  { context: 'Chat', key: 'ctrl+x q', action: OPEN_ACTION },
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
    if (current !== undefined) {
      skipped.push(binding)
      continue
    }
    contextBlock(parsed, binding.context).bindings[binding.key] = binding.action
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
