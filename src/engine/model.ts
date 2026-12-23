export interface Installment { id:string; displayRef?:string; term:string; amount:number; date:string; feeCents?:number }
export type AidType='grant'|'scholarship'|'other'|'loan'|'work-study'
export interface Award { id:string; displayRef?:string; name:string; total:number; aidType:AidType; feePercent?:number; partialSchedule?:boolean; installments:Installment[] }
export interface Entry { id:string; displayRef?:string; term:string; date:string; description:string; type:'charge'|'credit'; amount:number; awardId:string }
export type Choice = {method:'manual'|'suggestion'; awardId:string} | {method:'unrelated'|'unresolved'}
export interface Dataset {awards:Award[]; entries:Entry[]; choices:Record<string,Choice>}
export function safe(value:number) {
  if(!Number.isSafeInteger(value)) throw new Error('Amount exceeds the supported whole-cent range.')
  return value
}
export function parseMoney(input:string) {
  const match=/^\$?(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d{1,2}))?$/.exec(input.trim())
  if(!match) throw new Error('Enter a dollar amount with up to two decimal places.')
  return safe(Number(BigInt(match[1].replaceAll(',',''))*100n+BigInt((match[2]??'').padEnd(2,'0'))))
}
export const sum=(values:number[])=>values.reduce((a,b)=>safe(a+safe(b)),0)
export const diff=(a:number,b:number)=>safe(safe(a)-safe(b))
export function loanFee(amount:number,feePercent=0) {
  safe(amount)
  if(!Number.isFinite(feePercent)||feePercent<0||feePercent>100) throw new Error('Loan fee percent must be between 0 and 100.')
  return safe(Number(BigInt(amount)*BigInt(Math.round(feePercent*1000))/100000n))
}
export function usd(value:number) {
  const digits=String(Math.abs(safe(value))).padStart(3,'0')
  return (value<0?'-':'')+'$'+digits.slice(0,-2).replace(/\B(?=(\d{3})+(?!\d))/g,',')+'.'+digits.slice(-2)
}
export function validDate(date:string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date+'T00:00:00Z')) && new Date(date+'T00:00:00Z').toISOString().startsWith(date)
}
export function editEntry(data:Dataset,entry:Entry):Dataset {
  const prior=data.entries.find(e=>e.id===entry.id)
  const choices={...data.choices}
  if(prior && (['term','date','description','type','awardId'] as const).some(k=>entry[k]!==prior[k])) delete choices[entry.id]
  return {...data,choices,entries:prior?data.entries.map(e=>e.id===entry.id?entry:e):[...data.entries,entry]}
}
export function displayDate(value:string) {
  return value && validDate(value)?new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(value+'T00:00:00Z')):'Date unknown'
}
export const refOf=(record:{id:string;displayRef?:string})=>record.displayRef??record.id
export function nextRef(prefix:string,records:{id:string;displayRef?:string}[]){
 const used=new Set(records.map(refOf));let n=1
 while(used.has(prefix+n))n++
 return prefix+n
}
