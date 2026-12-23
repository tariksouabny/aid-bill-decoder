import {useEffect,useState} from 'react'
import type {Result} from '../engine/reconcile'
import {usd} from '../engine/model'
export function Tour({r,close}:{r:Result;close:()=>void}){
 const [step,set]=useState(0)
 const steps=[
 ['.answers section:first-child','Read the recorded balance','This amount uses posted transactions only. Matching an award never changes it.'],
 ['.breakdown-math','Read the term allocation','Compare the annual package with the funds that can actually credit this term.'],
 ['.answers section:last-child','Review the next action',r.pending.length?'Use Review match to compare the unresolved entry with the award schedule.':'The recommendation follows the records currently on screen.'],
 ['#awards','Find the difference',r.pending.length?'Confirm the correct award, then compare expected and net posted amounts.':usd(r.outstanding)+' outstanding across scheduled awards. Review any flagged rows separately.'],
 ['.due-summary','Check the timing','Add a bill due date to see the amount owed now, aid still expected, and the estimated balance if it posts.'],
 ['.report-actions','Take the result with you','Open the explanation or print the reconciliation report.']]
 const [selector,title,body]=steps[step]
 useEffect(()=>{const el=document.querySelector(selector);el?.classList.add('tour-focus');el?.scrollIntoView({block:'center'});return ()=>el?.classList.remove('tour-focus')},[selector])
 return <aside className="tour-box" aria-label="Guided tour" aria-live="polite"><small>Tour · {step+1} of {steps.length}</small><h3>{title}</h3><p>{body}</p><div className="actions"><button onClick={close}>Skip tour</button><button disabled={!step} onClick={()=>set(step-1)}>Back</button><button className="primary" onClick={()=>step===steps.length-1?close():set(step+1)}>{step===steps.length-1?'Finish':'Next'}</button></div></aside>
}
