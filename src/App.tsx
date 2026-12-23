import {lazy,Suspense,useEffect,useState} from 'react'
import {ArrowUpRight,BookOpen,CalendarDays,Check,GraduationCap,Layers3,LockKeyhole,Plus,RotateCcw,Scale,Upload} from 'lucide-react'
import {scenarios,example} from './data/scenarios'
import {decisionLabel,inquiry,reconcile,type Result} from './engine/reconcile'
import {refOf,nextRef,displayDate,usd,validDate,type Dataset} from './engine/model'
import {Dialog,EntryForm,ImportForm,InquiryForm,MatchForm} from './components/Dialogs'
import {Bridge} from './components/Bridge'
import {nextAction} from './engine/guidance'
import {ManualEntry,newForm,resumeForm,type FormData} from './components/ManualEntry'
import {BillSummary} from './components/BillSummary'
import {Tour} from './components/Tour'
import {Workspaces} from './components/Workspaces'
import {WORKSPACE_STORAGE_KEY,type Workspace} from './data/workspace'
const PdfImport=lazy(()=>import('./components/PdfImport'))
const defaultTerm='Fall 2026',defaultDate='2026-09-15',defaultScenario='Full award letter'
const getTerms=(data:Dataset)=>[...new Set([...data.awards.flatMap(a=>a.installments.map(i=>i.term)),...data.entries.map(e=>e.term)])]
function AwardDetails({row,open}:{row:Result['rows'][number];open:(key:string)=>void}){
 return <div className="detail"><h3>{row.award.name} · {refOf(row.award)}</h3><p>Annual amount: <b>{usd(row.award.total)}</b></p>
 {row.award.aidType==='loan'&&<p>Estimated bill credit: {usd(row.grossExpected)} gross − {usd(row.fee)} fee = <b>{usd(row.expected)} net</b>.</p>}
 {row.award.aidType==='work-study'&&<p>Paid as wages for hours worked. Not expected on your bill.</p>}
 {row.award.installments.map(i=><p key={i.id}>{refOf(i)} · {i.term}: {usd(i.amount)} · {displayDate(i.date)}</p>)}<hr/>
 {row.linked.map(r=><button className="source" key={r.entry.id} onClick={()=>open('entry:'+r.entry.id)}>{refOf(r.entry)} · {r.entry.description} · {r.entry.type==='charge'?'reversal':'credit'} {usd(r.entry.amount)} · {decisionLabel(r.method)} ↗</button>)}
 <p>Expected this term {usd(row.expected)} · Net posted {usd(row.net)} · <b>{row.excessReversal?'Outstanding aid pending review':row.excess?usd(row.excess)+' excess credit':usd(row.outstanding)+' outstanding'}</b></p><p>{row.status} · {row.timing}</p>{row.reasons.map(s=><p key={s}>{s}</p>)}{row.possible.map(r=><button key={r.entry.id} onClick={()=>open('match:'+r.entry.id)}>Review {refOf(r.entry)} · {r.entry.description}</button>)}</div>
}
function StatementActivity({data,term,r,open}:{data:Dataset;term:string;r:Result;open:(s:string)=>void}){
 const [filter,setFilter]=useState('all'),[order,setOrder]=useState('old')
 const entries=data.entries.filter(e=>e.term===term&&(filter==='all'||e.type===filter)).sort((a,b)=>(order==='old'?1:-1)*a.date.localeCompare(b.date))
 return <section className="panel section" id="transactions"><div className="section-head"><div><span className="eyebrow">STATEMENT RECORDS</span><h2>Statement activity</h2></div><button onClick={()=>open('new')}><Plus/>Add transaction</button></div><div className="filters"><select aria-label="Filter transactions" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All transactions</option><option value="charge">Charges</option><option value="credit">Credits</option></select><select aria-label="Sort transactions" value={order} onChange={e=>setOrder(e.target.value)}><option value="old">Oldest first</option><option value="new">Newest first</option></select></div><div className="scroll"><table><thead><tr>{['Posting date','Description','Type','Amount','Award / decision',''].map(k=><th key={k}>{k}</th>)}</tr></thead><tbody>{entries.map(e=>{
 const m=r.records.find(r=>r.entry.id===e.id)
 return <tr key={e.id}><td data-label="Posting date">{displayDate(e.date)}</td><td data-label="Description"><b>{e.description}</b><small>{refOf(e)}</small></td><td data-label="Type">{m?.linked&&e.type==='charge'?'Reversal':e.type}</td><td data-label="Amount">{usd(e.amount)}</td><td data-label="Award / decision">{m?<button className="link" onClick={()=>open('match:'+e.id)}>{m.linked?.name??decisionLabel(m.method)} {m.linked&&'· '+decisionLabel(m.method)} ↗</button>:'Future posting'}</td><td data-label=""><button onClick={()=>open('edit:'+e.id)}>Edit</button></td></tr>
 })}</tbody></table></div>{!entries.length&&<p className="empty">No transactions match this view.</p>}</section>
}
export default function App(){
 const [scenario,setScenario]=useState<string>(defaultScenario),[data,setData]=useState(()=>example(defaultScenario)),[original,setOriginal]=useState<Dataset>(),[term,setTerm]=useState(defaultTerm),[date,setDate]=useState(defaultDate)
 const [modal,open]=useState(''),[notice,setNotice]=useState(''),[draft,setDraft]=useState<string|null>(null)
 const [manual,setManual]=useState<FormData>(),[draftSource,setDraftSource]=useState('')
 const [tour,showTour]=useState(false),[workspace,setWorkspace]=useState(''),[savedState,setSavedState]=useState(''),[restoredDemo,setRestoredDemo]=useState(false)
 const [highlight,highlightRow]=useState(''),[section,selectSection]=useState(()=>{const hash=window.location.hash.slice(1);return ['overview','awards','transactions'].includes(hash)?hash:'overview'})
 const signature=JSON.stringify([data,term,date]),dirty=Boolean(workspace&&signature!==savedState)
 useEffect(()=>{if(!dirty)return;const guard=(e:BeforeUnloadEvent)=>e.preventDefault();window.addEventListener('beforeunload',guard);return ()=>window.removeEventListener('beforeunload',guard)},[dirty])
 useEffect(()=>{if(!highlight)return;const timer=setTimeout(()=>highlightRow(''),550);return ()=>clearTimeout(timer)},[highlight])
 useEffect(()=>{let timer=0;const syncHash=()=>{clearTimeout(timer);const hash=window.location.hash.slice(1);const next=['overview','awards','transactions'].includes(hash)?hash:'overview';selectSection(next);timer=window.setTimeout(()=>document.getElementById(next)?.scrollIntoView?.({block:'start'}),0)};syncHash();window.addEventListener('hashchange',syncHash);window.addEventListener('popstate',syncHash);return()=>{clearTimeout(timer);window.removeEventListener('hashchange',syncHash);window.removeEventListener('popstate',syncHash)}},[])
 const r=reconcile(data,term,date),terms=getTerms(data)
 function load(name:string,source?:Dataset){
   setWorkspace('');setRestoredDemo(false);highlightRow('')
   const next=source??example(name);setData(next);setScenario(name);setTerm(getTerms(next)[0]??defaultTerm)
   setDate(name==='My records'&&manual?manual.date:source?(next.entries.map(e=>e.date).sort().at(-1)??defaultDate):name===scenarios[4]?'2026-09-09':defaultDate);open('');setNotice('Dataset loaded.')
 }
 const [mode,...parts]=modal.split(':'),id=parts.join(':'),entry=data.entries.find(e=>e.id===id),record=r.records.find(m=>m.entry.id===id),row=r.rows.find(a=>a.award.id===id)
 const {annual:annualTotal,otherTerms,fees:loanFees,wages:workStudy,expected:expectedThisTerm,outstanding:stillExpected,grossCredits:matchedCredits,unassigned:unmatchedCredits}=r
 const stillExpectedLabel=r.rows.some(a=>a.excessReversal)?'Pending review':r.pending.length?'Confirm a match to see':r.review.some(a=>!a.schedule.length)?'Allocation unknown':usd(stillExpected)
 const noPostedCharges=r.charges===0,noBill=!r.records.length
 const action=nextAction(r),personal=scenario==='Imported data'||scenario==='My records'
 const details=[['Expected this term',r.expected,'expected'],['Aid already posted',r.net,'net'],['Still expected',stillExpected,'remaining'],['Estimated balance if aid posts',null,'projected']] as const
 const discardChanges=()=>!dirty||window.confirm('Leave this workspace without saving the changes?')
 const close=()=>open('')
 function resetRecords(){window.localStorage.removeItem(WORKSPACE_STORAGE_KEY);setOriginal(undefined);setManual(undefined);setDraft(null);setDraftSource('');setWorkspace('');setSavedState('');setRestoredDemo(false);load(defaultScenario)}
 function clearRecords(){if(window.confirm('Clear personal records and remove all saved AidTrace workspaces on this browser?'))resetRecords()}
 function restore(w:Workspace){setOriginal(w.data);setManual(undefined);setDraft(null);load('Imported data',w.data);setTerm(w.term);setDate(w.date);setWorkspace(w.name);setRestoredDemo(w.synthetic);setSavedState(JSON.stringify([w.data,w.term,w.date]))}
 const current:Workspace={version:1,name:workspace||term+' records',term,date,data,synthetic:!personal||restoredDemo}

 return <><header className="top"><div className="top-inner"><a className="brand" href="#overview"><span className="brandmark"><Layers3/></span>AidTrace</a><nav>{[['overview','Overview'],['awards','Awards'],['transactions','Statement']].map(([id,title])=><a key={id} href={'#'+id} aria-current={section===id?'location':undefined} onClick={()=>selectSection(id)}>{title}</a>)}</nav><button className="privacy" onClick={()=>open('privacy')}><LockKeyhole/>Browser only</button></div></header>
 <main id="overview"><div className="intro"><div><span className="eyebrow"><i/> {current.synthetic?'SYNTHETIC DEMO':'YOUR RECORDS'}{workspace?' · '+workspace+(dirty?' · Unsaved changes':''):''}</span><h1>Why doesn&apos;t my bill match my aid?</h1></div><div className="actions"><button onClick={()=>open('manual')}>{scenario==='My records'?'Edit my information':'Enter my information'}</button><button onClick={()=>open('pdf')}><Upload/>Import PDFs</button><button onClick={()=>open('import')}>Import data</button></div></div>
 <div className="utility"><button onClick={()=>open('workspaces')}>Workspaces</button><button onClick={()=>showTour(true)}>Take a tour</button></div>
 <div className="answers">
  <section><h2>{r.balance<0?'Credit on your account':noBill?'Your statement':'Your statement says you owe'}</h2><strong>{noBill?'No bill posted for this term yet':usd(Math.abs(r.balance))}</strong>{noPostedCharges&&!noBill?<small>Credits posted; no charges recorded yet.</small>:!noBill&&<small>{r.balance<0?'Credits are greater than posted charges.':'Charges less credits already posted.'}</small>}</section>
  <section><h2>Still expected</h2><strong key={highlight?signature.length:'steady'} className={highlight?'value-update':''}>{stillExpectedLabel}</strong><small>{r.pending.length?'A posted entry needs a match first.':'After aid already posted.'}</small></section>
  <section><h2>What to do next</h2><p>{action.heading}</p><button className="primary" onClick={()=>open(action.target)}>{action.label}</button></section>
 </div>
 <div className="toolbar"><label><GraduationCap/>Academic term<select value={term} onChange={e=>setTerm(e.target.value)}>{[...new Set([...terms,term])].map(t=><option key={t}>{t}</option>)}</select></label><label><CalendarDays/>As of<input aria-label="As of date" type="date" value={date} onChange={e=>{if(validDate(e.target.value))setDate(e.target.value)}}/></label><label className="scenario"><BookOpen/>Try an example<select value={scenario} onChange={e=>discardChanges()&&load(e.target.value,['Imported data','My records'].includes(e.target.value)?original:undefined)}>{[...scenarios,...(original?[manual?'My records':'Imported data']:[])].map(s=><option key={s}>{s}</option>)}</select></label><button aria-label="Reset current example" onClick={()=>discardChanges()&&load(scenario,personal?original:undefined)}><RotateCcw/>Reset</button></div>
 <section className="panel breakdown"><h2>Award letter vs. this bill</h2><div className="breakdown-math">
  <span>Annual total <b>{usd(annualTotal)}</b></span><span>− Other terms <b>{usd(otherTerms)}</b></span>
  {r.unallocated!==0&&<span>Unallocated <b>{usd(r.unallocated)}</b></span>}<span>− Loan fees <b>{usd(loanFees)}</b></span><span>− Work-study <b>{usd(workStudy)}</b></span>
  <strong>= Expected this term <b>{usd(expectedThisTerm)}</b></strong>
 </div><div className="breakdown-totals"><span>Matched credits <b>{usd(matchedCredits)}</b></span><span>On your bill, not yet matched <b>{usd(unmatchedCredits)}</b></span><span>Statement credits <b>{usd(r.credits)}</b></span><span>Still expected <b>{stillExpectedLabel}</b></span></div>
 {r.payments>0&&<p>Other payments: {usd(r.payments)}</p>}{r.reversed>0&&<p>Gross matched credits {usd(r.grossCredits)} − reversals {usd(r.reversed)} = net posted aid {usd(r.net)}.</p>}{r.excess>0&&<p>Excess posted aid: {usd(r.excess)}. This does not offset another award’s shortfall.</p>}
 <p><b>Conditional balance: {r.projection.status==='available'?usd(r.projection.amount):r.projection.status==='no-statement'?'No statement':'Pending review'}</b></p>
 <div className="actions report-actions"><button className="primary" onClick={()=>open('explain')}>Explain my bill</button><button onClick={()=>open('report')}>Export report</button>{action.target!=='inquiry'&&(draft||inquiry(r,term,date))&&<button onClick={()=>open('inquiry')}>Draft question</button>}</div></section>
 <div className="summary"><Bridge r={r} open={open}/></div>

 <section className="panel section" id="awards"><div className="section-head"><div><h2>Your awards</h2></div></div><div className="scroll"><table><thead><tr>{['Award','Expected this term','Posted','Still expected','Expected date','Status',''].map(s=><th key={s}>{s}</th>)}</tr></thead><tbody>{r.rows.map(a=><tr key={a.award.id} className={highlight===a.award.id?'just-matched':undefined}><td data-label="Award"><b>{a.award.name}</b><small>{refOf(a.award)} · {a.award.aidType}</small></td><td data-label="Expected this term">{a.schedule.length?usd(a.expected):'Allocation unknown'}{a.award.aidType==='loan'&&<small>Estimate · gross {usd(a.grossExpected)} − fee {usd(a.fee)}</small>}</td><td data-label="Posted">{usd(a.net)}</td><td data-label="Still expected">{a.excessReversal?'Pending review':!a.schedule.length?'Unknown':a.excess?usd(a.excess)+' excess':usd(a.outstanding)}</td><td data-label="Expected date">{displayDate(a.due)}</td><td data-label="Status"><span className={'badge '+(a.reasons.length?'warn':'')}>{a.status==='Posted'&&<Check/>}{a.status}</span>{a.award.aidType==='work-study'?<small>Paid as wages for hours worked. Not expected on your bill.</small>:a.status!=='Posted'&&<small>{a.timing}</small>}</td><td data-label=""><button aria-label={'Explain '+a.award.name} onClick={()=>open('award:'+a.award.id)}>Details <ArrowUpRight/></button></td></tr>)}</tbody></table></div>{!r.rows.length&&<p className="empty">No scheduled awards for this term.</p>}</section>
 <StatementActivity data={data} term={term} r={r} open={open}/><footer className="disclaimer"><Scale/>This tool is for informational purposes only. It is not an official university bill or financial aid determination.</footer>{highlight?<div className="saved-toast" role="status">Match confirmed · bill balance unchanged</div>:<span className="sr-only" role="status">{notice}</span>}{tour&&<Tour r={r} close={()=>showTour(false)}/>} </main>
 {modal&&<Dialog key={modal} close={close} title={mode==='workspaces'?'Saved workspaces':mode==='pdf'?'Import financial PDFs':mode==='manual'?'Enter my information':mode==='report'?'Report preview':mode==='explain'?'Explain my bill':mode==='privacy'?'Browser-only records':mode==='match'?'Review statement match':mode==='award'?'Award details':mode==='import'?'Import financial records':mode==='inquiry'?'Draft a question':mode==='new'?'Add transaction':mode==='edit'?'Edit transaction':'Explain this amount'}>
 {mode==='pdf'&&<Suspense fallback={<p role="status">Loading PDF reader…</p>}><PdfImport manual={()=>open('manual')} apply={(d,synthetic)=>{setManual(undefined);setOriginal(d);load('Imported data',d);setRestoredDemo(synthetic)}}/></Suspense>}
 {mode==='workspaces'&&<Workspaces current={current} load={restore} mark={(name,saved)=>{setWorkspace(name);if(saved)setSavedState(signature)}} forget={resetRecords}/>}
 {mode==='privacy'&&<><p>Your financial records are processed in this browser. AidTrace does not require an account or upload your records to a server. Records disappear on refresh unless you explicitly save a workspace on this device or export a file.</p><button onClick={clearRecords}>Clear personal records</button></>}
 {mode==='manual'&&<ManualEntry initial={scenario==='My records'&&manual?resumeForm(manual,data,date):newForm(term,date)} apply={(d,f)=>{if(scenario==='My records'&&manual){const retained=data.entries.filter(e=>e.term!==manual.term.trim());d={...d,entries:[...retained,...d.entries],choices:{...Object.fromEntries(retained.filter(e=>Object.hasOwn(data.choices,e.id)).map(e=>[e.id,data.choices[e.id]])),...d.choices}}}setManual(f);setOriginal(d);load('My records',d);setTerm(f.term.trim());setDate(f.date)}}/>}
 {(mode==='report'||mode==='explain')&&<BillSummary r={r} term={term} date={date} source={current.synthetic?'Synthetic example':'User-provided records'} report={mode==='report'} open={open}/>}
 {mode==='match'&&record&&<MatchForm row={record} awards={r.rows} save={choice=>{setData({...data,choices:{...data.choices,[id]:choice}});highlightRow('awardId' in choice?choice.awardId:'');setNotice('Matching decision updated.');close()}}/>}
 {mode==='award'&&row&&<AwardDetails row={row} open={open}/>}
 {(mode==='edit'||mode==='new')&&<EntryForm entry={entry??{id:crypto.randomUUID(),displayRef:nextRef('T',data.entries),term,date,description:'',type:'credit',amount:0,awardId:''}} data={data} save={d=>{setData(d);close()}} remove={entry?()=>{const choices={...data.choices};delete choices[id];setData({...data,entries:data.entries.filter(e=>e.id!==id),choices});close()}:undefined}/>}
 {mode==='entry'&&entry&&<><h3>{entry.description}</h3><p>{refOf(entry)} · {entry.term} · {displayDate(entry.date)}</p><p>{entry.type==='charge'&&record?.linked?'Reversal':entry.type}: {usd(entry.amount)} · {record?.linked?.name??'No linked award'} · {decisionLabel(record?.method??'')}</p><button onClick={()=>open('match:'+id)}>Review decision</button></>}
 {mode==='import'&&<ImportForm apply={(d,t,asOf)=>{setManual(undefined);setOriginal(d);load('Imported data',d);setTerm(t);setDate(asOf)}}/>}
 {mode==='inquiry'&&<InquiryForm r={r} term={term} date={date} draft={draft} stale={draft!==null&&draftSource!==JSON.stringify([data,term,date])} setDraft={text=>{setDraft(text);setDraftSource(JSON.stringify([data,term,date]))}}/>}
 {['balance','expected','net','remaining','projected'].includes(mode)&&<><h3>{details.find(t=>t[2]===mode)?.[0]??'Statement balance'}</h3><p>{term} · As of {displayDate(date)}</p>
 {(mode==='balance'||mode==='projected')&&<><p>Posted charges {usd(r.charges)} − posted credits {usd(r.credits)} = {usd(r.balance)}.</p>{r.records.map(({entry:e})=><button className="source" key={e.id} onClick={()=>open('entry:'+e.id)}>{refOf(e)} · {e.description} · {e.type} {usd(e.amount)} ↗</button>)}</>}
 {mode==='projected'&&r.projection.status==='available'&&<p>Statement balance {usd(r.balance)} − confirmed remaining aid {usd(r.remaining)} = {usd(r.projection.amount)} if those funds post. This is not guaranteed.</p>}
 {mode!=='balance'&&<><p>Expected aid later: {usd(r.future)}. Awards needing review: {r.review.length}. Amounts under review are not included in this estimate.</p>{r.rows.map(a=><AwardDetails key={a.award.id} row={a} open={open}/>)}</>}</>}
 </Dialog>}</>
}
