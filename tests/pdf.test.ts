// @vitest-environment node
import {readFileSync} from 'node:fs'
import {it,expect} from 'vitest'
import {getDocument} from 'pdfjs-dist/legacy/build/pdf.mjs'
import {checkDuplicates,confirmCandidates,extractCandidates,linesFromCells,type DocType,type Line} from '../src/data/pdfRecords'
import {reconcile} from '../src/engine/reconcile'
async function extract(name:string,kind:DocType){
 const doc=await getDocument({data:new Uint8Array(readFileSync('public/samples/'+name)),useSystemFonts:true}).promise
 try{
  const lines:Line[]=[]
  for(let i=1;i<=doc.numPages;i++){
   const content=await (await doc.getPage(i)).getTextContent()
   lines.push(...linesFromCells(i,content.items.flatMap(x=>'str' in x?[{text:x.str,x:x.transform[4],y:x.transform[5]}]:[])))
  }
  return extractCandidates(lines,'changed-name.pdf',kind)
 }finally{await doc.destroy()}
}
it('extracts both real PDF byte streams and reconciles their confirmed rows',async()=>{
 const awards=await extract('award-letter.pdf','award'),entries=await extract('billing-statement.pdf','statement')
 expect(awards).toHaveLength(4);expect(entries).toHaveLength(4)
 const data=confirmCandidates([...awards,...entries]),r=reconcile(data,'Fall 2026','2026-09-15')
 expect(r).toMatchObject({annual:1580000,otherTerms:550000,wages:125000,fees:2906,expected:902094,charges:1140000,credits:872094,balance:267906,projection:{status:'pending-review'}})
 data.choices[r.pending[0].entry.id]={method:'manual',awardId:'A1'}
 expect(reconcile(data,'Fall 2026','2026-09-15')).toMatchObject({remaining:30000,projection:{amount:237906}})
})
it('requires corrections on signed rows with no direction; excludes duplicate copies and balances',()=>{
 const lines=['Term: Spring 2027','01/15/2027 Outside scholarship ($421.19)','Balance: $999.00'].map(text=>({page:2,cells:[{text,x:10,y:10}]}))
 const rows=extractCandidates(lines,'another.pdf','statement')
 expect(rows).toHaveLength(1);expect(rows[0]).toMatchObject({amount:'421.19',kind:'',date:'2027-01-15',page:2})
 expect(()=>confirmCandidates(rows)).toThrow()
 rows[0].kind='credit';const both=checkDuplicates([...rows,{...rows[0],key:'second'}])
 expect(both[1].included).toBe(false);expect(confirmCandidates(both).entries[0].amount).toBe(42119)
 rows[0].amount='12.345';expect(()=>confirmCandidates(rows)).toThrow()
})
it('rejects truncated or password-protected PDF input with a readable error',async()=>{
 const {readPdf}=await import('../src/data/readPdf')
 await expect(readPdf(new File(['%PDF-1.4\ntruncated'], 'truncated.pdf',{type:'application/pdf'}),'statement')).rejects.toThrow()
})
it('recognizes whole-dollar charge columns and does not silently reverse a signed debit',()=>{
 const cells=(parts:string[])=>({page:1,cells:parts.map((text,i)=>({text,x:i*100,y:10}))})
 const rows=extractCandidates([cells(['Term: Fall 2026']),cells(['Date','Description','Charge','Credit']),cells(['2026-09-02','Meal plan','420','0.00']),cells(['2026-09-03','Tuition correction','($450.00)',''])],'billing.pdf','statement')
 expect(rows[0]).toMatchObject({kind:'charge',amount:'420',term:'Fall 2026'})
 expect(rows[1].kind).toBe('')
 expect(()=>confirmCandidates(rows)).toThrow()
})


