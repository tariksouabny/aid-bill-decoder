import {useState} from 'react'
import {decodeWorkspace,savedWorkspaces,writeWorkspaces,WORKSPACE_STORAGE_KEY,type Workspace} from '../data/workspace'
export function Workspaces({current,load,mark,forget}:{current:Workspace;load:(w:Workspace)=>void;mark:(name:string,saved:boolean)=>void;forget:()=>void}){
 const [name,setName]=useState(current.name),[notice,set]=useState(''),[,refresh]=useState(0)
 let saved:Workspace[]=[],available=true
 try{saved=savedWorkspaces(window.localStorage)}catch{available=false}
 function action(f:()=>void){try{f();refresh(n=>n+1)}catch(e){set(e instanceof Error?e.message:String(e))}}
 return <><p>Guest records are temporary. Saving keeps a copy in this browser on this device. Anyone using this browser profile may be able to open it. No account or cloud sync.</p>
 <p className="shared-computer-warning" role="note">On a shared computer, saved workspaces remain in this browser profile and may be readable by another user of that profile.</p>
 <label>Workspace name<input value={name} maxLength={100} onChange={e=>setName(e.target.value)}/></label>
 <div className="actions"><button className="primary" disabled={!available||!name.trim()} onClick={()=>action(()=>{
 const w=decodeWorkspace(JSON.stringify({...current,name:name.trim()})),items=savedWorkspaces(window.localStorage)
 if(items.some(x=>x.name===w.name)&&!confirm('Replace the saved copy of '+w.name+'?'))return
 writeWorkspaces(window.localStorage,[...items.filter(x=>x.name!==w.name),w]);mark(w.name,true);set('Saved on this device.')
 })}>Save on this device</button>
 <button disabled={!name.trim()} onClick={()=>action(()=>{const json=JSON.stringify({...current,name:name.trim()},null,2);decodeWorkspace(json);const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='AidTrace-workspace.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)})}>Export JSON</button></div>
 <label>Restore workspace JSON<input type="file" accept="application/json,.json" onChange={async e=>{const f=e.target.files?.[0];if(!f)return;try{if(f.size>2_000_000)throw Error('Workspace exceeds 2 MB.');const w=decodeWorkspace(await f.text());if(confirm('Replace current records with '+w.name+'?'))load(w)}catch(e){set(String(e))}}}/></label>
 {!available&&<p>Browser storage is unavailable. Export JSON to keep a copy.</p>}
 {saved.map(w=><section className="detail" key={w.name}><h3>{w.name}</h3><small>{w.term} · Saved on this device</small><div className="actions"><button onClick={()=>{if(confirm('Load '+w.name+' and replace current records?'))load(w)}}>Load</button>
 <button onClick={()=>action(()=>{const updated=prompt('New workspace name',w.name)?.trim();if(!updated||updated===w.name)return;const items=savedWorkspaces(window.localStorage);if(items.some(x=>x.name===updated))throw Error('Name already in use.');writeWorkspaces(window.localStorage,items.map(x=>x.name===w.name?{...x,name:updated}:x));if(current.name===w.name)mark(updated,false)})}>Rename</button>
 <button onClick={()=>action(()=>{if(confirm('Delete the saved copy of '+w.name+'?'))writeWorkspaces(window.localStorage,savedWorkspaces(window.localStorage).filter(x=>x.name!==w.name))})}>Delete</button></div></section>)}
 <button onClick={()=>action(()=>{if(!confirm('Clear all AidTrace records saved in this browser and reset the dashboard?'))return;window.localStorage.removeItem(WORKSPACE_STORAGE_KEY);forget()})}>Clear all local records</button><p role="status">{notice}</p></>
}
