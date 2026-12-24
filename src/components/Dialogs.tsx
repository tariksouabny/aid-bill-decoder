import {useEffect,useRef,useState,type ReactNode} from 'react'
import {X,Copy,RefreshCw,Upload} from 'lucide-react'
import {refOf,displayDate,editEntry,parseMoney,sum,usd,validDate,type Dataset,type Entry,type Choice} from '../engine/model'
import {decisionLabel,inquiry,type Result} from '../engine/reconcile'
import {CSV_MAX_BYTES,CSV_MAX_ROWS,importCsv} from '../data/import'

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
 const [warning,warn]=useState(false)
 const e=row.entry
 function impact(awardId:string){
   const award=awards.find(a=>a.award.id===awardId)
   if(!award)return
   const delta=e.type==='credit'?e.amount:-e.amount
   const before=award.net-(row.linked?.id===awardId?delta:0)
   return {award,before,after:before+delta,excess:Math.max(0,before+delta-award.expected)}
 }
 const selected=impact(id)
 const confirm=()=>save({method:row.candidates.some(c=>c.award.id===id)?'suggestion':'manual',awardId:id})

 const ordered=[...candidates,...awards.filter(a=>a.award.aidType!=='work-study'&&a.schedule.length&&!candidates.some(c=>c.id===a.award.id)).map(a=>a.award)]
 return <><div className="match-record"><small>{refOf(e)} · {displayDate(e.date)} · {e.term}</small><h3>{e.description}</h3><strong>{usd(e.amount)} {e.type}</strong><small>Statement ID: {awards.find(a=>a.award.id===e.awardId)?.award.displayRef||e.awardId||'None'} · {decisionLabel(row.method)}</small></div>
 <fieldset className="choices"><legend>Which award does this entry belong to?</legend>
 {ordered.map(a=>{
   const info=impact(a.id)
   if(!info)return null
   const {award,before,after}=info, candidate=row.candidates.find(c=>c.award.id===a.id)
   return <label key={a.id}><input type="radio" name="award-choice" checked={id===a.id} onChange={()=>{set(a.id);warn(false)}}/><span><b>{a.name}</b>
   <small>{a.aidType==='loan'?'Estimated net ':'Expected '}{usd(award.expected)} · {displayDate(award.due)} · {award.status}</small>
   <small>Already posted {usd(before)} · Remaining {usd(Math.max(0,award.expected-before))} · After match {usd(after)}</small>
   <small>{candidate?(candidate.score===1?'Description matches the award name.':'Description shares these words: '+candidate.shared.join(', ')):'Manual selection; no name match.'}</small></span></label>})}</fieldset>
 <p className="match-note">Matching explains the credit or charge. It does not change your bill.</p><div className="actions">{warning&&selected?<section role="alert"><p>This assignment would put {selected.award.award.name} {usd(selected.excess)} above its allocation.</p><button onClick={()=>warn(false)}>Review another award</button><button onClick={event=>event.currentTarget.closest('dialog')?.querySelector<HTMLButtonElement>('button[aria-label="Close"]')?.click()}>Cancel</button><button onClick={confirm}>Confirm assignment anyway</button></section>:<button className="primary" disabled={!id} onClick={()=>selected?.excess?warn(true):confirm()}>Confirm match</button>}<button onClick={()=>save({method:'unrelated'})}>Mark unrelated</button>{row.method!=='unresolved'&&<button onClick={()=>save({method:'unresolved'})}>Remove assignment</button>}</div></>
}
export function EntryForm({entry,data,save,remove}:{entry:Entry;data:Dataset;save:(d:Dataset)=>void;remove?:()=>void}){
 const [payment,setPayment]=useState(Object.hasOwn(data.choices,entry.id)&&data.choices[entry.id].method==='unrelated')
 const [e,set]=useState(entry),[amount,setAmount]=useState(entry.amount?usd(entry.amount).replace(/[$,]/g,''):''),[error,fail]=useState('')
 return <form onSubmit={event=>{event.preventDefault();try{
   const cents=parseMoney(amount)
   if(!cents||!validDate(e.date)||!e.description.trim()||!e.term.trim())throw Error('Enter a positive amount, a valid date, a term and a description.')
   const next=editEntry(data,{...e,term:e.term.trim(),description:e.description.trim(),amount:cents})
   if(payment&&e.type==='credit')next.choices[e.id]={method:'unrelated'}
   else if(next.choices[e.id]?.method==='unrelated')delete next.choices[e.id]
   sum([...next.entries.map(t=>t.amount),...next.awards.flatMap(a=>a.installments.map(i=>i.amount))]);save(next)
 }catch(err){fail(String(err))}}}>
 {(['description','term','date'] as const).map(k=><label key={k}>{k}<input required type={k==='date'?'date':'text'} value={e[k]} onChange={v=>set({...e,[k]:v.target.value})}/></label>)}
 <label>Type<select value={e.type} onChange={v=>set({...e,type:v.target.value==='charge'?'charge':'credit'})}><option>credit</option><option>charge</option></select></label>
 <label>Amount (USD)<input required inputMode="decimal" value={amount} onChange={v=>setAmount(v.target.value)}/></label>
 {e.type==='credit'&&<label><input type="checkbox" checked={payment} onChange={ev=>setPayment(ev.target.checked)}/>Personal, family or other unrelated payment</label>}
 <label>Statement award ID (optional)<input value={data.awards.find(a=>a.id===e.awardId)?.displayRef??e.awardId} onChange={v=>set({...e,awardId:data.awards.find(a=>refOf(a)===v.target.value.trim())?.id??v.target.value.trim()})}/></label>
 {error&&<p role="alert">{error}</p>}<div className="actions"><button className="primary">Save transaction</button>{remove&&<button type="button" onClick={remove}>Remove transaction</button>}</div></form>
}
export function InquiryForm({r,term,date,dueDate,draft,setDraft,stale}:{stale:boolean;r:Result;term:string;date:string;dueDate:string;draft:string|null;setDraft:(v:string|null)=>void}){
 const [feedback,set]=useState(''),base=draft??inquiry(r,term,date)
 const protection=dueDate&&r.pending.length?` Please confirm whether the pending aid protects against late fees or billing holds, particularly because the bill is due ${displayDate(dueDate)}.`:''
 const message=base?base+protection:''
 if(!message && draft===null)return <p>There are no current award questions to send.</p>
 return <>{stale&&<p role="status">Records have changed since this draft was edited. Regenerate to use current figures.</p>}<label>Editable inquiry<textarea rows={14} value={message} onChange={e=>setDraft(e.target.value)}/></label><div className="actions"><button className="primary" onClick={async()=>{try{await navigator.clipboard.writeText(message);set('Copied to clipboard.')}catch{set('Select the message and copy it manually.')}}}><Copy/>Copy message</button><button onClick={()=>{setDraft(null);set('Regenerated from current records.')}}><RefreshCw/>Regenerate</button></div><p role="status">{feedback}</p></>
}
export function ImportForm({apply}:{apply:(d:Dataset,term:string,date:string)=>void}){
 const revision=useRef(0)
 const [term,chooseTerm]=useState(''),[date,chooseDate]=useState('')
 const [awards,setAwards]=useState<File>(),[statement,setStatement]=useState<File>(),[preview,setPreview]=useState<ReturnType<typeof importCsv>>(),[error,setError]=useState('')
 return <><p>Replace both datasets together. Files are processed only in this browser.</p><p><a href={import.meta.env.BASE_URL+"samples/awards.csv"} download>Download awards CSV</a> · <a href={import.meta.env.BASE_URL+"samples/statement.csv"} download>Download statement CSV</a></p>
 <details><summary>CSV column reference</summary><p>Awards: installment_id, award_id, award_name, total_award_amount, term, expected_amount, expected_date; optional aid_type and fee_percent.</p><p>Statement: transaction_id, term, posting_date, description, type, amount, award_id. Use ISO dates and positive dollar amounts.</p></details><label>Awards CSV<input type="file" accept=".csv" onChange={e=>{revision.current++;setAwards(e.target.files?.[0]);setPreview(undefined)}}/></label><label>Statement CSV<input type="file" accept=".csv" onChange={e=>{revision.current++;setStatement(e.target.files?.[0]);setPreview(undefined)}}/></label>
 <button disabled={!awards||!statement} onClick={async()=>{
   if(!awards||!statement)return
   const selected=++revision.current
   setPreview(undefined);setError('')
   try {
     if(awards.size>CSV_MAX_BYTES||statement.size>CSV_MAX_BYTES)throw Error('Each CSV must be 2 MB or smaller.')
   const files=await Promise.all([awards.text(),statement.text()])
   if(files.some(text=>text.split(/\r?\n/).length>CSV_MAX_ROWS))throw Error('Each CSV is limited to 10,000 rows.')
     if(selected===revision.current){
       const parsed=importCsv(files[0],files[1]);setPreview(parsed)
       chooseTerm(parsed.data.awards.flatMap(a=>a.installments)[0]?.term??parsed.data.entries[0]?.term??'')
       chooseDate(parsed.data.entries.map(e=>e.date).sort().at(-1)??'')
     }
   } catch {
     if(selected===revision.current)setError('Could not read these files.')
   }
 }}><Upload/>Preview import</button>
 {error&&<p role="alert">{error}</p>}{preview&&<div className="detail">{preview.errors.length?<ul role="alert">{preview.errors.map((e,i)=><li key={i}>{e}</li>)}</ul>:<><h3>{preview.data.awards.length} awards · {preview.data.entries.length} transactions</h3>{preview.data.awards.map(a=><p key={a.id}>{a.id} · {a.name} · {usd(a.total)}</p>)}{preview.data.entries.map(e=><p key={e.id}>{e.id} · {e.date} · {e.description} · {e.type} {usd(e.amount)}</p>)}<label>Selected academic term<input value={term} onChange={e=>chooseTerm(e.target.value)}/></label><label>As-of date (defaults to the latest posting)<input type="date" value={date} onChange={e=>chooseDate(e.target.value)}/></label><button className="primary" disabled={!term.trim()||!validDate(date)} onClick={()=>apply(preview.data,term.trim(),date)}>Confirm import</button></>}</div>}</>
}
