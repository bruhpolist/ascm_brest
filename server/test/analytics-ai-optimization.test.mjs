import assert from 'node:assert/strict'
import test from 'node:test'
import { config } from '../src/config.ts'
import { requestStationAnalyses, compactAnalysisInput, normalizeAnalysis } from '../src/modules/analytics/ai-statistics.ts'
import { analysisPartKey } from '../src/modules/analytics/analysis-parts.ts'
const device=(id,n=1)=>({inventoryNumber:id,substationCode:'ТП №1',deviceName:'ЛВ 1',deviceType:'feeder',deviceStatus:'online',current:100,voltage:600,temperature:35,power:n,metrics:{custom:n}})
const makeInput=(count=1)=>({ generatedAt:'2026-12-16T08:00:00Z',periodStart:'2026-11-17',periodEnd:'2026-12-16', reports:Array.from({length:30},(_,n)=>({
  reportDate:new Date(Date.parse('2026-12-16')-n*86400000).toISOString().slice(0,10),completionStatus:'ready',source:'demo',rows:Array.from({length:count},(_,i)=>device(`d${i}`,30-n)),
})),warnings:[],repairs:[],thresholds:[{id:'statistics_device_metric_thresholds',payload:{cards:[{id:'device-power',values:{min:0,max:20,critical:25},criticalDirection:'above'}]}}]})
const memory=()=>{const values=new Map();return {values,async load(k){return values.get(k)??null},async save(k,v){values.set(k,structuredClone(v))}}}
function valid(init){
 const payload=JSON.parse(JSON.parse(init.body).messages[1].content.split('\n')[1])
 return Response.json({model:'synthetic/model:free',choices:[{finish_reason:'stop',message:{content:JSON.stringify({devices:Object.fromEntries(payload.latestDevices.map(d=>[d.inventoryNumber,{assessment:'Параметры проверены',level:'low',riskIndex:5,factors:[],recommendations:['Проверить показания'],forecast:{powerDay:null,temperatureDay:null,explanation:'Недостаточно данных'},repairNeeded:false}])),stationForecast:{forecastHour:null,forecastDay:null,forecastWeek:null,forecastMonth:null,explanation:'История отчётов'}})}}]})
}
async function isolated(run){const saved={...config},fetch=globalThis.fetch;Object.assign(config,{cloudflareApiToken:'',openrouterApiKey:'synthetic',openrouterModel:'openrouter/free'});try{await run()}finally{Object.assign(config,saved);globalThis.fetch=fetch}}

test('three detailed days retain monthly peaks, custom metrics, dated trend, thresholds and incidents',()=>{
 const input=makeInput();input.reports[20].rows[0].temperature=99
 input.incidents=Array.from({length:23},(_,n)=>({id:String(n),substation:'ТП №1',title:'Инцидент'}))
 const compact=compactAnalysisInput(input)
 assert.equal(compact.deviceHistory.length,3);assert.equal(compact.historySummary.reportCount,30);assert.equal(compact.weekSummary.reportCount,7)
 const stats=compact.historySummary.devices[0].metrics
 assert.equal(stats.temperature.max.value,99);assert.equal(stats.custom.min.value,1);assert.equal(stats.custom.max.value,30);assert.equal(stats.power.trendPerDay,1)
 assert.equal(compact.thresholdFindings[0].findings[0].criticalDays,6)
 assert.equal(compact.incidents.length,23,'No arbitrary incident truncation')
 assert.equal(input.reports.length,30,'Full history remains available to server calculations')
 const sparse={...input,reports:[input.reports[0],input.reports[5],input.reports[8]]}
 assert.equal(compactAnalysisInput(sparse).deviceHistory.length,1,'Three calendar days, not three unrelated observations')
})
test('part keys ignore timestamps and object ordering but invalidate changed measurements or weather',()=>{
 const input=makeInput();assert.equal(analysisPartKey(input),analysisPartKey({...input,generatedAt:'later'}))
 assert.equal(analysisPartKey({a:1,b:2}),analysisPartKey({b:2,a:1}))
 assert.notEqual(analysisPartKey({date:new Date('2026-12-15')}),analysisPartKey({date:new Date('2026-12-16')}))
 const changed=structuredClone(input);changed.reports[0].rows[0].temperature++
 assert.notEqual(analysisPartKey(input),analysisPartKey(changed))
 assert.notEqual(analysisPartKey(input),analysisPartKey({...input,weather:[{date:'2026-12-16',maxC:10}]}))
})
test('truncated output splits adaptively, caches split decisions and retains complete device and section coverage',()=>isolated(async()=>{
 const input=makeInput(7),store=memory(),sizes=[]
 globalThis.fetch=async(_url,init)=>{
  const body=JSON.parse(init.body);assert.deepEqual(body.reasoning,{enabled:false})
  const ids=JSON.parse(body.messages[1].content.split('\n')[1]).latestDevices.map(d=>d.inventoryNumber);sizes.push(ids.length)
  return ids.length>3 ? Response.json({model:'synthetic/model:free',choices:[{finish_reason:'length',message:{content:'{'}}]}) : valid(init)
 }
 const first=await requestStationAnalyses(input,store)
 assert.equal(sizes.filter(size=>size===6).length,1,'No repeated same-size schema/plain attempt')
 assert.equal(first.processing.splitBatches,1);assert.equal(first.processing.coverage.assessed,7)
 assert.equal(first.telemetry.deviceAnalyses.length,7);assert(first.loadForecast);assert(first.repairs);assert(first.risks);assert(first.warnings)
 const before=sizes.length
 const second=await requestStationAnalyses({...input,generatedAt:'later'},store)
 assert.equal(sizes.length,before,'Resume must not retry a known oversized parent')
 assert.equal(second.processing.reusedParts,3);assert.equal(second.processing.generatedParts,0)
 assert.deepEqual(normalizeAnalysis(second,input).processing,second.processing)
}))
test('successful concurrent parts survive another part failing; next run requests only missing work',()=>isolated(async()=>{
 const input=makeInput(13),store=memory();let fail=true;const calls=[]
 globalThis.fetch=async(_url,init)=>{
  const ids=JSON.parse(JSON.parse(init.body).messages[1].content.split('\n')[1]).latestDevices.map(d=>d.inventoryNumber);calls.push(ids)
  if(fail&&ids.includes('d6'))return Response.json({error:{message:'quota'}},{status:429})
  await new Promise(resolve=>setTimeout(resolve,5));return valid(init)
 }
 await assert.rejects(()=>requestStationAnalyses(input,store),/quota/)
 assert.equal(store.values.size,1,'Successful concurrent work is saved before returning failure')
 fail=false;calls.length=0
 const result=await requestStationAnalyses(input,store)
 assert.equal(result.processing.reusedParts,1);assert.equal(result.processing.generatedParts,2)
 assert(calls.every(ids=>!ids.includes('d0')));assert.equal(result.telemetry.deviceAnalyses.length,13)
 calls.length=0;input.reports[0].rows[0].temperature++
 const refreshed=await requestStationAnalyses(input,store)
 assert.equal(refreshed.processing.generatedParts,1,'Only changed device group must be reanalyzed')
 assert.equal(refreshed.processing.reusedParts,2)
}))

test('full fleet across eight substations produces one complete consistent report',()=>isolated(async()=>{
 const input=makeInput(152)
 for(const report of input.reports) for(const [index,row] of report.rows.entries()) row.substationCode=`ТП №${index%8+1}`
 let calls=0
 globalThis.fetch=async(_url,init)=>{calls++;return valid(init)}
 const result=await requestStationAnalyses(input,memory())
 assert.equal(calls,32)
 assert.equal(result.processing.coverage.devices,152);assert.equal(result.processing.coverage.assessed,152)
 assert.equal(result.telemetry.devices.length,152);assert.equal(result.telemetry.deviceAnalyses.length,152)
 assert.equal(result.telemetry.history.length,30,'Complete local history remains in the single snapshot')
 assert.equal(result.loadForecast.substations.length,8)
 assert.equal(result.risks.distribution.reduce((sum,item)=>sum+item.value,0),152)
 assert.equal(new Set(result.telemetry.deviceAnalyses.map(item=>item.inventoryNumber)).size,152)
}))
