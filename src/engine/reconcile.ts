import {refOf,sum,diff,loanFee,usd,displayDate,type Award,type Entry,type Dataset,type Choice} from './model'
export type Projection = {status:'available';amount:number} | {status:'pending-review';reasons:string[]} | {status:'no-statement'}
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
  const eligible=awards.filter(a=>a.installments.length && a.aidType!=='work-study')
  const records=data.entries.filter(e=>e.term===term && e.date<=date).map(e=>
    match(e,eligible,Object.hasOwn(data.choices,e.id)?data.choices[e.id]:undefined))
  const total=(type:Entry['type'])=>sum(records.filter(r=>r.entry.type===type).map(r=>r.entry.amount))
  const charges=total('charge'), credits=total('credit'), balance=diff(charges,credits)
  const rows=awards.map(award=>{
    const schedule=award.installments.filter(i=>i.term===term)
    const grossExpected=sum(schedule.map(i=>i.amount))
    const fee=award.aidType==='loan'?sum(schedule.map(i=>i.feeCents??loanFee(i.amount,award.feePercent))):0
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
    if(award.aidType!=='work-study' && (schedule.length!==1 || (!award.partialSchedule && sum(award.installments.map(i=>i.amount))!==award.total))) reasons.push('Allocation is incomplete or requires installment-level review.')
    if(possible.length) reasons.push('Resolve statement '+possible.map(r=>refOf(r.entry)).join(', ')+' before projecting this award.')
    if(award.aidType!=='work-study' && net<0) reasons.push('Reversals exceed posted credits by '+usd(-net)+'. Ask the aid office to verify the adjustment.')
    if(award.aidType!=='work-study' && remaining<0) reasons.push('Posted aid exceeds the allocation by '+usd(-remaining)+'.')
    const status=award.aidType==='work-study'?'Work-study':reasons.length?'Needs review':remaining===0?'Posted':net>0?'Partly posted':reversed>0?'Fully reversed':due && due>=date?'Not yet due':'Unmatched'
    return {outstanding:net<0?0:Math.max(remaining,0),excessReversal:Math.max(0,-net),excess:Math.max(-remaining,0),award,schedule,grossExpected,fee,expected,linked,net,remaining,due,timing,possible,reasons,status,reversed}
  })
  const resolved=rows.filter(r=>!r.reasons.length)
  const remaining=sum(resolved.map(r=>r.remaining))
  const pending=records.filter(r=>r.review),review=rows.filter(r=>r.reasons.length)
  const projection:Projection=!records.length?{status:'no-statement'}:pending.length||review.length?
    {status:'pending-review',reasons:[...new Set([...pending.map(r=>'Review '+refOf(r.entry)+': '+r.entry.description),...review.flatMap(r=>r.reasons.map(reason=>r.award.name+': '+reason))])]}:
    {status:'available',amount:diff(balance,remaining)}
  const annual=sum(data.awards.map(a=>a.total))
  const otherTerms=sum(data.awards.flatMap(a=>a.installments.filter(i=>i.term!==term).map(i=>i.amount)))
  const unallocated=diff(diff(annual,otherTerms),sum(rows.map(r=>r.grossExpected)))
  return {annualAwards:data.awards,projection,annual,otherTerms,unallocated,fees:sum(rows.map(r=>r.fee)),wages:sum(rows.filter(r=>r.award.aidType==='work-study').map(r=>r.grossExpected)),
    outstanding:sum(rows.map(r=>r.outstanding)),excess:sum(rows.map(r=>r.excess)),reversed:sum(rows.map(r=>r.reversed)),
    grossCredits:sum(records.filter(r=>r.linked && r.entry.type==='credit').map(r=>r.entry.amount)),
    payments:sum(records.filter(r=>r.method==='unrelated' && r.entry.type==='credit').map(r=>r.entry.amount)),
    unassigned:sum(pending.filter(r=>r.entry.type==='credit').map(r=>r.entry.amount)),
    records,rows,charges,credits,balance,expected:sum(rows.map(r=>r.expected)),net:sum(rows.map(r=>r.net)),remaining,
    future:sum(resolved.filter(r=>r.due>date).map(r=>r.remaining)),review,
    pending}
}
export type Result=ReturnType<typeof reconcile>
export function pendingMatchStakes(r:Result):{now:number;conditional:number|null}{
 const now=r.outstanding
 if(!r.pending.length)return {now,conditional:now}
 if(r.rows.some(row=>row.award.aidType!=='work-study'&&!row.schedule.length))return {now,conditional:null}
 const net={...Object.fromEntries(r.rows.map(row=>[row.award.id,row.net]))} as Record<string,number>
 for(const record of r.pending){
  const exact=record.candidates.filter(candidate=>candidate.score===1)
  const awardId=record.entry.awardId
  const row=exact.length===1?r.rows.find(item=>item.award.id===exact[0].award.id):awardId?r.rows.find(item=>item.award.id===awardId):undefined
  if(!row||row.award.aidType==='work-study')return {now,conditional:null}
  net[row.award.id]=(net[row.award.id]??0)+(record.entry.type==='credit'?record.entry.amount:-record.entry.amount)
 }
 const conditional=sum(r.rows.map(row=>row.award.aidType==='work-study'?0:Math.max(row.expected-(net[row.award.id]??row.net),0)))
 return {now,conditional}
}
export function inquiry(result:Result,term:string,date:string) {
  const questions=result.rows.filter(r=>r.award.aidType!=='work-study' && r.status!=='Posted' && !(r.due>date)).map(r=>{
    const details=r.linked.map(({entry:e})=>displayDate(e.date)+' '+e.description+' ('+e.type+' '+usd(e.amount)+')').join('; ')
    const unmatched=r.possible.filter(record=>record.entry.type==='credit').map(({entry:e})=>'My statement also shows an unmatched credit: "'+e.description+'" on '+displayDate(e.date)+' for '+usd(e.amount)+'. Could this credit belong to this award?')
    const reversalQuestion=r.reversed?'Why was the linked amount of '+usd(r.reversed)+' reversed? Was this adjustment intended, and is any amount expected to be restored?':''
    const scheduleText=r.award.aidType==='loan'?'my loan schedule shows '+usd(r.grossExpected)+' before a '+usd(r.fee)+' fee, for an estimated bill credit of '+usd(r.expected):'my schedule shows '+usd(r.expected)
    const response=r.excess?'Could you clarify the extra '+usd(r.excess)+' credited above my allocation?':r.reasons.length?'Could you explain how this award applies to my bill and which statement entries belong to it?':r.reversed?'Could you confirm whether the original credit is expected to be restored?':r.timing==='Due today'?'The scheduled date is today. Is there a posting time I should check?':'The net posted amount is '+usd(r.net)+', a difference of '+usd(r.remaining)+'. Could you confirm when the remaining amount will arrive and whether I need to do anything?'
    return [r.award.name+': '+scheduleText+(r.due?' expected '+displayDate(r.due):' with no confirmed date')+'.',details?'My statement lists '+details+'.':'',...unmatched,reversalQuestion,response].filter(Boolean).join(' ')
  })
  if(!result.records.length)return ''
  if(!questions.length && result.pending.length)questions.push(...result.pending.map(({entry:e})=>'Could you clarify which award, if any, the '+usd(e.amount)+' '+e.description+' entry on '+displayDate(e.date)+' relates to?'))
  if(!questions.length)return ''
  return 'Subject: question about '+term+' financial aid\n\nHello,\n\nI am reviewing my '+term+' statement as of '+displayDate(date)+'.\n\n'+(questions.join('\n\n'))+'\n\nThank you.'
}
export function decisionLabel(method:string) {
  const names:Record<string,string>={'exact ID':'Matched by ID',suggestion:'Confirmed match',manual:'Manually linked',unrelated:'Unrelated payment',unresolved:'Needs confirmation','invalid ID':'Unknown award ID','ordinary charge':'Statement charge'}
  return names[method]??method
}
