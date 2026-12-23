import {getDocument,GlobalWorkerOptions} from 'pdfjs-dist'
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import {linesFromCells,extractCandidates,type DocType,type Line} from './pdfRecords'
GlobalWorkerOptions.workerSrc=worker
export async function readPdf(file:File,type:DocType){
 if(file.size>12*1024*1024)throw Error(file.name+': limit 12 MB per PDF.')
 const task=getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,useSystemFonts:true})
 try {
  const doc=await task.promise
  if(doc.numPages>30)throw Error('Limit 30 pages per document.')
  const lines:Line[]=[]
  for(let n=1;n<=doc.numPages;n++){
   const p=await doc.getPage(n),content=await p.getTextContent()
   lines.push(...linesFromCells(n,content.items.flatMap(item=>'str' in item?[{text:item.str,x:item.transform[4],y:item.transform[5]}]:[])))
   p.cleanup()
  }
  if(!lines.length)throw Error('No selectable text. Scanned documents require manual entry; OCR is not available.')
  const rows=extractCandidates(lines,file.name,type)
  if(!rows.length)throw Error('No recognizable financial rows. Enter records manually or try a text-based PDF.')
  return rows
 }catch(error){
  if(error instanceof Error && error.name==='PasswordException')throw Error('Password-protected PDF. Use an unlocked copy or manual entry.')
  throw error
 }finally{await task.destroy()}
}
