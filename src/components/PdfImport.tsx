import {useRef,useState} from 'react'
import {readPdf} from '../data/readPdf'
import {checkDuplicates,confirmCandidates,emptyCandidate,type Candidate,type DocType} from '../data/pdfRecords'
import type {Dataset} from '../engine/model'
const samples={award:'award-letter.pdf',statement:'billing-statement.pdf'}
const base=import.meta.env.BASE_URL+'samples/'
export default function PdfImport({apply,manual}:{apply:(d:Dataset,synthetic:boolean)=>void;manual:()=>void}){
 const [files,setFiles]=useState<Partial<Record<DocType,File>>>({}),[rows,setRows]=useState<Candidate[]>([])
 const [busy,wait]=useState(false),[error,fail]=useState(''),[ready,review]=useState(false)
 const active=useRef(false),sampleMode=useRef(false)
 async function extract(sample:boolean){
  if(active.current)return
  active.current=true;wait(true);fail('')
  try{
   const list=await Promise.all((['award','statement'] as const).map(async type=>{
    let file=files[type]
    if(sample){const res=await fetch(base+samples[type]);if(!res.ok)throw Error('Sample PDF unavailable.')
     file=new File([await res.blob()],samples[type],{type:'application/pdf'})}
    return file?readPdf(file,type):[]
   }))
   sampleMode.current=sample;setRows(checkDuplicates(list.flat()));review(true);setFiles({})
  }catch(e){fail(e instanceof Error?e.message:String(e))}finally{active.current=false;wait(false)}
 }
 function change(c:Candidate,patch:Partial<Candidate>){setRows(rows.map(item=>item.key===c.key?{...item,...patch}:item));fail('')}
 function field(c:Candidate,label:string,key:'description'|'amount'|'date'|'ref'|'term'|'fee',type='text'){
  return <label>{label}<input type={type} value={c[key]} onChange={e=>change(c,{[key]:e.target.value})}/></label>
 }
 return <><p>Text-based PDFs only · 12 MB and 30 pages per file. Documents stay in this browser.</p>
 {!ready?<><div className="pdf-drops">{(['award','statement'] as const).map(type=><label key={type} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy)setFiles({...files,[type]:e.dataTransfer.files[0]})}}>
 {type==='award'?'Award letter PDF':'Billing statement PDF'}<input disabled={busy} type="file" accept=".pdf,application/pdf" onChange={e=>setFiles({...files,[type]:e.target.files?.[0]})}/><small>{files[type]?.name||'Drop file here or choose a file'}</small></label>)}</div>
 <div className="actions"><button disabled={busy||!Object.values(files).some(Boolean)} onClick={()=>extract(false)}>Extract records</button><button disabled={busy} onClick={()=>extract(true)}>Try sample PDFs</button></div>
 <p>Download samples: <a href={base+samples.award} download>Award letter</a> · <a href={base+samples.statement} download>Billing statement</a></p></>:<>
 <p><b>Review extracted records</b> · {rows.filter(c=>c.included).length} included. Check each source line before replacing your current records.</p>
 {rows.map(c=><details key={c.key} className="pdf-row"><summary>{c.included?'Included':'Excluded'} · {c.description||'Unnamed entry'} · {c.amount||'Amount unknown'} · {c.reason}</summary>
 <blockquote><small>{c.source} · {c.page?'Page '+c.page:'Manual entry'}</small><p>{c.evidence}</p><small>Extracted: {c.originalAmounts.join(' / ')||'None'} · Suggested: {c.suggested||'Not recognized'}</small></blockquote>
 <label><input type="checkbox" checked={c.included} onChange={e=>change(c,{included:e.target.checked})}/>Include this row</label>
 {field(c,'Description','description')}{field(c,c.document==='award'?'Annual amount':'Amount (positive USD)','amount')}
 <label>Classification<select value={c.kind} onChange={e=>change(c,{kind:e.target.value})}><option value="">Choose classification</option>{(c.document==='award'?['grant','loan','scholarship','work-study','other']:['charge','credit','payment','adjustment']).map(t=><option key={t}>{t}</option>)}</select></label>
 {field(c,'Award reference (optional)','ref')}{field(c,c.document==='award'?'Expected date (optional)':'Posting date','date','date')}
 {c.document==='statement'?field(c,'Academic term','term'):<>{c.kind==='loan'&&field(c,'Loan fee percent (optional)','fee')}{c.allocations.map((a,i)=><div key={i} className="actions">
 <label>Allocation term<input value={a.term} onChange={e=>change(c,{allocations:c.allocations.map((v,j)=>j===i?{...v,term:e.target.value}:v)})}/></label>
 <label>Allocation amount<input value={a.amount} onChange={e=>change(c,{allocations:c.allocations.map((v,j)=>j===i?{...v,amount:e.target.value}:v)})}/></label>
 <button onClick={()=>change(c,{allocations:c.allocations.filter((_,j)=>j!==i)})}>Remove allocation</button></div>)}
 <button onClick={()=>change(c,{allocations:[...c.allocations,{term:'',amount:''}]})}>Add term allocation</button></>}
 </details>)}
 <div className="actions">{(['award','statement'] as const).map(t=><button key={t} onClick={()=>setRows([...rows,emptyCandidate(t)])}>Add {t} row</button>)}</div>
 <button className="primary" onClick={()=>{try{apply(confirmCandidates(rows),sampleMode.current)}catch(e){fail(e instanceof Error?e.message:String(e))}}}>Confirm and replace current records</button></>}
 {busy&&<p role="status">Reading PDF text and reconstructing rows…</p>}{error&&<p role="alert">{error}</p>}<button onClick={manual}>Use manual entry instead</button></>
}
