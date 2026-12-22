import {useEffect,useRef,useState,type ReactNode} from 'react'
import {X,Copy,RefreshCw,Upload} from 'lucide-react'
import {diff,editEntry,loanFee,parseMoney,sum,usd,validDate,type Dataset,type Entry,type Choice} from '../engine/model'
import {inquiry,type Result} from '../engine/reconcile'
import {importCsv} from '../data/import'

export function Dialog({title,children,close}:{title:string;children:ReactNode;close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{const node=ref.current
   node?.showModal();return ()=>node?.close()
 },[])
 return <dialog ref={ref} onCancel={close} onKeyDown={event=>{
   if(event.key==='Escape'){event.preventDefault();close()}
 }} aria-labelledby="dialog-title"><header><h2 id="dialog-title">{title}</h2><button onClick={close} aria-label="Close"><X size={18}/></button></header>{children}</dialog>
}
export function MatchForm({row,awards,save}:{row:Result['records'][number];awards:Result['rows'];save:(c:Choice)=>void}){
 const candidates=row.candidates.map(c=>c.award).filter(a=>a.aidType!=='work-study')
 const [id,set]=useState(row.linked?.id??candidates[0]?.id??'')
 const e=row.entry
 const ordered=[...candidates,...awards.filter(a=>a.award.aidType!=='work-study'&&a.schedule.length&&!candidates.some(c=>c.id===a.award.id)).map(a=>a.award)]
 return <><div className="match-record"><small>{e.id} · {e.date} · {e.term}</small><h3>{e.description}</h3><strong>{usd(e.amount)} {e.type}</strong><small>Statement ID: {e.awardId||'None'} · {row.method}</small></div>
 <fieldset className="choices"><legend>Which award does this entry belong to?</legend>
 {ordered.map(a=><label key={a.id}><input type="radio" name="award-choice" checked={id===a.id} onChange={()=>set(a.id)}/><span><b>{a.name}</b><small>{a.installments.filter(i=>i.term===e.term).map(i=>{const fee=a.aidType==='loan'?loanFee(i.amount,a.feePercent):0;const net=diff(i.amount,fee);return (a.aidType==='loan'?'Estimated net '+usd(net)+' (gross '+usd(i.amount)+' − fee '+usd(fee)+')':usd(i.amount)+' expected')+' '+(i.date||'on an unknown date')}).join('; ')}</small><small>{row.candidates.find(c=>c.award.id===a.id)?.shared.join(', ')||'No suggested match'}</small></span></label>)}</fieldset>
 <p className="match-note">Matching explains the credit or charge. It does not change your bill.</p><div className="actions"><button className="primary" disabled={!id} onClick={()=>save({method:row.candidates.some(c=>c.award.id===id)?'suggestion':'manual',awardId:id})}>Confirm match</button><button onClick={()=>save({method:'unrelated'})}>Mark unrelated</button>{row.method!=='unresolved'&&<button onClick={()=>save({method:'unresolved'})}>Remove assignment</button>}</div></>
}
export function EntryForm({entry,data,save,remove}:{entry:Entry;data:Dataset;save:(d:Dataset)=>void;remove?:()=>void}){
 const [e,set]=useState(entry),[amount,setAmount]=useState(entry.amount?usd(entry.amount).replace(/[$,]/g,''):''),[error,fail]=useState('')
 return <form onSubmit={event=>{event.preventDefault();try{
   const cents=parseMoney(amount)
   if(!cents||!validDate(e.date)||!e.description.trim()||!e.term.trim())throw Error('Enter a positive amount, a valid date, a term and a description.')
   const next=editEntry(data,{...e,term:e.term.trim(),description:e.description.trim(),amount:cents})
   sum([...next.entries.map(t=>t.amount),...next.awards.flatMap(a=>a.installments.map(i=>i.amount))]);save(next)
 }catch(err){fail(String(err))}}}>
 {(['description','term','date'] as const).map(k=><label key={k}>{k}<input required type={k==='date'?'date':'text'} value={e[k]} onChange={v=>set({...e,[k]:v.target.value})}/></label>)}
 <label>Type<select value={e.type} onChange={v=>set({...e,type:v.target.value==='charge'?'charge':'credit'})}><option>credit</option><option>charge</option></select></label>
 <label>Amount (USD)<input required inputMode="decimal" value={amount} onChange={v=>setAmount(v.target.value)}/></label>
 <label>Statement award ID (optional)<input value={e.awardId} onChange={v=>set({...e,awardId:v.target.value.trim()})}/></label>
 {error&&<p role="alert">{error}</p>}<div className="actions"><button className="primary">Save transaction</button>{remove&&<button type="button" onClick={remove}>Remove transaction</button>}</div></form>
}
export function InquiryForm({r,term,date,draft,setDraft}:{r:Result;term:string;date:string;draft:string|null;setDraft:(v:string|null)=>void}){
 const [feedback,set]=useState(''),message=draft??inquiry(r,term,date)
 return <><label>Editable inquiry<textarea rows={14} value={message} onChange={e=>setDraft(e.target.value)}/></label><div className="actions"><button className="primary" onClick={async()=>{try{await navigator.clipboard.writeText(message);set('Copied to clipboard.')}catch{set('Select the message and copy it manually.')}}}><Copy/>Copy message</button><button onClick={()=>{setDraft(null);set('Regenerated from current records.')}}><RefreshCw/>Regenerate</button></div><p role="status">{feedback}</p></>
}
export function ImportForm({apply}:{apply:(d:Dataset)=>void}){
 const revision=useRef(0)
 const [awards,setAwards]=useState<File>(),[statement,setStatement]=useState<File>(),[preview,setPreview]=useState<ReturnType<typeof importCsv>>(),[error,setError]=useState('')
 return <><p>Replace both datasets together. Files are processed only in this browser.</p><p><a href={import.meta.env.BASE_URL+"samples/awards.csv"} download>Download awards CSV</a> · <a href={import.meta.env.BASE_URL+"samples/statement.csv"} download>Download statement CSV</a></p>
 <label>Awards CSV<input type="file" accept=".csv" onChange={e=>{revision.current++;setAwards(e.target.files?.[0]);setPreview(undefined)}}/></label><label>Statement CSV<input type="file" accept=".csv" onChange={e=>{revision.current++;setStatement(e.target.files?.[0]);setPreview(undefined)}}/></label>
 <button disabled={!awards||!statement} onClick={async()=>{
   if(!awards||!statement)return
   const selected=++revision.current
   setPreview(undefined);setError('')
   try {
     const files=await Promise.all([awards.text(),statement.text()])
     if(selected===revision.current)setPreview(importCsv(files[0],files[1]))
   } catch {
     if(selected===revision.current)setError('Could not read these files.')
   }
 }}><Upload/>Preview import</button>
 {error&&<p role="alert">{error}</p>}{preview&&<div className="detail">{preview.errors.length?<ul role="alert">{preview.errors.map((e,i)=><li key={i}>{e}</li>)}</ul>:<><h3>{preview.data.awards.length} awards · {preview.data.entries.length} transactions</h3>{preview.data.awards.map(a=><p key={a.id}>{a.id} · {a.name} · {usd(a.total)}</p>)}{preview.data.entries.map(e=><p key={e.id}>{e.id} · {e.date} · {e.description} · {e.type} {usd(e.amount)}</p>)}<button className="primary" onClick={()=>apply(preview.data)}>Confirm import</button></>}</div>}</>
}
