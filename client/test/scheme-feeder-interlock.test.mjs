import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { applySchemeSwitch, getSectionControl, getSwitchBlockReason, getSwitchPlan } from '../src/shared/lib/scheme-controls.ts'
import { isSwitchClosed } from '../src/shared/lib/scheme-topology.ts'
import { prepareVoltageOutlets } from '../src/shared/lib/scheme-voltage-outlets.ts'

const setClosed = (document, id, closed) => {
  const element = document.elements.find(element => element.id === id)
  element.state = closed ? element.closedState ?? 'on' : element.closedState === 'off' ? 'on' : 'off'
}
for(const number of [1,2]) {
  const base=JSON.parse(await readFile(new URL(`../src/shared/config/tp${number}-scheme.json`,import.meta.url),'utf8'))
  const sections=base.sections.filter(section=>section.kind==='feeder'||section.id==='spare-breaker')
  test(`TP${number}: LV and PZSH are interlocked regardless of SHР state`,()=>{
    for(const section of sections) {
      const {main,reserveIds}=getSectionControl(base,section)
      for(const lv of [false,true]) for(const pzsh of [false,true]) for(const source of [false,true]) {
        const document=structuredClone(base);setClosed(document,main.id,lv)
        for(const id of reserveIds)setClosed(document,id,pzsh)
        if(section.sourceSwitchId)setClosed(document,section.sourceSwitchId,source)
        const requests=[{sectionId:section.id,closed:true},...reserveIds.map(elementId=>({sectionId:section.id,elementId,closed:true}))]
        for(const request of requests) {
          const blocked=request.elementId?lv:pzsh
          assert.equal(Boolean(getSwitchBlockReason(document,request)),blocked,`${section.id} LV=${lv} PZSH=${pzsh}`)
          assert.equal(Boolean(getSwitchPlan(document,request)),!blocked)
          const result=applySchemeSwitch(document,request)
          if(blocked)assert.equal(result,document,'rejected command must not change any state or create a new document')
          else assert.equal(isSwitchClosed(result.elements.find(e=>e.id===(request.elementId??main.id))),true)
          const off={...request,closed:false}
          assert.equal(getSwitchBlockReason(document,off),null)
          assert.ok(getSwitchPlan(document,off),'switching off must always remain available')
          assert.equal(isSwitchClosed(applySchemeSwitch(document,off).elements.find(e=>e.id===(request.elementId??main.id))),false)
        }
      }
    }
  })
  test(`TP${number}: transfer requires two separate confirmed commands`,()=>{
    for(const section of sections) {
      const {main,reserveIds}=getSectionControl(base,section), reserve=reserveIds[0]
      let document=structuredClone(base);setClosed(document,main.id,true);reserveIds.forEach(id=>setClosed(document,id,false))
      assert.equal(applySchemeSwitch(document,{sectionId:section.id,elementId:reserve,closed:true}),document)
      document=applySchemeSwitch(document,{sectionId:section.id,closed:false})
      document=applySchemeSwitch(document,{sectionId:section.id,elementId:reserve,closed:true})
      assert.equal(isSwitchClosed(document.elements.find(e=>e.id===main.id)),false)
      assert.equal(isSwitchClosed(document.elements.find(e=>e.id===reserve)),true)
      assert.equal(applySchemeSwitch(document,{sectionId:section.id,closed:true}),document)
      document=applySchemeSwitch(document,{sectionId:section.id,elementId:reserve,closed:false})
      document=applySchemeSwitch(document,{sectionId:section.id,closed:true})
      assert.equal(isSwitchClosed(document.elements.find(e=>e.id===main.id)),true)
      assert.equal(isSwitchClosed(document.elements.find(e=>e.id===reserve)),false)
    }
  })
  test(`TP${number}: built-in feeders start without conflicting closed contacts`,()=>{
    for(const section of sections) {
      const {main,devices,reserveIds}=getSectionControl(base,section)
      assert.ok(!isSwitchClosed(main)||!devices.some(e=>reserveIds.includes(e.id)&&isSwitchClosed(e)),section.id)
    }
  })
  test(`TP${number}: voltage outlet continues below both circles and retains manual edits after upgrading`,()=>{
    for(const section of base.sections.filter(s=>s.id.startsWith('voltage-'))) {
      const arrow=base.elements.find(e=>section.elementIds.includes(e.id)&&e.id.endsWith('-outlet-arrow'))
      assert.ok(arrow,section.id)
      const lower=base.elements.find(e=>e.id===arrow.id.replace('-outlet-arrow',''))
      const upper=base.elements.find(e=>section.elementIds.includes(e.id)&&e.assetKey==='fd102.svg')
      assert.equal(lower.assetKey,'621d2.svg');assert.equal(lower.x,upper.x);assert.equal(arrow.x,lower.x)
      assert.ok(arrow.y-arrow.height/2>lower.y+lower.height/2)
      const wire=base.lines.find(l=>l.id===lower.id+'-outlet-wire')
      assert.deepEqual(wire.points[0],{x:lower.x,y:lower.y+10})
      assert.equal(wire.points[1].y,arrow.y-5.75)
      const old=structuredClone(base);delete old.voltageOutletRevision
      old.elements=old.elements.filter(e=>e.id!==arrow.id);old.lines=old.lines.filter(l=>l.id!==wire.id)
      old.elements.find(e=>e.id===lower.id).assetKey='308f5.svg'
      const repaired=prepareVoltageOutlets(old)
      assert.equal(repaired.elements.filter(e=>e.id===arrow.id).length,1)
      assert.equal(prepareVoltageOutlets(repaired),repaired)
      const custom=structuredClone(repaired);custom.elements.find(e=>e.id===arrow.id).x+=70
      assert.equal(prepareVoltageOutlets(custom),custom,'later manual positioning must not be reset')
    }
  })
}
