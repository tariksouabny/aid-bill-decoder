import type {Dataset,Entry} from '../engine/model'
export const scenarios=['Partial disbursement','Fully posted','Reversed disbursement','Ambiguous award','Upcoming award','Split disbursement','Full award letter'] as const
export function example(scenario:string):Dataset {
  const term='Fall 2026', date='2026-09-10'
  if(scenario==='Full award letter') return {entries:[
    {id:'B1',term,date:'2026-09-01',description:'Tuition',type:'charge',amount:1140000,awardId:''},
    {id:'B2',term,date,description:'Access Grant Plus Disbursement',type:'credit',amount:480000,awardId:'A2'},
    {id:'B3',term,date,description:'Access Grant',type:'credit',amount:120000,awardId:''},
    {id:'B4',term,date,description:'Direct Loan',type:'credit',amount:272094,awardId:'A3'}],choices:{},awards:[
    {id:'A1',name:'Access Grant',total:300000,aidType:'grant',installments:[{id:'I1',term, date,amount:150000},{id:'I2',term:'Spring 2027',date:'2027-01-15',amount:150000}]},
    {id:'A2',name:'Access Grant Plus',total:480000,aidType:'grant',installments:[{id:'I3',term,date,amount:480000}]},
    {id:'A3',name:'Direct Loan',total:550000,aidType:'loan',feePercent:1.057,installments:[{id:'I4',term,date,amount:275000},{id:'I5',term:'Spring 2027',date:'2027-01-15',amount:275000}]},
    {id:'A4',name:'Federal Work-Study',total:250000,aidType:'work-study',installments:[{id:'I6',term,date,amount:125000},{id:'I7',term:'Spring 2027',date:'2027-01-15',amount:125000}]}]}
  const entries:Entry[]=[
    {id:'B1',term,date:'2026-09-01',description:'Tuition',type:'charge',amount:840000,awardId:''},
    {id:'B2',term,date,description:'Access Grant Plus Disbursement',type:'credit',amount:480000,awardId:'A2'},
    {id:'B3',term,date,description:'Access Grant',type:'credit',amount:120000,awardId:''}]
  const grant=entries[2]
  if(scenario===scenarios[1] || scenario===scenarios[2]) Object.assign(grant,{amount:150000,awardId:'A1'})
  if(scenario===scenarios[2]) entries.push({...grant,id:'B4',type:'charge',description:'Access Grant adjustment',date:'2026-09-12',amount:30000})
  if(scenario===scenarios[3]) grant.description='Access grant program credit'
  if(scenario===scenarios[5]) {
    Object.assign(grant,{amount:70000,awardId:'A1'})
    entries.push({...grant,id:'B4',amount:50000})
  }
  return {entries,choices:{},awards:[
    {id:'A1',name:'Access Grant',total:300000,aidType:'grant',installments:[{id:'I1',term,date,amount:150000},{id:'I2',term:'Spring 2027',date:'2027-01-15',amount:150000}]},
    {id:'A2',name:'Access Grant Plus',total:480000,aidType:'grant',installments:[{id:'I3',term,date,amount:480000}]}]}
}
