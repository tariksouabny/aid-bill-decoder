import Papa from 'papaparse'
import {parseMoney,sum,validDate,type AidType,type Award,type Dataset,type Entry} from '../engine/model'
const awardFields='installment_id award_id award_name total_award_amount term expected_amount expected_date'.split(' ')
const entryFields='transaction_id term posting_date description type amount award_id'.split(' ')
const aidTypes:AidType[]=['grant','scholarship','loan','work-study','other']
export const CSV_MAX_BYTES=2_000_000
export const CSV_MAX_ROWS=10_000
const dangerousKey=(value:string)=>['__proto__','prototype','constructor'].includes(value.toLowerCase())
function read(csv:string,fields:string[],consume:(row:Record<string,string>)=>void,errors:string[],label:string) {
  const parsed=Papa.parse<Record<string,string>>(csv,{header:true,skipEmptyLines:'greedy',transformHeader:h=>h.trim(),transform:v=>v.trim()})
  const missing=fields.filter(f=>!parsed.meta.fields?.includes(f))
  if(missing.length) {errors.push(label+' missing columns: '+missing.join(', '));return}
  parsed.errors.forEach(e=>errors.push(label+' row '+((e.row??0)+2)+': '+e.message))
  parsed.data.forEach((r,i)=>{try {consume(r)} catch(e){errors.push(label+' row '+(i+2)+': '+(e instanceof Error?e.message:String(e)))}})
}
function required(s:string,key:string){if(!s) throw Error(key+' is required.');return s}
function unique(id:string,seen:Set<string>){if(seen.has(id))throw Error('Duplicate ID: '+id);seen.add(id)}
function date(s:string){if(!validDate(s))throw Error('Invalid ISO date: '+s);return s}
function feePercent(s:string) {
  if(!/^\d+(?:\.\d{1,3})?$/.test(s))throw Error('Fee percent must be between 0 and 100, with up to three decimal places.')
  const value=Number(s)
  if(!Number.isFinite(value)||value>100)throw Error('Fee percent must be between 0 and 100.')
  return value
}
export function importCsv(awardCsv:string,entryCsv:string) {
 if(awardCsv.length>CSV_MAX_BYTES||entryCsv.length>CSV_MAX_BYTES)return {data:{awards:[],entries:[],choices:{}},errors:['CSV exceeds the 2 MB file limit.']}
 if(awardCsv.split(/\r?\n/).length>CSV_MAX_ROWS||entryCsv.split(/\r?\n/).length>CSV_MAX_ROWS)return {data:{awards:[],entries:[],choices:{}},errors:['CSV exceeds the 10,000 row limit.']}
  const errors:string[]=[], awards=new Map<string,Award>(),entries:Entry[]=[],ids=new Set<string>()
  read(awardCsv,awardFields,r=>{
    const id=required(r.award_id,'award_id'),name=required(r.award_name,'award_name'),total=parseMoney(r.total_award_amount)
    if(dangerousKey(id)||id.length>150||name.length>1500)throw Error('Award ID or name contains an unsupported value.')
    const aidType=(r.aid_type||'grant').toLowerCase() as AidType
    if(!aidTypes.includes(aidType))throw Error('Unknown aid type. Use grant, scholarship, loan, work-study or other.')
    const fee=r.fee_percent?feePercent(r.fee_percent):undefined
    if(fee!==undefined&&aidType!=='loan')throw Error('Fee percent is only valid for loans.')
    const a=awards.get(id)??{id,name,total,aidType,feePercent:fee,installments:[]}
    if(a.name!==name||a.total!==total||a.aidType!==aidType||a.feePercent!==fee)throw Error('Conflicting award definition for '+id)
    if(r.installment_id||r.term||r.expected_amount||r.expected_date){
      unique(required(r.installment_id,'installment_id'),ids)
      a.installments.push({id:r.installment_id,term:required(r.term,'term'),amount:parseMoney(r.expected_amount),date:r.expected_date && date(r.expected_date)})
    }
    awards.set(id,a)
  },errors,'Awards')
  ids.clear()
  read(entryCsv,entryFields,r=>{
    const transactionId=required(r.transaction_id,'transaction_id');if(dangerousKey(transactionId)||transactionId.length>150)throw Error('Transaction ID contains an unsupported value.')
    unique(transactionId,ids)
    if(r.type!=='charge' && r.type!=='credit')throw Error('Type must be charge or credit.')
    const amount=parseMoney(r.amount)
    if(!amount)throw Error('Amount must be positive.')
    entries.push({id:r.transaction_id,term:required(r.term,'term'),date:date(r.posting_date),description:required(r.description,'description'),type:r.type,amount,awardId:r.award_id})
  },errors,'Statement')
  if(!awards.size&&!entries.length)errors.push('Enter at least one award or statement record.')
  const data:Dataset={awards:[...awards.values()],entries,choices:{}}
  try {sum([...entries.map(e=>e.amount),...data.awards.map(a=>a.total),...data.awards.flatMap(a=>a.installments.map(i=>i.amount))])}catch{errors.push('Combined dataset exceeds the safe cent range.')}
  return {data,errors}
}
