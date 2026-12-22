import { expect, it } from 'vitest'
import { ref } from 'vue'
import { usePolicyCards } from './usePolicyCards'

function setup() {
  const rows = ref([{ tag: 'A' }, { tag: 'B' }, { tag: 'B' }])
  const [first, second, third] = rows.value
  const cards = usePolicyCards(rows, {
    remove: async item => rows.value.splice(rows.value.indexOf(item), 1),
    sort: async (list, from, to) => list.splice(to, 0, ...list.splice(from, 1)),
  })
  return { rows, cards, first, second, third }
}

it('keeps confirmations and keys attached to the exact draft through button moves and drops', () => {
  const { rows, cards, first, second, third } = setup()
  const keys = rows.value.map(cards.key)
  expect(new Set(keys).size).toBe(3)
  cards.requestRemoval(second)
  cards.move(third, -1)
  expect(rows.value.map(cards.key)).toEqual([keys[0], keys[2], keys[1]])
  expect(cards.confirming(third)).toBe(false)
  cards.remove(third)
  cards.startDrag(second)
  cards.drop(first)
  expect(rows.value.map(cards.key)).toEqual([keys[1], keys[0], keys[2]])
  cards.remove(second)
  cards.remove(second)
  expect(rows.value.map(cards.key)).toEqual([keys[0], keys[2]])
  expect(JSON.stringify(rows.value)).toBe('[{"tag":"A"},{"tag":"B"}]')
})

it('rejects events for an earlier import or a discarded draft, even with matching tags', () => {
  const { rows, cards, first, second } = setup()
  cards.requestRemoval(first)
  cards.startDrag(second)
  rows.value = [{ tag: 'A' }, { tag: 'B' }]
  const [replacement] = rows.value
  expect(cards.confirming(replacement)).toBe(false)
  cards.remove(first)
  cards.drop(replacement)
  cards.move(first, 1)
  expect(rows.value.map(row => row.tag)).toEqual(['A', 'B'])
})

it('ignores late dismissals, cancelled drags, stale targets and out-of-range moves', () => {
  const { rows, cards, first, second, third } = setup()
  const keys = rows.value.map(cards.key)
  cards.requestRemoval(first)
  cards.requestRemoval(second)
  cards.cancelRemoval(first)
  expect(cards.confirming(second)).toBe(true)
  cards.cancelRemoval(second)
  cards.remove(second)
  cards.startDrag(third)
  cards.endDrag()
  cards.drop(first)
  cards.startDrag(first)
  cards.drop({ tag: 'B' })
  cards.move(first, -1)
  cards.move(third, 1)
  expect(rows.value.map(cards.key)).toEqual(keys)
})
