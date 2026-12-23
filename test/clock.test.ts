import assert from 'node:assert/strict'
import test from 'node:test'
import { MS_PER_MINUTE, clockText, isLate } from '../src/clock.ts'

test('sale 7:30 y ficha hasta las 8:00 inclusive', () => {
  assert.equal(clockText(0), '7:30')
  assert.equal(clockText(30 * MS_PER_MINUTE - 1), '7:59')
  assert.equal(clockText(30 * MS_PER_MINUTE), '8:00')
  assert.equal(isLate(31 * MS_PER_MINUTE - 1), false)
  assert.equal(clockText(31 * MS_PER_MINUTE), '8:01')
  assert.equal(isLate(31 * MS_PER_MINUTE), true)
})
