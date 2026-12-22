import {afterEach,beforeAll,expect,it} from 'vitest'
import {act,cleanup,fireEvent,render,screen,within} from '@testing-library/react'
import App from '../src/App'

beforeAll(()=>{
  HTMLDialogElement.prototype.showModal=function(){this.open=true}
  HTMLDialogElement.prototype.close=function(){this.open=false}
})
afterEach(cleanup)
const click=(name:string)=>fireEvent.click(screen.getByRole('button',{name}))
it('opens the full award letter with an exact bill balance and aid-type guidance',()=>{
  render(<App/>)
  expect((screen.getByLabelText('Try an example') as HTMLSelectElement).value).toBe('Full award letter')
  expect((screen.getByLabelText('As of date') as HTMLInputElement).value).toBe('2026-09-15')
  expect(screen.getByText('Your statement says you owe').parentElement?.textContent).toContain('$2,679.06')
  expect(screen.getByText('Still expected',{selector:'.answers h2'}).parentElement?.textContent).toContain('$1,500.00')
  expect(screen.getByText('Annual total').textContent).toContain('$15,800.00')
  expect(screen.getByText((_,element)=>Boolean(element?.matches('.breakdown-math strong')&&element.textContent?.includes('Expected this term'))).textContent).toContain('$9,020.94')
  expect(screen.getByText((_,element)=>Boolean(element?.matches('.breakdown-totals span')&&element.textContent?.startsWith('Posted'))).textContent).toContain('$7,520.94')
  expect(screen.getByText('Paid as wages for hours worked. Not expected on your bill.')).toBeTruthy()
  click('Explain Direct Loan')
  expect(screen.getByText((_,element)=>element?.textContent==='Estimated bill credit: $2,750.00 gross − $29.06 fee = $2,720.94 net.')).toBeTruthy()
})
it('does not offer work-study as a bill match and shows loan net in the picker',()=>{
  render(<App/>)
  click('Review match')
  expect(screen.queryByRole('radio',{name:/Federal Work-Study/})).toBeNull()
  expect(screen.getByRole('radio',{name:/Direct Loan.*Estimated net \$2,720.94/})).toBeTruthy()
})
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
  expect(screen.getByText('Your statement says you owe',{selector:'.answers h2'}).parentElement?.textContent).toContain('$2,679.06')
})
it('confirms a credit, edits it to full coverage and resets the original example',()=>{
  render(<App/>)
  click('Review match')
  click('Confirm match')
  expect(screen.getByText('Still expected',{selector:'.answers h2'}).parentElement?.textContent).toContain('$300.00')
  expect(screen.getByRole('button',{name:/Balance if expected aid posts/}).textContent).toContain('$2,379.06')
  const row=screen.getByRole('row',{name:/B3/})
  fireEvent.click(within(row).getByRole('button',{name:'Edit'}))
  fireEvent.change(screen.getByLabelText('Amount (USD)'),{target:{value:'1500'}})
  click('Save transaction')
  click('Draft question')
  expect((screen.getByLabelText('Editable inquiry') as HTMLTextAreaElement).value).not.toContain('$300.00')
  click('Close')
  click('Reset current example')
  expect(screen.getByRole('button',{name:'Review match'})).toBeTruthy()
})
