import {useState} from 'react'
import {nextRef,displayDate,usd,parseMoney,sum,validDate,type Dataset,type AidType,type Entry,type Award} from '../engine/model'
const uid=():string=>crypto.randomUUID()
const transaction=(date:string,displayRef='T1')=>({id:uid(),displayRef,description:'',date,amount:'',kind:'Aid credit',awardId:''})
const award=(displayRef='A1')=>({key:uid(),displayRef,id:'',name:'',type:'grant',annual:'',allocation:'',date:'',fee:'',feeMode:'Fee amount',unknown:false})
const localToday=()=>{const today=new Date();return `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`}
export const newForm=(...demoDefaults:[term:string,date:string])=>{void demoDefaults;const date=localToday();return {term:'',date,charges:[{...transaction(date),description:'Tuition'}],awards:[award()],credits:[] as ReturnType<typeof transaction>[]}}
export type FormData=ReturnType<typeof newForm>
// Reopen the wizard from the ledger, not from an obsolete copy of the original transactions.
export function resumeForm(saved:FormData,data:Dataset,date:string):FormData {
 const old=new Map([...saved.charges,...saved.credits].map(t=>[t.id,t]))
 const charges:FormData['charges']=[], credits:FormData['credits']=[]
 for(const e of data.entries.filter(e=>e.term===saved.term.trim())){
   const choice=Object.hasOwn(data.choices,e.id)?data.choices[e.id]:undefined
   const link=choice?('awardId' in choice?choice.awardId:''):e.awardId
   const kind=e.type==='charge'?'Reversal':choice?.method==='unrelated'?'Other payment':'Aid credit'
   const previous=old.get(e.id)
   const t={id:e.id,displayRef:e.displayRef??e.id,description:e.description,amount:usd(e.amount).replace(/[$,]/g,''),date:e.date,kind,awardId:link}
   if(previous?.kind.includes('payment') && choice?.method==='unrelated')t.kind=previous.kind
   if(e.type==='charge'&&!link&&!saved.credits.some(c=>c.id===e.id))charges.push(t)
   else credits.push(t)
 }
 return {...saved,date,charges,credits}
}
function checkDate(s:string){if(!validDate(s))throw Error('Enter a valid calendar date.');return s}
function required(s:string,label:string){if(!s.trim())throw Error(label+' is required.');return s.trim()}
export function manualDataset(f:FormData):Dataset {
 const term=required(f.term,'Academic term');checkDate(f.date)
 const choices:Dataset['choices']={}
 const awards:Award[]=f.awards.map((a,index)=>{
   const total=parseMoney(a.annual), amount=a.unknown?0:parseMoney(a.allocation),id=a.id.trim()||a.key
   if(amount>total)throw Error('Term allocation exceeds annual amount for '+a.name)
   const input=a.fee && a.type==='loan'?parseMoney(a.fee):0
   if(input>amount)throw Error('Loan fee or net amount exceeds allocation.')
   const feeCents=a.type==='loan' && a.feeMode==='Known net amount' && a.fee?amount-input:input
   return {id,displayRef:a.id.trim()||a.displayRef,name:required(a.name,'Award name'),aidType:a.type as AidType,total,partialSchedule:true,installments:a.unknown?[]:[{id:a.key,displayRef:'I'+(index+1),term,amount,date:a.date&&checkDate(a.date),feeCents}]}
 })
 if(new Set(awards.map(a=>a.id)).size!==awards.length)throw Error('Award identifiers must be unique.')
 function entry(t:ReturnType<typeof transaction>,charge:boolean):Entry{
   const amount=parseMoney(t.amount)
   if(!amount)throw Error('Transaction amounts must be positive.')
   const payment=['Personal payment','Family payment','Other payment'].includes(t.kind)
   if(!charge && payment)choices[t.id]={method:'unrelated'}
   const linked=!payment&&!charge&&t.awardId?awards.find(a=>a.id===t.awardId):undefined
   if(!charge&&!payment&&t.awardId&&!linked)throw Error('Select an existing award or remove the link.')
   return {id:t.id,displayRef:t.displayRef,term,description:required(t.description,'Transaction description'),amount,date:checkDate(t.date),type:charge||t.kind==='Reversal'?'charge':'credit',awardId:linked?.id??''}
 }
 const entries=[...f.charges.map(t=>entry(t,true)),...f.credits.map(t=>entry(t,false))]
 if(!entries.length&&!awards.length)throw Error('Enter an award or a statement record.')
 sum([...awards.flatMap(a=>[a.total,...a.installments.map(i=>i.amount)]),...entries.map(t=>t.amount)])
 return {awards,entries,choices}
}
export function ManualEntry({initial,apply}:{initial:FormData;apply:(d:Dataset,f:FormData)=>void}){
 const [f,set]=useState(initial),[step,go]=useState(0),[error,fail]=useState('')
 const titles=['Academic information','Charges','Financial aid','Payments and credits','Review your records']
 const change=<K extends keyof FormData>(key:K,value:FormData[K])=>set({...f,[key]:value})
 function field(label:string,value:string,update:(s:string)=>void,type='text'){return <label>{label}<input type={type} value={value} onChange={e=>update(e.target.value)}/></label>}
 function transactions(key:'credits'|'charges'){
  return <>{f[key].map((t,i)=>{
   const update=(k:keyof typeof t,v:string)=>change(key,f[key].map((r,j)=>j===i?{...r,[k]:v}:r))
   return <fieldset key={t.id}><legend>{key==='charges'?'Charge':'Statement entry'} {i+1}</legend>{key==='credits'&&<label>Kind<select value={t.kind} onChange={e=>update('kind',e.target.value)}>{['Aid credit','Personal payment','Family payment','Outside scholarship','Other payment','Other credit','Reversal'].map(k=><option key={k}>{k}</option>)}</select></label>}
   {field('Description',t.description,v=>update('description',v))}{field('Amount (USD)',t.amount,v=>update('amount',v))}{field('Posting date',t.date,v=>update('date',v),'date')}
   {key==='credits'&&!t.kind.includes('payment')&&<label>Linked award<select value={t.awardId} onChange={e=>update('awardId',e.target.value)}><option value="">Not linked</option>{f.awards.filter(a=>a.type!=='work-study'&&!a.unknown).map(a=><option key={a.key} value={a.id.trim()||a.key}>{a.name}</option>)}</select></label>}
   <button onClick={()=>change(key,f[key].filter(x=>x!==t))}>Remove entry</button></fieldset>
  })}<button onClick={()=>change(key,[...f[key],transaction(f.date,nextRef('T',[...f.charges,...f.credits]))])}>Add {key==='charges'?'charge':'payment or credit'}</button></>
 }
 return <><p>Step {step+1} of 5</p><h3>{titles[step]}</h3>{step===0&&<>{field('Academic term',f.term,v=>change('term',v))}{field('As-of date',f.date,v=>change('date',v),'date')}</>}
 {step===1&&<><p>Enter tuition, housing, fees or one combined charge. Remove the row if no bill is available.</p>{transactions('charges')}</>}
 {step===2&&<>{f.awards.map((a,i)=>{
 const update=(k:keyof typeof a,v:string|boolean)=>change('awards',f.awards.map((r,j)=>i===j?{...r,[k]:v}:r))
 return <fieldset key={a.key}><legend>Award {i+1}</legend>{field('Award name',a.name,v=>update('name',v))}{field('Award identifier (optional)',a.id,v=>update('id',v))}
 <label>Award type<select value={a.type} onChange={e=>update('type',e.target.value)}>{['grant','scholarship','loan','work-study','other'].map(t=><option key={t}>{t}</option>)}</select></label>
 {field('Annual or total amount',a.annual,v=>update('annual',v))}<label><input type="checkbox" checked={a.unknown} onChange={e=>update('unknown',e.target.checked)}/>Term allocation unknown</label>
 {!a.unknown&&<>{field('Selected-term amount',a.allocation,v=>update('allocation',v))}<button onClick={()=>{try{const cents=parseMoney(a.annual);if(cents%2)throw Error('Enter the term amount explicitly: the total cannot split equally into cents.');update('allocation',usd(cents/2).replace(/[$,]/g,''));fail('')}catch(e){fail(String(e))}}}>Use an equal two-term split</button></>}
 {field('Expected date (optional)',a.date,v=>update('date',v),'date')}
 {a.type==='loan'&&!a.unknown&&<><label>Loan adjustment<select value={a.feeMode} onChange={e=>update('feeMode',e.target.value)}><option>Fee amount</option><option>Known net amount</option></select></label>{field(a.feeMode+' (USD)',a.fee,v=>update('fee',v))}</>}
 {a.type==='work-study'&&<p>Work-study is paid as wages, not automatically credited to your bill.</p>}
 <button onClick={()=>change('awards',f.awards.filter(x=>x!==a))}>Remove award</button></fieldset>})}<button onClick={()=>change('awards',[...f.awards,award(nextRef('A',f.awards))])}>Add award</button></>}
 {step===3&&transactions('credits')}{step===4&&<div className="detail"><p>{f.term} · {displayDate(f.date)}</p>{f.awards.map(a=><p key={a.key}>{a.name}: {usd(parseMoney(a.annual))} annual · {a.unknown?'Allocation unknown':usd(parseMoney(a.allocation))+' this term'}</p>)}{[...f.charges,...f.credits].map(t=><p key={t.id}>{displayDate(t.date)} · {t.description}: {usd(parseMoney(t.amount))}</p>)}</div>}
 {error&&<p role="alert">{error}</p>}<div className="actions">{step>0&&<button onClick={()=>{fail('');go(step-1)}}>Back</button>}<button className="primary" onClick={()=>{try{if(step===4)apply(manualDataset(f),f)
 else {
   required(f.term,'Academic term');checkDate(f.date)
   if(step===1 && f.charges.length)manualDataset({...f,credits:[],awards:[]})
   if(step===2 && f.awards.length)manualDataset({...f,credits:[],charges:[]})
   if(step===3)manualDataset(f)
   go(step+1)
 }
 fail('')}catch(e){fail(e instanceof Error?e.message:String(e))}}}>{step===4?'Analyze my bill':'Continue'}</button></div></>
}
