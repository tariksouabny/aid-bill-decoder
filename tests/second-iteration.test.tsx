import {afterEach,beforeAll,expect,it} from 'vitest'
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react'
import App from '../src/App'
import {example} from '../src/data/scenarios'
import {reconcile,inquiry,pendingMatchStakes} from '../src/engine/reconcile'
import {explain,nextAction} from '../src/engine/guidance'
import {manualDataset,newForm,resumeForm} from '../src/components/ManualEntry'
import {CSV_MAX_BYTES,CSV_MAX_ROWS,importCsv} from '../src/data/import'
import {type Dataset} from '../src/engine/model'
const term='Fall 2026',day='2026-09-15'
const run=(d:Dataset)=>reconcile(d,term,day)
const click=(name:string)=>fireEvent.click(screen.getByRole('button',{name}))
beforeAll(()=>{HTMLDialogElement.prototype.showModal=function(){this.open=true};HTMLDialogElement.prototype.close=function(){this.open=false}})
afterEach(cleanup)
it('keeps an excess separate from another award’s shortfall and withholds the whole forecast',()=>{
 const d=example('Ambiguous award');const initial=run(d)
 d.choices.B3={awardId:'A2',method:'manual'}
 const r=run(d)
 expect(r.balance).toBe(initial.balance)
 expect(r).toMatchObject({outstanding:150000,excess:120000,projection:{status:'pending-review'}})
 expect(nextAction(r).heading).toContain('$1,200.00')
 expect(explain(r,term).map(x=>x.body).join(' ')).toContain('$1,500.00 outstanding')
})
it('shows only a supported conditional pending-match stake',()=>{
 const d=example('Full award letter'),r=run(d)
 expect(pendingMatchStakes(r)).toEqual({now:150000,conditional:30000})
 const unknown=example('Ambiguous award')
 unknown.awards[0].installments=[]
 expect(pendingMatchStakes(reconcile(unknown,term,day))).toEqual({now:reconcile(unknown,term,day).outstanding,conditional:null})
})
it('tracks excessive reversals, replacement credits and the as-of boundary',()=>{
 const d=example('Reversed disbursement'), reversal=d.entries.find(e=>e.id==='B4')!
 d.entries.push({...reversal,id:'second',amount:140000})
 expect(run(d)).toMatchObject({grossCredits:630000,reversed:170000,projection:{status:'pending-review'}})
 expect(run(d).rows[0].net).toBe(-20000)
 d.entries.push({...reversal,id:'replacement',amount:170000,date:'2026-09-16',type:'credit'})
 expect(run(d).rows[0].net).toBe(-20000)
 expect(reconcile(d,term,'2026-09-16').rows[0].status).toBe('Posted')
})
it('generates comparable manual and CSV balances and separates a family payment',()=>{
 const f=newForm(term,day)
 f.term=term
 f.date=day
 Object.assign(f.charges[0],{amount:'1000',date:day})
 Object.assign(f.awards[0],{name:'Loan',id:'L',type:'loan',annual:'500',allocation:'500',fee:'5'})
 f.credits.push({...f.charges[0],id:'P',description:'Family payment',kind:'Family payment',amount:'100'})
 const manual=manualDataset(f),r=run(manual)
 expect(r).toMatchObject({payments:10000,net:0,pending:[],projection:{status:'available',amount:40500}})
 const imported=importCsv('installment_id,award_id,award_name,total_award_amount,term,expected_amount,expected_date,aid_type,fee_percent\nI,L,Loan,500,Fall 2026,500,,loan,1','transaction_id,term,posting_date,description,type,amount,award_id\nT,Fall 2026,2026-09-15,Tuition,charge,1000,\nP,Fall 2026,2026-09-15,Family payment,credit,100,')
 expect(imported.errors).toEqual([]);imported.data.choices.P={method:'unrelated'}
 expect(run(imported.data).projection).toEqual(r.projection)
 manual.entries[1].amount=12000
 expect(resumeForm(f,manual,day).credits[0].amount).toBe('120.00')
})
it('starts a personal entry with a blank term and today as its local date',()=>{
 const f=newForm(term,day)
 const today=new Date()
 const local=`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`
 expect(f.term).toBe('')
 expect(f.date).toBe(local)
})
it('rejects oversized and malformed CSV data while preserving HTML-like names as text',()=>{
 const base='installment_id,award_id,award_name,total_award_amount,term,expected_amount,expected_date,aid_type,fee_percent\nI,A,<img src=x onerror=alert(1)> Grant,500,Fall 2026,500,,grant,\n'
 const parsed=importCsv(base,'transaction_id,term,posting_date,description,type,amount,award_id\n')
 expect(parsed.errors).toEqual([])
 expect(parsed.data.awards[0].name).toBe('<img src=x onerror=alert(1)> Grant')
 expect(importCsv('x'.repeat(CSV_MAX_BYTES+1),'')).toHaveProperty('errors')
 expect(importCsv(Array.from({length:CSV_MAX_ROWS+1},()=>',,,,,,,,').join('\n'),'')).toHaveProperty('errors')
 expect(importCsv(base,'transaction_id,term,posting_date,description,type,amount,award_id\nT,Fall 2026,not-a-date,Tuition,charge,12,A\n').errors.join(' ')).toContain('Invalid ISO date')
})
it('suppresses resolved inquiries and distinguishes an empty statement from a zero balance',()=>{
 const d=example('Fully posted'),r=run(d)
 expect(inquiry(r,term,day)).toBe('')
 expect(nextAction(r).label).toBe('View breakdown')
 expect(reconcile(d,'Spring 2027',day).projection).toEqual({status:'no-statement'})
 d.entries[0].amount=r.credits
 expect(run(d).projection).toEqual({status:'available',amount:0})
})
it('requires a second confirmation for an excess and prints the same conflict in report preview',()=>{
 render(<App/>);click('Review match')
 fireEvent.click(screen.getByRole('radio',{name:/Access Grant Plus/}));click('Confirm match')
 expect(screen.getByRole('alert').textContent).toContain('$1,200.00')
 click('Confirm assignment anyway');click('Export report')
 const report=within(screen.getByRole('dialog'))
 expect(report.getByText(/Projection pending review/)).toBeTruthy()
 expect(report.getByText(/Confirmed net aid/).textContent).toContain('Excess posted aid $1,200.00')
 expect(report.getByRole('button',{name:'Print / Save as PDF'})).toBeTruthy()
})
it('validates manual inputs without losing them and analyzes only after review',()=>{
 render(<App/>);click('Enter my information');const dialog=screen.getByRole('dialog');fireEvent.change(within(dialog).getByLabelText('Academic term'),{target:{value:term}});fireEvent.change(within(dialog).getByLabelText('As-of date'),{target:{value:day}});click('Continue');click('Continue')
 expect(screen.getByRole('alert')).toBeTruthy()
 fireEvent.change(screen.getByLabelText('Amount (USD)'),{target:{value:'1250'}})
 fireEvent.change(screen.getByLabelText('Posting date'),{target:{value:day}})
 click('Continue');click('Remove award');click('Continue');click('Continue');click('Analyze my bill')
 expect(screen.getByText('Your statement says you owe').parentElement?.textContent).toContain('$1,250.00')
 click('Edit my information');click('Continue')
 expect((screen.getByLabelText('Amount (USD)') as HTMLInputElement).value).toBe('1250.00')
})
