import {PDFDocument,StandardFonts,rgb} from 'pdf-lib'
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
const green=rgb(.06,.30,.23), ink=rgb(.1,.17,.15)
async function documentFile(filename,title,subhead,columns,headers,rows,notes){
 const pdf=await PDFDocument.create(),p=pdf.addPage([700,800])
 const regular=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold),serif=await pdf.embedFont(StandardFonts.TimesRoman)
 const text=(s,x,y,size=11,font=regular,color=ink)=>p.drawText(s,{x,y,size,font,color})
 p.drawRectangle({x:0,y:716,width:700,height:84,color:green})
 text('FERNBRIDGE UNIVERSITY',38,757,19,bold,rgb(1,1,1));text('Student Financial Services',38,735,11,regular,rgb(.84,.93,.86))
 text(title,38,658,29,serif);text('SYNTHETIC EXAMPLE  /  NOT AN OFFICIAL RECORD',38,630,10,bold,green)
 text('Prepared for: Avery Sample',38,584);text('Issued: 2026-09-15',445,584)
 text(subhead,38,554);p.drawLine({start:{x:38,y:530},end:{x:662,y:530},thickness:1,color:green})
 headers.forEach((s,i)=>text(s,columns[i],496,10,bold))
 rows.forEach((row,n)=>{const y=459-n*43;row.forEach((s,i)=>{if(s)text(s,columns[i],y,10)});p.drawLine({start:{x:38,y:y-13},end:{x:662,y:y-13},thickness:.5,color:rgb(.84,.88,.85)})})
 notes.forEach((s,i)=>text(s,38,230-i*24))
 text('Fictional student and university. For an AidTrace demonstration only.',38,60,10,regular,green)
 await writeFile(join('public','samples',filename),await pdf.save())
}
await documentFile('award-letter.pdf','Financial aid award letter','Award year: 2026-2027',[38,199,252,346,460,580],['Award name','Ref','Annual','Fall 2026','Spring 2027','Fee %'],[
 ['Access Grant','A1','$3,000.00','$1,500.00','$1,500.00',''],['Access Grant Plus','A2','$4,800.00','$4,800.00','',''],['Direct Loan','A3','$5,500.00','$2,750.00','$2,750.00','1.057%'],['Federal Work-Study','A4','$2,500.00','$1,250.00','$1,250.00','']],['Annual total: $15,800.00','Work-study is earned as wages. Loan allocations are before applicable fees.'])
await documentFile('billing-statement.pdf','University billing statement','Academic term: Fall 2026',[38,128,358,453,555],['Date','Description','Charge','Credit','Award ID'],[
 ['2026-09-01','Tuition','$11,400.00','',''],['2026-09-10','Access Grant Plus Disbursement','','$4,800.00','A2'],['2026-09-10','Access Grant','','$1,200.00',''],['2026-09-10','Direct Loan','','$2,720.94','A3']],['Statement balance: $2,679.06','Credits shown here are posted, not projected.'])
