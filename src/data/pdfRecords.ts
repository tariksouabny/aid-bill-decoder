import {parseMoney,validDate,sum,type Dataset,type Award,type AidType,type Entry} from '../engine/model'
export type DocType='award'|'statement'
export type Cell={text:string;x:number;y:number}
export type Line={page:number;cells:Cell[]}
export type Candidate={
 key:string;source:string;page:number;evidence:string;originalAmounts:string[];suggested:string;reason:string;included:boolean;
 document:DocType;description:string;kind:string;ref:string;term:string;date:string;amount:string;fee:string;
 allocations:{term:string;amount:string}[]
}
export const termPattern=/\b(?:fall|spring|summer|winter|autumn)\s+20\d{2}\b/i
const dollars=/(?:\(\s*|[-−]\s*)?(?:\$\s*\d[\d,]*(?:\.\d+)?|\d[\d,]*\.\d{2,})(?![\d.%])\s*\)?/g
export function linesFromCells(page:number,cells:Cell[]):Line[]{
 const rows:Cell[][]=[]
 for(const cell of [...cells].sort((a,b)=>b.y-a.y||a.x-b.x)){
  if(!cell.text.trim())continue
  const last=rows.at(-1)
  if(last && Math.abs(last[0].y-cell.y)<=2.5)last.push(cell);else rows.push([cell])
 }
 return rows.map(row=>({page,cells:row.sort((a,b)=>a.x-b.x)}))
}
function calendar(s:string){
 if(validDate(s))return s
 const m=/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s)
 const iso=m?m[3]+'-'+m[1].padStart(2,'0')+'-'+m[2].padStart(2,'0'):''
 return validDate(iso)?iso:''
}
export function emptyCandidate(document:DocType):Candidate{
 return {key:crypto.randomUUID(),source:'Manual addition',page:0,evidence:'Entered during review',originalAmounts:[],suggested:'',reason:'Needs confirmation',included:true,document,description:'',kind:'',ref:'',term:'',date:'',amount:'',fee:'',allocations:[]}
}
function classification(description:string,doc:DocType){
 if(doc==='award'){
  if(/work[ -]study/i.test(description))return 'work-study'
  if(/loan/i.test(description))return 'loan'
  if(/scholarship/i.test(description))return 'scholarship'
  if(/grant/i.test(description))return 'grant'
 }else{
  if(/refund|revers|adjustment/i.test(description))return 'review'
  if(/tuition|housing|meal plan|fees?|insurance/i.test(description))return 'charge'
  if(/personal payment|family payment/i.test(description))return 'payment'
  if(/grant|loan|scholarship|disbursement/i.test(description))return 'credit'
 }
 return ''
}
export function extractCandidates(lines:Line[],source:string,document:DocType){
 const result:Candidate[]=[]
 let headers:Cell[]=[],term='',previous='',page=0
 for(const line of lines){
  const text=line.cells.map(c=>c.text.trim()).join(' ').trim()
  if(line.page!==page){headers=[];previous='';page=line.page}
  if(/^(?:academic term|term)\s*:/i.test(text)){term=text.match(termPattern)?.[0]??'';continue}
  if(/\b(description|award name|award type)\b/i.test(text)&&/\b(charge|credit|amount|annual|fall|spring)\b/i.test(text)&&!(text.match(dollars)||[]).length){headers=line.cells;previous='';continue}
  if(/^(?:(?:annual|grand|statement|opening|closing|current|previous|prior|ending|beginning|account)\s+)?(?:total|sub[ -]?total|balance)\b|^amount due\b/i.test(text)){previous='';continue}
  const amounts=text.match(dollars)?.map(v=>v.trim())??[]
  if(!amounts.length){
   // A plain integer is money only when it sits in an explicitly monetary column.
   for(const c of line.cells){
    const h=headers.filter(h=>h.x<=c.x+4).at(-1)?.text
    if(h && (/^(charges?|credits?|amount|annual)$/i.test(h)||termPattern.test(h)) && /^\d[\d,]*$/.test(c.text.trim()))amounts.push(c.text.trim())
   }
   if(!amounts.length){previous=text;continue}
  }
  const fields=new Map<string,string>()
  for(const c of line.cells){
   const h=headers.filter(h=>h.x<=c.x+4).at(-1)
   if(h){const k=h.text.trim().toLowerCase();fields.set(k,[fields.get(k),c.text.trim()].filter(Boolean).join(' '))}
  }
  const value=(...keys:string[])=>keys.map(k=>fields.get(k)).find(Boolean)??''
  const rawDate=value('date','posting date')||text.match(/\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4})\b/)?.[0]||''
  const fallback=text.replace(rawDate,'').replace(dollars,' ').trim()
  const continued=previous && !/total|university|page|balance|student|prepared|issued|letter|statement/i.test(previous) && (!fallback || (!value('description','award name') && classification(previous,document) && !classification(fallback,document)))
  const description=value('description','award name','award type')||(continued?[previous,fallback].filter(Boolean).join(' '):fallback)
  const c=emptyCandidate(document),kind=classification(description,document)
  Object.assign(c,{source,page,evidence:(continued?previous+'\n':'')+text,originalAmounts:amounts,description,ref:value('award id','ref'),date:calendar(rawDate),term:value('term')||term,kind})
  if(document==='award'){
   c.amount=value('annual','annual amount','total award')
   c.allocations=headers.filter(h=>termPattern.test(h.text)).flatMap(h=>{
    const amount=fields.get(h.text.trim().toLowerCase());return amount?[{term:h.text.match(termPattern)![0],amount}]:[]
   })
   c.fee=value('fee %').replace('%','')
  }else{
   const nonzero=(raw:string)=>/^\$?0+(?:\.0{1,2})?$/.test(raw.trim())?'':raw
   const charge=nonzero(value('charge','charges','debit','debits')),credit=nonzero(value('credit','credits','payments'))
   const signed=charge||credit||value('amount')||(amounts.length===1?amounts[0]:'')
   c.amount=signed.replace(/[()$−-]/g,'').trim()
   if(charge&&!credit)c.kind=kind==='review'?'adjustment':'charge'
   else if(credit&&!charge)c.kind=kind==='payment'?'payment':'credit'
   else if(charge&&credit){c.kind='';c.amount=''}
   else if(kind==='review')c.kind=''
   if(/[()−-]/.test(signed))c.kind=''
  }
  if(/^(?:total|sub[ -]?total|balance|amount due)\b/i.test(description))continue
  c.suggested=c.kind;c.reason=c.kind&&c.description&&c.amount&&(document==='award'||c.date&&c.term)?'Ready for review':'Needs confirmation'
  if(!description||!c.kind)c.reason='Unrecognized'
  else if(document==='award'&&!c.allocations.length)c.reason='Needs confirmation: term allocation unknown'
  result.push(c);previous=''
 }
 return result
}
export function checkDuplicates(rows:Candidate[]){
 const seen=new Set<string>()
 return rows.map(c=>{
  const key=JSON.stringify([c.document,c.description.toLowerCase().trim(),c.amount,c.term,c.date,c.kind,c.allocations])
  if(seen.has(key))return {...c,included:false,reason:'Possible duplicate'}
  seen.add(key);return c
 })
}
export function confirmCandidates(rows:Candidate[]):Dataset{
 const awards:Award[]=[],entries:Entry[]=[],choices:Dataset['choices']={}
 for(const c of rows.filter(c=>c.included)){
  const name=c.description.trim();if(!name||!c.amount.trim())throw Error('Each included row needs a description and amount.')
  const amount=parseMoney(c.amount)
  if(c.document==='award'){
   if(!['loan','grant','scholarship','other','work-study'].includes(c.kind))throw Error('Choose an award type for '+name)
   if(c.date&&!validDate(c.date))throw Error('Invalid expected date for '+name)
   const id=c.ref.trim()||c.key
   if(awards.some(a=>a.id===id))throw Error('Duplicate award ID '+id+'. Merge the allocations or exclude the duplicate.')
   if(c.fee && (c.kind!=='loan'||!/^\d+(\.\d{1,3})?$/.test(c.fee)||Number(c.fee)>100))throw Error('Invalid loan fee for '+name)
   const installments=c.allocations.map((i,n)=>{
    if(!i.term.trim())throw Error('Enter the allocation term for '+name)
    return {id:c.key+'-'+n,displayRef:'I'+(n+1),term:i.term.trim(),amount:parseMoney(i.amount),date:c.date}
   })
   if(sum(installments.map(i=>i.amount))>amount)throw Error('Allocations exceed the annual award for '+name)
   awards.push({id,displayRef:c.ref.trim()||'A'+(awards.length+1),name,total:amount,aidType:c.kind as AidType,feePercent:c.fee?Number(c.fee):undefined,partialSchedule:true,installments})
  }else{
   if(!amount||!validDate(c.date)||!c.term.trim())throw Error('Enter a positive amount, term and posting date for '+name)
   if(!['charge','credit','payment','adjustment'].includes(c.kind))throw Error('Confirm the direction of '+name)
   entries.push({id:c.key,displayRef:'T'+(entries.length+1),description:name,term:c.term.trim(),date:c.date,amount,type:c.kind==='charge'||c.kind==='adjustment'?'charge':'credit',awardId:c.ref.trim()})
   if(c.kind==='payment')choices[c.key]={method:'unrelated'}
  }
 }
 if(!awards.length&&!entries.length)throw Error('Include at least one financial record.')
 sum([...entries.map(e=>e.amount),...awards.flatMap(a=>[a.total,...a.installments.map(i=>i.amount)])])
 return {awards,entries,choices}
}
