import {useState} from 'react'
import {ArrowUpRight,BookOpen,CalendarDays,Check,GraduationCap,Layers3,LockKeyhole,Plus,RotateCcw,Scale,Upload} from 'lucide-react'
import {scenarios,example} from './data/scenarios'
import {reconcile,type Result} from './engine/reconcile'
import {diff,sum,usd,validDate,type Dataset} from './engine/model'
import {Dialog,EntryForm,ImportForm,InquiryForm,MatchForm} from './components/Dialogs'
import {Bridge} from './components/Bridge'
const defaultTerm='Fall 2026',defaultDate='2026-09-15',defaultScenario='Full award letter'
const getTerms=(data:Dataset)=>[...new Set([...data.awards.flatMap(a=>a.installments.map(i=>i.term)),...data.entries.map(e=>e.term)])]
function AwardDetails({row,open}:{row:Result['rows'][number];open:(key:string)=>void}){
 return <div className="detail"><h3>{row.award.name} · {row.award.id}</h3><p>Annual amount: <b>{usd(row.award.total)}</b></p>
 {row.award.aidType==='loan'&&<p>Estimated bill credit: {usd(row.grossExpected)} gross − {usd(row.fee)} fee = <b>{usd(row.expected)} net</b>.</p>}
 {row.award.aidType==='work-study'&&<p>Paid as wages for hours worked. Not expected on your bill.</p>}
 {row.award.installments.map(i=><p key={i.id}>{i.id} · {i.term}: {usd(i.amount)} · {i.date||'Undated'}</p>)}<hr/>
 {row.linked.map(r=><button className="source" key={r.entry.id} onClick={()=>open('entry:'+r.entry.id)}>{r.entry.id} · {r.entry.description} · {r.entry.type==='charge'?'reversal':'credit'} {usd(r.entry.amount)} · {r.method} ↗</button>)}
 <p>Expected this term {usd(row.expected)} − posted {usd(row.net)} = <b>{usd(row.remaining)} still expected</b></p><p>{row.status} · {row.timing}</p>{row.reasons.map(s=><p key={s}>{s}</p>)}{row.possible.map(r=><button key={r.entry.id} onClick={()=>open('match:'+r.entry.id)}>Review {r.entry.id} · {r.entry.description}</button>)}</div>
}
function StatementActivity({data,term,r,open}:{data:Dataset;term:string;r:Result;open:(s:string)=>void}){
 const [filter,setFilter]=useState('all'),[order,setOrder]=useState('old')
 const entries=data.entries.filter(e=>e.term===term&&(filter==='all'||e.type===filter)).sort((a,b)=>(order==='old'?1:-1)*a.date.localeCompare(b.date))
 return <section className="panel section" id="transactions"><div className="section-head"><div><span className="eyebrow">STATEMENT RECORDS</span><h2>Statement activity</h2></div><button onClick={()=>open('new')}><Plus/>Add transaction</button></div><div className="filters"><select aria-label="Filter transactions" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All transactions</option><option value="charge">Charges</option><option value="credit">Credits</option></select><select aria-label="Sort transactions" value={order} onChange={e=>setOrder(e.target.value)}><option value="old">Oldest first</option><option value="new">Newest first</option></select></div><div className="scroll"><table><thead><tr>{['Posting date','Description','Type','Amount','Award / decision',''].map(k=><th key={k}>{k}</th>)}</tr></thead><tbody>{entries.map(e=>{
 const m=r.records.find(r=>r.entry.id===e.id)
 return <tr key={e.id}><td>{e.date}</td><td><b>{e.description}</b><small>{e.id}</small></td><td>{e.type}</td><td>{usd(e.amount)}</td><td>{m?<button className="link" onClick={()=>open('match:'+e.id)}>{m.linked?.name??m.method} {m.linked&&'· '+m.method} ↗</button>:'Future posting'}</td><td><button onClick={()=>open('edit:'+e.id)}>Edit</button></td></tr>
 })}</tbody></table></div>{!entries.length&&<p className="empty">No transactions match this view.</p>}</section>
}
export default function App(){
 const [scenario,setScenario]=useState<string>(defaultScenario),[data,setData]=useState(()=>example(defaultScenario)),[original,setOriginal]=useState<Dataset>(),[term,setTerm]=useState(defaultTerm),[date,setDate]=useState(defaultDate)
 const [modal,open]=useState(''),[notice,setNotice]=useState(''),[draft,setDraft]=useState<string|null>(null)
 const r=reconcile(data,term,date),terms=getTerms(data)
 function load(name:string,source?:Dataset){
   const next=source??example(name);setData(next);setScenario(name);setTerm(getTerms(next)[0]??defaultTerm)
   setDate(source?(next.entries.map(e=>e.date).sort().at(-1)??defaultDate):name===scenarios[4]?'2026-09-09':defaultDate);open('');setNotice('Dataset loaded.')
 }
 const [mode,...parts]=modal.split(':'),id=parts.join(':'),entry=data.entries.find(e=>e.id===id),record=r.records.find(m=>m.entry.id===id),row=r.rows.find(a=>a.award.id===id)
 const annualTotal=sum(data.awards.map(a=>a.total)),grossThisTerm=sum(r.rows.map(a=>a.grossExpected))
 const otherTerms=diff(annualTotal,grossThisTerm),loanFees=sum(r.rows.map(a=>a.fee))
 const workStudy=sum(r.rows.filter(a=>a.award.aidType==='work-study').map(a=>a.grossExpected))
 const expectedThisTerm=diff(diff(diff(annualTotal,otherTerms),loanFees),workStudy)
 const stillExpected=sum(r.rows.filter(a=>a.award.aidType!=='work-study').map(a=>a.remaining))
 const stillExpectedLabel=r.pending.length?'Confirm a match to see':usd(stillExpected)
 const matchedCredits=sum(r.records.filter(record=>record.linked&&record.entry.type==='credit').map(record=>record.entry.amount))
 const unmatchedCredits=diff(r.credits,matchedCredits)
 const noPostedCharges=r.charges===0,noBill=noPostedCharges&&r.credits===0
 const nextReview=r.pending[0]
 const details=[['Expected this term',r.expected,'expected'],['Aid already posted',r.net,'net'],['Still expected',stillExpected,'remaining'],['Estimated balance if aid posts',r.projected,'projected']] as const
 const close=()=>open('')
 return <><header className="top"><div className="top-inner"><a className="brand" href="#overview"><span className="brandmark"><Layers3/></span>AidTrace</a><nav><a href="#overview">Overview</a><a href="#awards">Awards</a><a href="#transactions">Statement</a></nav><span className="privacy"><LockKeyhole/>Browser only</span></div></header>
 <main id="overview"><div className="intro"><div><span className="eyebrow"><i/> {scenario==='Imported data'?'IMPORTED RECORDS':'SYNTHETIC DEMO'}</span><h1>Why doesn&apos;t my bill match my aid?</h1></div><button onClick={()=>open('import')}><Upload/>Import data</button></div>
 <div className="answers">
  <section><h2>{r.balance<0?'Credit on your account':noBill?'Your statement':'Your statement says you owe'}</h2><strong>{noBill?'No bill posted for this term yet':usd(Math.abs(r.balance))}</strong>{noPostedCharges&&!noBill?<small>No bill posted for this term yet.</small>:!noBill&&<small>{r.balance<0?'Credits are greater than posted charges.':'Charges less credits already posted.'}</small>}</section>
  <section><h2>Still expected</h2><strong>{stillExpectedLabel}</strong><small>{r.pending.length?'A posted entry needs a match first.':'After aid already posted.'}</small></section>
  <section><h2>What to do next</h2><p>{nextReview?'Confirm which award this statement credit belongs to.':'Ask your aid office about anything still outstanding.'}</p>
   <button className="primary" onClick={()=>nextReview?open('match:'+nextReview.entry.id):open('inquiry')}>{nextReview?'Review match':'Draft question'}</button></section>
 </div>
 <div className="toolbar"><label><GraduationCap/>Academic term<select value={term} onChange={e=>setTerm(e.target.value)}>{[...new Set([...terms,term])].map(t=><option key={t}>{t}</option>)}</select></label><label><CalendarDays/>As of<input aria-label="As of date" type="date" value={date} onChange={e=>{if(validDate(e.target.value))setDate(e.target.value)}}/></label><label className="scenario"><BookOpen/>Try an example<select value={scenario} onChange={e=>load(e.target.value,e.target.value==='Imported data'?original:undefined)}>{[...scenarios,...(original?['Imported data']:[])].map(s=><option key={s}>{s}</option>)}</select></label><button aria-label="Reset current example" onClick={()=>load(scenario,scenario==='Imported data'?original:undefined)}><RotateCcw/>Reset</button></div>
 <section className="panel breakdown"><h2>Award letter vs. this bill</h2><div className="breakdown-math">
  <span>Annual total <b>{usd(annualTotal)}</b></span><span>− Later terms <b>{usd(otherTerms)}</b></span>
  <span>− Loan fees <b>{usd(loanFees)}</b></span><span>− Work-study <b>{usd(workStudy)}</b></span>
  <strong>= Expected this term <b>{usd(expectedThisTerm)}</b></strong>
 </div><div className="breakdown-totals"><span>Matched credits <b>{usd(matchedCredits)}</b></span><span>On your bill, not yet matched <b>{usd(unmatchedCredits)}</b></span><span>Statement credits <b>{usd(r.credits)}</b></span><span>Still expected <b>{stillExpectedLabel}</b></span></div>
 {r.pending.length>0&&<small>Still expected includes aid that needs a match; it is excluded from the estimate below until confirmed.</small>}</section>
 <div className="summary"><Bridge r={r} open={open}/></div>

 <section className="panel section" id="awards"><div className="section-head"><div><h2>Your awards</h2></div></div><div className="scroll"><table><thead><tr>{['Award','Expected this term','Posted','Still expected','Expected date','Status',''].map(s=><th key={s}>{s}</th>)}</tr></thead><tbody>{r.rows.map(a=><tr key={a.award.id}><td><b>{a.award.name}</b><small>{a.award.id} · {a.award.aidType}</small></td><td>{usd(a.expected)}{a.award.aidType==='loan'&&<small>Estimate · gross {usd(a.grossExpected)} − fee {usd(a.fee)}</small>}</td><td>{usd(a.net)}</td><td>{usd(a.remaining)}</td><td>{a.due||'Unknown'}</td><td><span className={'badge '+(a.reasons.length?'warn':'')}>{a.status==='Posted'&&<Check/>}{a.status}</span>{a.award.aidType==='work-study'?<small>Paid as wages for hours worked. Not expected on your bill.</small>:a.status!=='Posted'&&<small>{a.timing}</small>}</td><td><button aria-label={'Explain '+a.award.name} onClick={()=>open('award:'+a.award.id)}>Details <ArrowUpRight/></button></td></tr>)}</tbody></table></div>{!r.rows.length&&<p className="empty">No scheduled awards for this term.</p>}</section>
 <StatementActivity data={data} term={term} r={r} open={open}/><footer className="disclaimer"><Scale/>This tool is for informational purposes only. It is not an official university bill or financial aid determination.</footer><span className="sr-only" role="status">{notice}</span></main>
 {modal&&<Dialog key={modal} close={close} title={mode==='match'?'Review statement match':mode==='award'?'Award details':mode==='import'?'Import financial records':mode==='inquiry'?'Draft a question':mode==='new'?'Add transaction':mode==='edit'?'Edit transaction':'Explain this amount'}>
 {mode==='match'&&record&&<MatchForm row={record} awards={r.rows} save={choice=>{setData({...data,choices:{...data.choices,[id]:choice}});setNotice('Matching decision updated.');close()}}/>}
 {mode==='award'&&row&&<AwardDetails row={row} open={open}/>}
 {(mode==='edit'||mode==='new')&&<EntryForm entry={entry??{id:crypto.randomUUID(),term,date,description:'',type:'credit',amount:0,awardId:''}} data={data} save={d=>{setData(d);close()}} remove={entry?()=>{const choices={...data.choices};delete choices[id];setData({...data,entries:data.entries.filter(e=>e.id!==id),choices});close()}:undefined}/>}
 {mode==='entry'&&entry&&<><h3>{entry.description}</h3><p>{entry.id} · {entry.term} · {entry.date}</p><p>{entry.type}: {usd(entry.amount)} · {record?.linked?.name??'No linked award'} · {record?.method}</p><button onClick={()=>open('match:'+id)}>Review decision</button></>}
 {mode==='import'&&<ImportForm apply={d=>{setOriginal(d);load('Imported data',d)}}/>}
 {mode==='inquiry'&&<InquiryForm r={r} term={term} date={date} draft={draft} setDraft={setDraft}/>}
 {['balance','expected','net','remaining','projected'].includes(mode)&&!(mode==='projected'&&noPostedCharges)&&<><h3>{details.find(t=>t[2]===mode)?.[0]??'Statement balance'}</h3><p>{term} · As of {date}</p>
 {(mode==='balance'||mode==='projected')&&<><p>Posted charges {usd(r.charges)} − posted credits {usd(r.credits)} = {usd(r.balance)}.</p>{r.records.map(({entry:e})=><button className="source" key={e.id} onClick={()=>open('entry:'+e.id)}>{e.id} · {e.description} · {e.type} {usd(e.amount)} ↗</button>)}</>}
 {mode==='projected'&&<p>Statement balance {usd(r.balance)} − confirmed remaining aid {usd(r.remaining)} = {usd(r.projected)} if those funds post. This is not guaranteed.</p>}
 {mode!=='balance'&&<><p>Expected aid later: {usd(r.future)}. Awards needing review: {r.review.length}. Amounts under review are not included in this estimate.</p>{r.rows.map(a=><AwardDetails key={a.award.id} row={a} open={open}/>)}</>}</>}
 </Dialog>}</>
}
