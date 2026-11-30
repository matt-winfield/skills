import { expect, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

type On = Parameters<TestBody>[1]

const BAND = {
  plugin: 'prompt-queue',
  component: 'AbovePrompt' as const,
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: true,
    maxRows: 20,
    bodyColumns: 80,
    scroll: { offset: 0, bodyRows: 20 },
    view: {},
  },
}

const DIR = '/home/me/.claude/prompt-queue/sessions'

test('the queue is saved to its session\'s own file', async ($, on) => {
  const files = fakeFiles(on)
  on('session.id', () => ({ value: 'session-a' }))
  startHooks(on)

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await $.prompt.submit({ text: 'later', origin: { kind: 'composer' }, turnId: 't1', wait: false })

  const saved = JSON.parse(files.get(`${DIR}/session-a.json`) ?? '{}')
  expect(saved.items.map((item: { text: string }) => item.text)).toEqual(['later'])
})

test('a resumed session gets its saved queue back', async ($, on) => {
  const files = fakeFiles(on)
  files.set(`${DIR}/session-a.json`, saved(['from before', 'and this']))
  on('session.id', () => ({ value: 'session-a' }))
  startHooks(on)

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /from before/ }))?.text).toMatch(/1\. from before/)
  expect((await ui.find({ type: 'Text', text: /and this/ }))?.text).toMatch(/2\. and this/)
  await ui.unmount()
})

test('/resume to another session swaps in that session\'s queue, and each file keeps its own', async ($, on) => {
  const files = fakeFiles(on)
  files.set(`${DIR}/session-b.json`, saved(['b only']))
  on('session.id', () => ({ value: 'session-a' }))
  startHooks(on)

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await $.prompt.submit({ text: 'a only', origin: { kind: 'composer' }, turnId: 't1', wait: false })
  await $.classic.SessionStart({ source: 'resume', session_id: 'session-b' })
  await $.prompt.submit({ text: 'b again', origin: { kind: 'composer' }, turnId: 't2', wait: false })

  expect(texts(files.get(`${DIR}/session-a.json`))).toEqual(['a only'])
  expect(texts(files.get(`${DIR}/session-b.json`))).toEqual(['b only', 'b again'])
})

test('/clear carries the queue into the new session', async ($, on) => {
  const files = fakeFiles(on)
  on('session.id', () => ({ value: 'session-a' }))
  startHooks(on)

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await $.prompt.submit({ text: 'keep me', origin: { kind: 'composer' }, turnId: 't1', wait: false })
  await $.classic.SessionStart({ source: 'clear', session_id: 'session-c' })

  expect(texts(files.get(`${DIR}/session-c.json`))).toEqual(['keep me'])
})

function startHooks(on: On): void {
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('env.get', (_, e) => ({ value: e.name === 'HOME' ? '/home/me' : undefined }))
  on('classic.SessionStart', () => ({}))
}

// An in-memory file system beneath the plugin.
function fakeFiles(on: On): Map<string, string> {
  const files = new Map<string, string>()
  on('fs.exists', (_, e) => ({ value: files.has(e.path) }))
  on('fs.read', (_, e) => ({ value: files.get(e.path) ?? '' }))
  on('fs.write', (_, e) => {
    files.set(e.path, e.text)

    return { value: undefined }
  })

  return files
}

function saved(textList: string[]): string {
  return JSON.stringify({
    version: 1,
    items: textList.map((text, index) => ({ id: String(index + 1), text, isEnabled: true })),
    mode: null,
    isPaused: false,
  })
}

function texts(file: string | undefined): string[] {
  return (JSON.parse(file ?? '{"items":[]}').items as { text: string }[]).map(item => item.text)
}
