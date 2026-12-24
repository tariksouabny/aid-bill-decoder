import {beforeAll,it,expect} from 'vitest'
import {decodeWorkspace,savedWorkspaces,writeWorkspaces,type Workspace} from '../src/data/workspace'
import {example} from '../src/data/scenarios'
import {reconcile} from '../src/engine/reconcile'
beforeAll(()=>{const values=new Map<string,string>();Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value)},removeItem:(key:string)=>{values.delete(key)},clear:()=>values.clear(),key:(index:number)=>[...values.keys()][index]??null,get length(){return values.size}}})})
function sample():Workspace{return {version:1,name:'My fall bill',term:'Fall 2026',date:'2026-09-15',synthetic:true,data:example('Full award letter')}}
it('saves only on request, restores original decisions and clears the browser copy',()=>{
 const w=sample();w.data.choices.B3={method:'manual',awardId:'A1'}
 expect(savedWorkspaces(localStorage)).toEqual([])
 writeWorkspaces(localStorage,[w])
 const restored=savedWorkspaces(localStorage)[0]
 expect(reconcile(restored.data,restored.term,restored.date).projection).toEqual({status:'available',amount:237906})
 writeWorkspaces(localStorage,[]);expect(savedWorkspaces(localStorage)).toEqual([])
})
it('preserves an optional bill due date and accepts older workspaces',()=>{
 const w=sample();w.dueDate='2026-10-01'
 const restored=decodeWorkspace(JSON.stringify(w));expect(restored.dueDate).toBe('2026-10-01')
 const older={...w};delete older.dueDate
 expect(decodeWorkspace(JSON.stringify(older)).dueDate).toBe('')
})
it('does not pollute object prototypes through workspace choice keys',()=>{
 const w=sample();w.data.choices=JSON.parse('{"__proto__":{"method":"unrelated"}}')
 expect(()=>decodeWorkspace(JSON.stringify(w))).toThrow()
 expect(({} as Record<string,unknown>).polluted).toBeUndefined()
})
it('rejects invalid versions, duplicate IDs, unsafe money and orphan assignments',()=>{
 const w=sample();expect(()=>decodeWorkspace(JSON.stringify({...w,version:4}))).toThrow()
 w.data.choices.unknown={method:'unrelated'};expect(()=>decodeWorkspace(JSON.stringify(w))).toThrow()
 delete w.data.choices.unknown;w.data.entries[0].amount=0.5;expect(()=>decodeWorkspace(JSON.stringify(w))).toThrow()
 w.data.entries[0].amount=1;w.data.entries.push(w.data.entries[0]);expect(()=>decodeWorkspace(JSON.stringify(w))).toThrow()
})
it('preserves the signed reversal discrepancy without treating it as collectible aid',()=>{
 const d=example('Reversed disbursement');d.entries.find(e=>e.id==='B4')!.amount=170000
 const r=reconcile(d,'Fall 2026','2026-09-15')
 expect(r.rows[0]).toMatchObject({remaining:170000,outstanding:0,net:-20000,excessReversal:20000,status:'Needs review'})
 expect(r.projection.status).toBe('pending-review');expect(r.rows[0].reasons.join(' ')).toContain('$200.00')
})
