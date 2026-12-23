import {displayDate,usd} from './model'
import type {Result} from './reconcile'

export function nextAction(r:Result) {
 const pending=r.pending[0], conflict=r.review[0], reversal=r.rows.find(a=>a.reversed>0 && a.outstanding>0)
 const overdue=r.rows.find(a=>a.outstanding>0 && a.timing!=='Upcoming' && a.timing!=='Due today')
 const upcoming=r.rows.filter(a=>a.outstanding>0).sort((a,b)=>a.due.localeCompare(b.due))[0]
 if(!r.records.length)return {heading:'No statement available for this term',label:'Add a transaction',target:'new'}
 if(pending)return {heading:'Confirm a '+usd(pending.entry.amount)+' '+pending.entry.type,label:'Review match',target:'match:'+pending.entry.id}
 if(conflict)return {heading:conflict.excess?conflict.award.name+' has '+usd(conflict.excess)+' in excess credits':conflict.award.name+' needs review',label:'Review discrepancy',target:'award:'+conflict.award.id}
 if(reversal)return {heading:'Review a '+usd(reversal.reversed)+' adjustment',label:'Investigate adjustment',target:'award:'+reversal.award.id}
 if(overdue)return {heading:usd(overdue.outstanding)+' outstanding on '+overdue.award.name,label:'Draft question',target:'inquiry'}
 if(upcoming)return {heading:upcoming.award.name+' is scheduled for '+displayDate(upcoming.due),label:'View schedule',target:'award:'+upcoming.award.id}
 if(r.balance<0)return {heading:'Your account has a credit balance',label:'View transactions',target:'balance'}
 return {heading:r.rows.some(a=>a.expected>0)?'Your scheduled aid is accounted for':'No direct aid scheduled for this term',label:'View breakdown',target:'explain'}
}
export function explain(r:Result,term:string) {
 const adjustments=[[r.otherTerms,'allocated to other terms'],[r.unallocated,'not allocated in the supplied schedule'],[r.wages,'in work-study wages'],[r.fees,'in loan fees']] as const
 const allocation=adjustments.filter(([value])=>value!==0).map(([v,label])=>usd(v)+' '+label).join('; ')
 const differences=r.rows.filter(a=>a.status!=='Posted' && a.status!=='Work-study').map(a=>a.award.name+': '+(a.excessReversal?usd(a.excessReversal)+' reversed beyond posted credits':a.excess?usd(a.excess)+' above its allocation':!a.schedule.length?'term allocation unknown':usd(a.outstanding)+' outstanding')+'. '+(a.reversed?usd(a.reversed)+' reversed. ':''))
 const forecast=r.projection.status==='available'?'If '+usd(r.remaining)+' more aid posts, your balance would be '+usd(r.projection.amount)+'.':r.projection.status==='pending-review'?'Projection pending review.':'No statement is available for this term.'
 return [
 {title:'How much aid applies to this term?',body:'Your annual package is '+usd(r.annual)+'. '+(allocation?allocation+'. ':'')+'Your confirmed schedule lists '+usd(r.expected)+' toward '+term+'.',target:'expected'},
 {title:'How much has actually posted?',body:r.records.length?usd(r.charges)+' in charges less '+usd(r.credits)+' in credits leaves '+usd(Math.abs(r.balance))+(r.balance<0?' in account credit.':' on your bill.')+' Net posted aid: '+usd(r.net)+'. '+(r.payments?'Other payments: '+usd(r.payments)+'. ':'')+(r.reversed?'Gross aid credits: '+usd(r.grossCredits)+' less '+usd(r.reversed)+' in reversals.':''):'No posted records for this term and date.',target:'balance'},
 {title:'Why is there a difference?',body:[...differences,forecast].join(' '),target:'remaining'},
 {title:'What should I do next?',body:nextAction(r).label+' — '+nextAction(r).heading+'.',target:nextAction(r).target}]
}
