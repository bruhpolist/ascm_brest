import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { normalizeSchemeGeometry } from '../src/shared/lib/scheme-geometry.ts'

for (const number of [1, 2]) {
  const base = JSON.parse(await readFile(new URL(`../src/shared/config/tp${number}-scheme.json`, import.meta.url), 'utf8'))
  test(`TP${number}: feeder contacts, arrows and downstream wires share exact axes`, () => {
    for (const section of base.sections.filter(section => ['feeder', 'return-feeder'].includes(section.kind))) {
      const main = base.elements.find(element => element.id === section.mainSwitchId)
      const source = base.elements.find(element => element.id === section.sourceSwitchId)
      const reserve = base.elements.find(element => element.id === section.reserveSwitchId)
      if (source) assert.equal(source.x, main.x, section.id)
      for (const element of base.elements.filter(element => section.elementIds.includes(element.id) && element.signal?.part === 'output')) assert.equal(element.x, main.x, `${section.id}: ${element.id}`)
      for (const line of base.lines.filter(line => section.lineIds.includes(line.id))) {
        const [a, b] = line.points
        if (a.x !== b.x) continue
        assert.ok([main.x, reserve?.x].includes(a.x), `${section.id}: ${line.id} must be on a circuit axis`)
      }
    }
  })
  test(`TP${number}: neighbouring T-junctions have no gaps or protruding endpoints`, () => {
    for (const vertical of base.lines) {
      const [a, b] = vertical.points
      if (a.x !== b.x) continue
      for (const horizontal of base.lines) {
        const [c, d] = horizontal.points
        if (c.y !== d.y || vertical.stroke !== horizontal.stroke) continue
        if (c.y > Math.min(a.y, b.y) && c.y < Math.max(a.y, b.y)) continue
        for (const point of [a, b]) {
          if (point.x < Math.min(c.x, d.x) - 6 || point.x > Math.max(c.x, d.x) + 6 || Math.abs(point.y - c.y) > 6) continue
          assert.equal(point.y, c.y, `${vertical.id} / ${horizontal.id}`)
        }
      }
    }
  })
  test(`TP${number}: geometry repair is immutable, idempotent and keeps circuit membership`, () => {
    const copy = structuredClone(base), fixed = normalizeSchemeGeometry(copy)
    assert.deepEqual(copy, base)
    assert.deepEqual(normalizeSchemeGeometry(fixed), fixed)
    assert.deepEqual(fixed.sections, base.sections)
    assert.deepEqual(fixed.elements.map(e => [e.id, e.state, e.closedState]), base.elements.map(e => [e.id, e.state, e.closedState]))
    assert.deepEqual(fixed.lines.map(l => l.id), base.lines.map(l => l.id))
    assert.deepEqual(fixed, base, 'source geometry is already repaired')
    for (const line of fixed.lines) for (let i = 1; i < line.points.length; i++) assert.ok(line.points[i].x === line.points[i-1].x || line.points[i].y === line.points[i-1].y, line.id)
  })
}
test('small imported offsets meet exactly, deliberate diagonals stay intact', () => {
  const document = { elements: [{id:'switch',kind:'fider_switch',x:100,y:50,scale:1,rotation:0,state:'on',label:''}],
    lines: [{id:'above',points:[{x:101,y:10},{x:101,y:40}]},{id:'below',points:[{x:98,y:60},{x:98,y:150}]},{id:'branch',points:[{x:40,y:102},{x:103,y:102}]},{id:'side',points:[{x:42,y:101},{x:42,y:130}]},{id:'diagonal',points:[{x:220,y:10},{x:250,y:45}]}],
    sections:[{id:'test',kind:'equipment',elementIds:['switch'],lineIds:['above','below','branch','side'],mainSwitchId:'switch'}] }
  const fixed=normalizeSchemeGeometry(document)
  assert.equal(fixed.elements[0].x,100)
  assert.deepEqual(fixed.lines[0].points.map(p=>p.x),[100,100])
  assert.deepEqual(fixed.lines[1].points.map(p=>p.x),[100,100])
  const branch=fixed.lines.find(l=>l.id==='branch'),side=fixed.lines.find(l=>l.id==='side')
  assert.equal(branch.points.at(-1).x,100)
  assert.deepEqual(side.points[0],branch.points[0])
  assert.deepEqual(fixed.lines.at(-1),document.lines.at(-1))
})

test('wire ends meet visible contact ports without shifting the device', () => {
  const device={id:'contact',kind:'bus_separator',x:100,y:100,state:'off',rotation:0,scale:1,label:''}
  const original={elements:[device],sections:[],lines:[
    {id:'top',points:[{x:100,y:40},{x:100,y:70}]},
    {id:'bottom',points:[{x:100,y:131},{x:100,y:160}]},
  ]}
  const repaired=normalizeSchemeGeometry(original)
  assert.deepEqual(repaired.elements,[device])
  assert.equal(repaired.lines[0].points[1].y,72)
  assert.equal(repaired.lines[1].points[0].y,128)
  assert.equal(original.lines[0].points[1].y,70)
})
