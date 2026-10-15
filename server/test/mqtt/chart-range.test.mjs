import assert from 'node:assert/strict'
import { test } from 'node:test'
import { moveRange, zoomRange, validateRange, localDateTime } from '../../../client/src/pages/mqtt-telemetry/model/chart-range.ts'

test('moving a window preserves its duration and clamps future navigation', () => {
  assert.deepEqual(moveRange({ from: 1000, to: 5000 }, -1, 10000), { from: -3000, to: 1000 })
  assert.deepEqual(moveRange({ from: 1000, to: 5000 }, 1, 6000), { from: 2000, to: 6000 })
})
test('zoom respects minimum, maximum and present time', () => {
  assert.deepEqual(zoomRange({ from: 1000, to: 5000 }, 0.5, 10000), { from: 2000, to: 4000 })
  assert.deepEqual(zoomRange({ from: 1000, to: 5000 }, 2, 6000), { from: -2000, to: 6000 })
  const tiny = zoomRange({ from: 1000, to: 2000 }, 0.5, 6000)
  assert.equal(tiny.to - tiny.from, 1000)
})
test('custom local dates reject reversed, missing and future ranges', () => {
  const now = Date.parse('2026-10-15T12:00:00Z')
  assert(validateRange('', '', now).error)
  assert(validateRange('2026-10-15T12:00:00Z', '2026-10-15T11:00:00Z', now).error)
  assert(validateRange('2026-10-15T11:00:00Z', '2026-10-15T12:00:01Z', now).error)
  assert.equal(validateRange('2026-10-15T11:00:00Z', '2026-10-15T12:00:00Z', now).range.to, now)
  const time = Date.parse('2026-10-15T11:00:00Z')
  assert.equal(new Date(localDateTime(time)).getTime(), time)
})
