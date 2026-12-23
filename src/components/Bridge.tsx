import {ChartNoAxesCombined,ArrowUpRight} from 'lucide-react'
import {usd} from '../engine/model'
import type {Result} from '../engine/reconcile'
export function Bridge({r,open}:{r:Result;open:(id:string)=>void}){
 let running=0
 const steps:{id:string;label:string;start:number;end:number;delta:number;kind:'charge'|'credit'|'total'|'forecast'}[]=r.records.map(({entry:e,linked})=>{
   const start=running,delta=e.amount*(e.type==='charge'?1:-1);running+=delta
   return {id:e.id,label:linked?.name??(e.type==='credit'?'Unassigned credit':e.description),start,end:running,delta,kind:e.type}
 })
 steps.push({id:'balance',label:'Statement balance',start:0,end:r.balance,delta:r.balance,kind:'total'})
 if(r.charges>0) steps.push({id:'projected',label:'Balance if expected aid posts',start:0,end:r.projected,delta:r.projected,kind:'forecast'})
 const min=Math.min(0,...steps.map(s=>s.end)),max=Math.max(0,...steps.map(s=>s.end)),span=max-min||1
 return <section className="panel bridge"><div className="panel-title"><span className="iconbox"><ChartNoAxesCombined/></span><h2>How your balance adds up</h2></div><div className="chart">{steps.map(s=><button key={s.kind+':'+s.id} onClick={()=>open(s.kind==='total'?'balance':s.kind==='forecast'?'projected':'entry:'+s.id)}><span>{s.label}</span><span className="track"><i className={s.kind} style={{left:100*(Math.min(s.start,s.end)-min)/span+'%',width:100*Math.abs(s.end-s.start)/span+'%'}}/></span><b>{usd(s.delta)}</b></button>)}</div><footer><span><i className="key charge"/>Charges</span><span><i className="key credit"/>Credits</span>{r.charges>0&&<span><i className="key forecast"/>Expected</span>}<span className="chart-help">Select a row for details <ArrowUpRight size={14}/></span></footer></section>
}
