import {sum,validDate,type AidType,type Dataset,type Award,type Entry,type Choice} from '../engine/model'
export type Workspace={version:1;name:string;term:string;date:string;dueDate?:string;data:Dataset;synthetic:boolean}
export const WORKSPACE_STORAGE_KEY='aidtrace.saved.v1'
function invalid():never{throw Error('Invalid or unsupported AidTrace workspace.')}
function obj(v:unknown):Record<string,unknown>{if(!v||typeof v!=='object'||Array.isArray(v))return invalid();return v as Record<string,unknown>}
function str(v:unknown,blank=false){if(typeof v!=='string'||v.length>1500||(!blank&&!v.trim()))return invalid();return v}
function amount(v:unknown){if(typeof v!=='number'||!Number.isSafeInteger(v)||v<0)return invalid();return v}
function list(v:unknown):unknown[]{if(!Array.isArray(v)||v.length>10000)return invalid();return v}
function date(v:unknown,blank=false){const s=str(v,blank);if(!(blank&&!s)&&!validDate(s))return invalid();return s}
function refs(o:Record<string,unknown>){return {id:str(o.id),...(o.displayRef===undefined?{}:{displayRef:str(o.displayRef)})}}
function unique(items:{id:string}[]){if(new Set(items.map(x=>x.id)).size!==items.length)invalid()}
export function decodeWorkspace(text:string):Workspace {
 if(text.length>2_000_000)throw Error('Workspace exceeds 2 MB.')
 const w=obj(JSON.parse(text));if(w.version!==1||typeof w.synthetic!=='boolean')return invalid()
 const d=obj(w.data)
 const awards:Award[]=list(d.awards).map(v=>{
  const a=obj(v),kind=str(a.aidType)
  if(!['loan','work-study','scholarship','grant','other'].includes(kind))return invalid()
  if(a.partialSchedule!==undefined&&typeof a.partialSchedule!=='boolean')return invalid()
  if(a.feePercent!==undefined&&(kind!=='loan'||typeof a.feePercent!=='number'||!Number.isFinite(a.feePercent)||a.feePercent<0||a.feePercent>100))return invalid()
  const installments=list(a.installments).map(v=>{
   const i=obj(v),gross=amount(i.amount),fee=i.feeCents===undefined?undefined:amount(i.feeCents)
   if(fee!==undefined&&(fee>gross||(fee>0&&kind!=='loan')))return invalid()
   return {...refs(i),term:str(i.term),date:date(i.date,true),amount:gross,...(fee===undefined?{}:{feeCents:fee})}
  })
  return {...refs(a),name:str(a.name),total:amount(a.total),aidType:kind as AidType,installments,...(typeof a.feePercent==='number'?{feePercent:a.feePercent}:{}),...(a.partialSchedule===true?{partialSchedule:true}:{})}
 })
 const entries:Entry[]=list(d.entries).map(v=>{
  const e=obj(v);if(e.type!=='charge'&&e.type!=='credit'||!amount(e.amount))return invalid()
  return {...refs(e),term:str(e.term),description:str(e.description),date:date(e.date),awardId:str(e.awardId,true),type:e.type,amount:amount(e.amount)}
 })
 unique(awards);unique(entries);unique(awards.flatMap(a=>a.installments))
 sum([...entries.map(e=>e.amount),...awards.flatMap(a=>[a.total,...a.installments.map(i=>i.amount)])])
 const choices:Record<string,Choice>=Object.create(null)
 for(const [id,value] of Object.entries(obj(d.choices))){
  if(['__proto__','prototype','constructor'].includes(id.toLowerCase()))return invalid()
  const c=obj(value),e=entries.find(e=>e.id===id);if(!e)return invalid()
  if(c.method==='unrelated'||c.method==='unresolved')choices[id]={method:c.method}
  else if(c.method==='manual'||c.method==='suggestion'){
   const a=awards.find(a=>a.id===c.awardId&&a.aidType!=='work-study'&&a.installments.some(i=>i.term===e.term));if(!a)return invalid()
   choices[id]={method:c.method,awardId:a.id}
  }else return invalid()
 }
 const dueDate=w.dueDate===undefined?'':date(w.dueDate,true)
 return {version:1,name:str(w.name),term:str(w.term),date:date(w.date),dueDate,synthetic:w.synthetic,data:{awards,entries,choices}}
}
export function savedWorkspaces(store:Storage):Workspace[]{const raw=store.getItem(WORKSPACE_STORAGE_KEY);return raw?list(JSON.parse(raw)).map(v=>decodeWorkspace(JSON.stringify(v))):[]}
export function writeWorkspaces(store:Storage,items:Workspace[]){if(!items.length)store.removeItem(WORKSPACE_STORAGE_KEY);else store.setItem(WORKSPACE_STORAGE_KEY,JSON.stringify(items.map(x=>decodeWorkspace(JSON.stringify(x)))))}

