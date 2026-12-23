import {sum,diff,loanFee,usd,type Award,type Entry,type Dataset,type Choice} from './model'
const words=(s:string)=>[...new Set(s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim().split(/\s+/).filter(Boolean))]
function match(e:Entry, awards:Award[], choice?:Choice) {
  const tokens=words(e.description)
  const candidates=awards.map(a=>{
    const name=words(a.name), shared=name.filter(w=>tokens.includes(w))
    return {award:a,shared,score:shared.length/new Set([...name,...tokens]).size}
  }).filter(c=>c.score>=0.3).sort((a,b)=>b.score-a.score || a.award.id.localeCompare(b.award.id))
  const id=choice && 'awardId' in choice?choice.awardId:choice?undefined:e.awardId
  const identified=awards.find(a=>a.id===id)
  const conflictingName=!choice && identified && candidates.some(c=>c.score===1 && c.award.id!==id)
  if(conflictingName) return {entry:e,linked:undefined,method:'conflicting name and ID',candidates,review:true}
  const linked=identified
  const method=linked?(choice?.method??'exact ID'):choice?.method==='unrelated'?'unrelated':id?'invalid ID':e.type==='credit'||choice?'unresolved':'ordinary charge'
  const review=method==='unresolved'||method==='invalid ID'
  return {entry:e,linked,method,candidates,review}
}
export function reconcile(data:Dataset,term:string,date:string) {
  const awards=data.awards.filter(a=>!a.installments.length || a.installments.some(i=>i.term===term))
  const eligible=awards.filter(a=>a.installments.length)
  const records=data.entries.filter(e=>e.term===term && e.date<=date).map(e=>
    match(e,eligible,Object.hasOwn(data.choices,e.id)?data.choices[e.id]:undefined))
  const total=(type:Entry['type'])=>sum(records.filter(r=>r.entry.type===type).map(r=>r.entry.amount))
  const charges=total('charge'), credits=total('credit'), balance=diff(charges,credits)
  const rows=awards.map(award=>{
    const schedule=award.installments.filter(i=>i.term===term)
    const grossExpected=sum(schedule.map(i=>i.amount))
    const fee=award.aidType==='loan'?sum(schedule.map(i=>loanFee(i.amount,award.feePercent))):0
    const expected=award.aidType==='work-study'?0:diff(grossExpected,fee)
    const linked=records.filter(r=>r.linked?.id===award.id)
    const net=award.aidType==='work-study'?0:sum(linked.map(r=>r.entry.amount*(r.entry.type==='credit'?1:-1)))
    const remaining=award.aidType==='work-study'?0:diff(expected,net), due=schedule.length===1?schedule[0].date:''
    const timing=!due?'Timing unknown':due===date?'Due today':due>date?'Upcoming':'Past expected date'
    // A name ranking can suggest a link, but cannot rule out a different award.
    const possible=award.aidType==='work-study'?[]:records.filter(r=>r.review && (r.entry.awardId===award.id ||
      (r.entry.type==='credit' ? remaining>0 :
        !r.candidates.length || r.method==='invalid ID' ||
        r.candidates.some(c=>c.award.id===award.id))))
    const reversed=sum(linked.filter(r=>r.entry.type==='charge').map(r=>r.entry.amount))
    const reasons:string[]=[]
    if(award.aidType!=='work-study' && (schedule.length!==1 || sum(award.installments.map(i=>i.amount))!==award.total)) reasons.push('Allocation is incomplete or requires installment-level review.')
    if(possible.length) reasons.push('Resolve statement '+possible.map(r=>r.entry.id).join(', ')+' before projecting this award.')
    if(award.aidType!=='work-study' && net<0) reasons.push('Reversals exceed posted credits.')
    if(award.aidType!=='work-study' && remaining<0) reasons.push('Posted aid exceeds the allocation by '+usd(-remaining)+'.')
    const status=award.aidType==='work-study'?'Work-study':reasons.length?'Needs review':remaining===0?'Posted':net>0?'Partly posted':reversed>0?'Fully reversed':due && due>=date?'Not yet due':'Unmatched'
    return {award,schedule,grossExpected,fee,expected,linked,net,remaining,due,timing,possible,reasons,status,reversed}
  })
  const resolved=rows.filter(r=>!r.reasons.length)
  const remaining=sum(resolved.map(r=>r.remaining))
  return {records,rows,charges,credits,balance,expected:sum(rows.map(r=>r.expected)),net:sum(rows.map(r=>r.net)),remaining,
    future:sum(resolved.filter(r=>r.due>date).map(r=>r.remaining)),review:rows.filter(r=>r.reasons.length),
    projected:diff(balance,remaining),pending:records.filter(r=>r.review)}
}
export type Result=ReturnType<typeof reconcile>
export function inquiry(result:Result,term:string,date:string) {
  const questions=result.rows.filter(r=>r.award.aidType!=='work-study' && r.status!=='Posted' && !(r.due>date)).map(r=>{
    const details=r.linked.map(({entry:e})=>e.date+' '+e.description+' ('+e.type+' '+usd(e.amount)+')').join('; ')
    const unmatched=r.possible.filter(record=>record.entry.type==='credit').map(({entry:e})=>'My statement also shows an unmatched credit: "'+e.description+'" on '+e.date+' for '+usd(e.amount)+'. Could this credit belong to this award?')
    const reversalQuestion=r.reversed?'Why was the linked amount of '+usd(r.reversed)+' reversed?':''
    const scheduleText=r.award.aidType==='loan'?'my loan schedule shows '+usd(r.grossExpected)+' before a '+usd(r.fee)+' fee, for an estimated bill credit of '+usd(r.expected):'my schedule shows '+usd(r.expected)
    const response=r.reasons.length?'Could you explain how this award applies to my bill and which statement entries belong to it?':'The net posted amount is '+usd(r.net)+', a difference of '+usd(r.remaining)+'. Could you confirm when the remaining amount will arrive and whether I need to do anything?'
    return [r.award.name+': '+scheduleText+(r.due?' expected '+r.due:' with no confirmed date')+'.',details?'My statement lists '+details+'.':'',...unmatched,reversalQuestion,response].filter(Boolean).join(' ')
  })
  return 'Subject: question about '+term+' financial aid\n\nHello,\n\nI am reviewing my '+term+' statement as of '+date+'.\n\n'+(questions.join('\n\n')||'I have no current award questions to report.')+'\n\nThank you.'
}
