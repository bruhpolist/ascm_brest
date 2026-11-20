import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { applySchemeSwitch, getControlName, getSectionControl, getSectionMessages, getSwitchBlockReason, getSwitchPlan } from '../src/shared/lib/scheme-controls.ts'
import { isSwitchClosed } from '../src/shared/lib/scheme-topology.ts'

const schemes = await Promise.all([1, 2].map(n => readFile(new URL(`../src/shared/config/tp${n}-scheme.json`, import.meta.url), 'utf8').then(JSON.parse)))
for (const document of schemes) {
  test(`TP${document.substationNumber}: section commands switch the master and its coupled A/KV only`, () => {
    for (const section of document.sections) {
      const control = getSectionControl(document, section)
      if (!control.main) continue
      const ids = new Set([control.main, ...control.linked].map(e => e.id))
      for (const closed of [false, true]) {
        const source = structuredClone(document)
        const request = { sectionId: section.id, closed }
        const result = applySchemeSwitch(source, request)
        if (getSwitchBlockReason(source, request)) { assert.equal(result, source); continue }
        for (const device of result.elements) {
          if (ids.has(device.id)) assert.equal(isSwitchClosed(device), closed, `${section.id}: ${device.id}`)
          else assert.deepEqual(device, source.elements.find(e => e.id === device.id), 'unrelated and passive devices must retain their positions')
        }
        assert.deepEqual(source, document, 'commands must not mutate the previous document')
      }
      if (section.id.startsWith('aggregate-')) {
        assert.equal(control.linked.length, 2)
        assert.ok(control.linked.some(e => e.kind === 'rectifier'))
        assert.ok(control.linked.some(e => e.kind === 'fider_switch'))
        assert.match(getControlName(document, section, control.main), /^МВ КВ\d+$/)
      }
    }
  })
  test(`TP${document.substationNumber}: only grounding and PZSH accept independent commands`, () => {
    for (const section of document.sections) {
      const control = getSectionControl(document, section)
      for (const device of control.devices) {
        const request = { sectionId: section.id, elementId: device.id, closed: !isSwitchClosed(device) }
        const plan = getSwitchPlan(document, request)
        if (!control.directIds.includes(device.id) || getSwitchBlockReason(document, request)) {
          assert.equal(plan, null)
          assert.equal(applySchemeSwitch(document, request), document)
        } else {
          assert.equal(plan.targets.length, 1)
          const result = applySchemeSwitch(document, request)
          assert.equal(isSwitchClosed(result.elements.find(e => e.id === device.id)), request.closed)
          for (const other of result.elements.filter(e => e.id !== device.id)) assert.deepEqual(other, document.elements.find(e => e.id === other.id))
        }
      }
    }
  })
  test(`TP${document.substationNumber}: messages follow their section and dependent positions`, () => {
    const aggregate = document.sections.find(s => s.id === 'aggregate-2')
    const control = getSectionControl(document, aggregate)
    const off = applySchemeSwitch(document, { sectionId: aggregate.id, closed: false })
    const messages = getSectionMessages(off, aggregate)
    for (const device of [control.main, ...control.linked]) assert.equal(messages.find(m => m.id === device.id).active, false)
    const sectional = document.sections.find(s => s.id === 'sectional')
    assert.equal(getSectionMessages(document, sectional).length, 4)
    assert.notDeepEqual(getSectionMessages(document, sectional).map(m => m.label), messages.map(m => m.label))
    assert.equal(getSwitchPlan(document, { sectionId: 'missing', closed: true }), null)
  })
}
