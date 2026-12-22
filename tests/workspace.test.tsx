import {afterEach,beforeAll,expect,it} from 'vitest'
import {act,cleanup,fireEvent,render,screen,within} from '@testing-library/react'
import App from '../src/App'

beforeAll(()=>{
  HTMLDialogElement.prototype.showModal=function(){this.open=true}
  HTMLDialogElement.prototype.close=function(){this.open=false}
})
afterEach(cleanup)
const click=(name:string)=>fireEvent.click(screen.getByRole('button',{name}))
it('does not offer a stale file pair for confirmation after selection changes',async()=>{
  render(<App/>)
  click('Import data')
  let finish:(s:string)=>void=()=>{}
  const oldFile={text:()=>new Promise<string>(resolve=>{finish=resolve})}
  const awards=screen.getByLabelText('Awards CSV')
  fireEvent.change(awards,{target:{files:[oldFile]}})
  fireEvent.change(screen.getByLabelText('Statement CSV'),{target:{files:[{text:async()=>'transaction_id,term,posting_date,description,type,amount,award_id\nB,T,2026-01-01,Fee,charge,1,'}]}})
  click('Preview import')
  fireEvent.change(awards,{target:{files:[]}})
  await act(async()=>finish('installment_id,award_id,award_name,total_award_amount,term,expected_amount,expected_date\nI,A,Grant,1,T,1,'))
  expect(screen.queryByRole('button',{name:'Confirm import'})).toBeNull()
  click('Close')
  expect(screen.getByRole('button',{name:'$2,400.00'})).toBeTruthy()
})
it('confirms a credit, edits it to full coverage and resets the original example',()=>{
  render(<App/>)
  click('Review match')
  click('Confirm match')
  expect(screen.getByRole('button',{name:/Remaining expected aid/}).textContent).toContain('$300.00')
  expect(screen.getByRole('button',{name:/Conditional balance.*If remaining/}).textContent).toContain('$2,100.00')
  const row=screen.getByRole('row',{name:/B3/})
  fireEvent.click(within(row).getByRole('button',{name:'Edit'}))
  fireEvent.change(screen.getByLabelText('Amount (USD)'),{target:{value:'1500'}})
  click('Save transaction')
  click('Draft inquiry')
  expect((screen.getByLabelText('Editable inquiry') as HTMLTextAreaElement).value).not.toContain('$300.00')
  click('Close')
  click('Reset current example')
  expect(screen.getByRole('button',{name:'Review match'})).toBeTruthy()
})
