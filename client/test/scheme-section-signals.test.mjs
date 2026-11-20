import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { resolveSchemeSignals } from '../src/shared/lib/scheme-topology.ts'
import { getSectionControl, applySchemeSwitch } from '../src/shared/lib/scheme-controls.ts'

for (const number of [1,2]) {
  const base = JSON.parse(await readFile(new URL(`../src/shared/config/tp${number}-scheme.json`,import.meta.url),'utf8'))
  test(`TP${number}: every coloured cable belongs to a section, including aggregate supply and return cables`, () => {
    for (const line of base.lines.filter(line=>line.stroke !== '#000000')) assert.ok(base.sections.some(section=>section.lineIds.includes(line.id)),line.id)
  })
  test(`TP${number}: section shutdown deenergizes primary and outgoing red/blue lines`, () => {
    const sections=base.sections.filter(section=>!['feeder','return-feeder'].includes(section.kind)&&getSectionControl(base,section).main)
    let powered=structuredClone(base)
    for(const section of sections) powered=applySchemeSwitch(powered,{sectionId:section.id,closed:true})
    for(const section of sections) {
      const off=resolveSchemeSignals(applySchemeSwitch(powered,{sectionId:section.id,closed:false}))
      for(const id of section.lineIds) assert.equal(off.lines.find(line=>line.id===id).stroke,'#111827',`${section.id}: ${id}`)
      const on=resolveSchemeSignals(powered)
      for(const id of section.lineIds) {
        const line=base.lines.find(line=>line.id===id)
        assert.equal(on.lines.find(wire=>wire.id===id).stroke,line.stroke.toLowerCase()==='#0000ff'?'#0000ff':'#c93f3f',`${section.id}: ${id}`)
      }
    }
  })
  test(`TP${number}: a detail viewport keeps the states of controls outside its bounds`, () => {
    let document=structuredClone(base)
    for(const section of base.sections) if(getSectionControl(document,section).main) document=applySchemeSwitch(document,{sectionId:section.id,closed:true})
    const reverse=base.sections.find(section=>section.id==='return-1')
    document=applySchemeSwitch(document,{sectionId:reverse.id,closed:false})
    const aggregate=base.sections.find(section=>section.id==='aggregate-1')
    const overview=resolveSchemeSignals(document)
    const partial={...document,elements:document.elements.filter(element=>aggregate.elementIds.includes(element.id)),lines:document.lines.filter(line=>aggregate.lineIds.includes(line.id))}
    const detail=resolveSchemeSignals(partial,document.elements)
    for(const line of detail.lines) assert.equal(line.stroke,overview.lines.find(wire=>wire.id===line.id).stroke,line.id)
  })
  test(`TP${number}: all series devices share the master switch axis`, () => {
    for(const section of base.sections.filter(section=>section.id.startsWith('aggregate-')||section.id.endsWith('-input'))) {
      const {main,devices}=getSectionControl(base,section)
      for(const element of devices.filter(element=>element.kind!=='grounding'&&Math.abs(element.x-main.x)<6)) assert.equal(element.x,main.x,`${section.id}: ${element.id}`)
    }
    for(const line of base.lines) assert.ok(line.points.some(point=>point.x!==line.points[0].x||point.y!==line.points[0].y),`collapsed wire: ${line.id}`)
  })
}
