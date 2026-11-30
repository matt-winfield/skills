import { expect, test } from 'claude-code/testing'

import { hasQueueBindings, mergeQueueBindings } from './keybindings'

test('a missing or empty file gets the bindings in a new file', async () => {
  const merged = mergeQueueBindings(undefined)
  expect(merged.kind).toBe('merged')
  if (merged.kind === 'merged') {
    expect(hasQueueBindings(merged.text)).toBe(true)
    expect(merged.added.length).toBe(3)
  }
})

test('a key bound to something else is left alone and reported', async () => {
  const text = JSON.stringify({ bindings: [{ context: 'Pane', bindings: { 'ctrl+n': 'pane:next' } }] })
  const merged = mergeQueueBindings(text)
  expect(merged.kind).toBe('merged')
  if (merged.kind === 'merged') {
    expect(merged.skipped.map(binding => binding.key)).toEqual(['ctrl+n'])
    expect(JSON.parse(merged.text).bindings[0].bindings['ctrl+n']).toBe('pane:next')
    expect(hasQueueBindings(merged.text)).toBe(false)
  }
})

test('a file that is not valid keybindings JSON is not touched', async () => {
  expect(mergeQueueBindings('{ not json').kind).toBe('unreadable')
  expect(mergeQueueBindings(JSON.stringify({ bindings: 'nope' })).kind).toBe('unreadable')
})

test('a file that already has them adds nothing', async () => {
  const first = mergeQueueBindings(undefined)
  if (first.kind !== 'merged') {
    throw new Error('expected a merge')
  }
  const again = mergeQueueBindings(first.text)
  expect(again.kind === 'merged' && again.added.length).toBe(0)
})

test('bindings earlier versions added are replaced, and the person\'s own kept', async () => {
  for (const legacy of [
    { 'shift+j': 'diff:nextFile', 'shift+k': 'diff:previousFile' },
    { j: 'abovePrompt:next', k: 'abovePrompt:previous', 'shift+j': 'permission:toggleDebug', 'shift+k': 'confirm:previousField' },
  ]) {
    const text = JSON.stringify({
      bindings: [
        { context: 'Chat', bindings: { 'ctrl+x q': 'diff:back' } },
        { context: 'Pane', bindings: { ...legacy, 'ctrl+x x': 'pane:close' } },
      ],
    })
    expect(hasQueueBindings(text)).toBe(false)
    const merged = mergeQueueBindings(text)
    expect(merged.kind === 'merged' && merged.skipped.length).toBe(0)
    if (merged.kind === 'merged') {
      expect(JSON.parse(merged.text).bindings[1].bindings).toEqual({
        'ctrl+x x': 'pane:close',
        'ctrl+n': 'permission:toggleDebug',
        'ctrl+p': 'confirm:previousField',
      })
      expect(hasQueueBindings(merged.text)).toBe(true)
    }
  }
})
