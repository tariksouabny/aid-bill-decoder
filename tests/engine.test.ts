import {describe,it,expect} from 'vitest'
import {readFileSync} from 'node:fs'
import {example,scenarios} from '../src/data/scenarios'
import {editEntry,parseMoney,usd,validDate} from '../src/engine/model'
import {inquiry,reconcile} from '../src/engine/reconcile'
import {importCsv} from '../src/data/import'
const term='Fall 2026', day='2026-09-15'
const run=(d=example(scenarios[0]),date=day)=>reconcile(d,term,date)
function confirmed(){const d=example(scenarios[0]);d.choices.B3={method:'suggestion',awardId:'A1'};return d}
describe('financial record invariants',()=>{
 it('does not project another outstanding award while an unassigned credit could cover it',()=>{
  const d=example(scenarios[0])
  d.entries.pop()
  d.entries.push({...d.entries[1],id:'B3',awardId:'',description:'Plus',amount:150000})
  const r=run(d)
  expect(r.projected).toBe(r.balance)
  d.choices.B3={method:'unrelated'}
  expect(run(d).remaining).toBe(150000)
 })
 it('requires review when the supplied ID contradicts an exact award name',()=>{
  const d=example(scenarios[1]);d.entries[2].awardId='A2'
  const r=run(d)
  expect(r.pending.map(p=>p.entry.id)).toContain('B3')
  expect(r.projected).toBe(r.balance)
 })
 it('handles transaction identifiers that coincide with object properties',()=>{
  const d=example(scenarios[1]);d.entries[2].id='constructor'
  expect(run(d).rows[0].status).toBe('Posted')
 })
 it('keeps the actual balance independent of ambiguous and confirmed assignments',()=>{
  const before=run();expect(before.pending[0].candidates[0].award.id).toBe('A1');expect(before.projected).toBe(before.balance)
  expect(run(confirmed())).toMatchObject({charges:840000,credits:600000,balance:240000,expected:630000,net:600000,remaining:30000,projected:210000})
 })
 it('does not include a fully posted award in review because of an unresolved credit',()=>{
  const r=run()
  expect(r.rows.find(row=>row.award.id==='A2')?.status).toBe('Posted')
  expect(inquiry(r,term,day)).not.toContain('Access Grant Plus')
 })
 it('preserves amount-only decisions and invalidates identity edits',()=>{
  const d=confirmed(),entry={...d.entries[2],amount:150000}
  const r=run(editEntry(d,entry));expect(r.rows[0].status).toBe('Posted');expect(r.remaining).toBe(0);expect(r.balance).toBe(210000)
  expect(inquiry(r,term,day)).not.toContain('$300.00')
  expect(editEntry(d,{...entry,description:'Different'}).choices.B3).toBeUndefined()
 })
 it('handles reversals inclusively on their posting day and tracks split credits',()=>{
  const d=example(scenarios[2])
  expect(run(d,'2026-09-11')).toMatchObject({balance:210000,remaining:0})
  for(const r of [run(d,'2026-09-12'),run(example(scenarios[5]))]){
   expect(r).toMatchObject({balance:240000,remaining:30000});expect(r.rows[0]).toMatchObject({net:120000,status:'Partly posted'})
  }
  expect(inquiry(run(d),term,day)).toContain('Why was the linked amount of $300.00 reversed?')
 })
 it('labels fully offset linked credits as fully reversed rather than unmatched',()=>{
  const d=example(scenarios[1])
  d.entries.push({...d.entries[2],id:'B4',description:'Access Grant reversal',type:'charge',amount:150000})
  expect(run(d).rows[0]).toMatchObject({net:0,remaining:150000,status:'Fully reversed'})
 })
 it('distinguishes future, due today and past expected dates',()=>{
  const d=confirmed();d.entries.pop()
  for(const [date,status,timing,balance] of [['2026-09-09','Not yet due','Upcoming',840000],['2026-09-10','Not yet due','Due today',360000],['2026-09-11','Unmatched','Past expected date',360000]] as const){
   const r=run(d,date);expect(r.rows[0]).toMatchObject({status,timing});expect(r.balance).toBe(balance)
  }
 })
 it('preserves signed excesses and credit balances, excluding unrelated payments from aid',()=>{
  const d=confirmed();d.entries[2].amount=170000;d.entries.push({...d.entries[2],id:'P',amount:400000});d.choices.P={method:'unrelated'}
  const r=run(d);expect(r.rows[0]).toMatchObject({remaining:-20000,status:'Needs review'});expect(r.balance).toBe(-210000)
 })
 it('is repeatable, order-independent and does not share scenario state',()=>{
  const d=confirmed(),r=run(d);expect(run(d)).toEqual(r);d.entries.reverse();expect(run(d).balance).toBe(r.balance)
  d.entries.length=0;expect(run().pending).toHaveLength(1);expect(run().records).toHaveLength(3)
 })
 it('round trips the downloadable samples and rejects invalid rows',()=>{
  const csv=(n:string)=>readFileSync('public/samples/'+n+'.csv','utf8')
  const a=csv('awards'),b=csv('statement');expect(importCsv(a,b)).toEqual({errors:[],data:example(scenarios[0])})
  expect(importCsv(a,b.replace('8400','8.400')).errors[0]).toMatch(/Statement row 2/)
  expect(importCsv(a,b.replace('B3','B2')).errors[0]).toContain('Duplicate')
 })
 it('parses exact cents and real calendar dates',()=>{
  expect(usd(parseMoney('$1,101.2'))).toBe('$1,101.20')
  for(const s of ['1e5','5.000','9,00','-6','90071992547409.92']) expect(()=>parseMoney(s)).toThrow()
  expect(validDate('2026-02-29')).toBe(false);expect(validDate('2028-02-29')).toBe(true)
 })
})
