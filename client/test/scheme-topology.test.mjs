import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { isSwitchClosed, resolveSchemeSignals } from '../src/shared/lib/scheme-topology.ts'

const schemes = await Promise.all([1, 2].map((number) => readFile(new URL(`../src/shared/config/tp${number}-scheme.json`, import.meta.url), 'utf8').then(JSON.parse)))
function setClosed(document, id, closed) {
  const element = document.elements.find((e) => e.id === id)
  element.state = closed ? element.closedState ?? 'on' : element.closedState === 'off' ? 'on' : 'off'
}

for (const base of schemes) {
test(`TP${base.substationNumber}: each positive feeder follows its main and spare paths for all contact combinations`, () => {
  for (const section of base.sections.filter((s) => s.kind === 'feeder')) {
    assert.ok(section.mainSwitchId && section.sourceSwitchId && section.reserveSwitchId, section.id)
    const line = base.lines.find((l) => l.signal?.sectionId === section.id && l.signal.part === 'output')
    const unrelated = base.lines.find((l) => !l.signal)
    for (const main of [false, true]) for (const source of [false, true]) for (const reserve of [false, true]) {
      const document = structuredClone(base)
      setClosed(document, section.mainSwitchId, main)
      setClosed(document, section.sourceSwitchId, source)
      setClosed(document, section.reserveSwitchId, reserve)
      const result = resolveSchemeSignals(document)
      const expected = main && source ? '#c93f3f' : reserve ? '#16a34a' : '#111827'
      assert.equal(result.lines.find((l) => l.id === line.id).stroke, expected, `${section.id}: main=${main}, source=${source}, reserve=${reserve}`)
      assert.equal(result.lines.find((l) => l.id === unrelated.id).stroke, unrelated.stroke)
      assert.deepEqual(document.lines, base.lines, 'resolving a view must not modify stored geometry or colours')
      for (const wire of result.lines.filter((l) => l.signal?.sectionId === section.id)) {
        assert.equal(wire.stroke, wire.signal.part === 'source' ? '#c93f3f' : expected, `${section.id}: every downstream branch and tail follows the output`)
      }
      for (const symbol of result.elements.filter((e) => e.signal?.sectionId === section.id && e.signal.part === 'output')) {
        assert.equal(symbol.signalColor, expected, `${section.id}: output arrows follow the same circuit`)
      }
      const legacy = structuredClone(document)
      const belowReserve = legacy.lines.find(l => l.signal?.sectionId === section.id && l.signal.part === 'output')
      belowReserve.signal.part = 'reserve'
      assert.equal(resolveSchemeSignals(legacy).lines.find(l => l.id === belowReserve.id).stroke, expected, 'older saved reserve markings must follow the output too')
    }
  }
})

test(`TP${base.substationNumber}: negative feeders keep a blue bus and lose output voltage on an open contact`, () => {
  for (const section of base.sections.filter((s) => s.kind === 'return-feeder')) {
    for (const closed of [false, true]) {
      const document = structuredClone(base)
      setClosed(document, section.mainSwitchId, closed)
      const resolved = resolveSchemeSignals(document)
      const outputs = resolved.lines.filter((l) => l.signal?.sectionId === section.id && l.signal.part === 'output')
      assert.ok(outputs.length, section.id)
      assert.ok(outputs.every((l) => l.stroke === (closed ? '#0000ff' : '#111827')))
    }
  }
})

test(`TP${base.substationNumber}: all source switches have a detail section and feeder labels match their line numbers`, () => {
  const members = new Set(base.sections.flatMap((s) => s.elementIds))
  for (const device of base.elements.filter((e) => e.state !== undefined)) assert.ok(members.has(device.id), device.id)
  for (const section of base.sections.filter((s) => s.kind === 'feeder')) {
    assert.equal(base.elements.find((e) => e.id === section.labelElementId).label, section.id.replace('feeder-', 'Ф-'))
  }
  assert.equal(isSwitchClosed({ state: 'off', closedState: 'off' }), true)
  assert.equal(isSwitchClosed({ state: 'on', closedState: 'off' }), false)
})

}
