import React,{useState,useEffect,useRef,useMemo} from 'react';
import {createRoot} from 'react-dom/client';
import {Feather,ChevronDown,Plus,PanelLeft,Lock,Copy,History,Trash2,Check,X,ShieldCheck,PenLine,Layers,Monitor,Sun,Moon} from 'lucide-react';
import {changes,renderText,lockDraft,kept,verify} from './editor.mjs';
import {checkLocalModel,rewriteWithLocalModel} from './model';
import './studio.css?studio=21';

const fresh=()=>({id:crypto.randomUUID(),source:'',locks:[],versions:[],index:0});
const words=t=>t.trim()?t.trim().split(/\s+/).length:0;
function read(key,fallback){
  try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}
}

function Studio(){
  const [history,setHistory]=useState(()=>read('cd-history',[]));
  const [doc,setDoc]=useState(()=>history[0]||fresh());
  const [open,setOpen]=useState(innerWidth>960);
  const [theme,setTheme]=useState(()=>read('cd-theme',localStorage.getItem('cleardraft-theme')||'system'));
  const [ready,setReady]=useState(false);
  const [count,setCount]=useState(3);
  const [busy,setBusy]=useState(0);
  const [stream,setStream]=useState('');
  const [error,setError]=useState('');
  const [highlight,setHighlight]=useState(true);
  const [copied,setCopied]=useState(false);
  const area=useRef(), controller=useRef();
  const {source,locks,versions,index}=doc;
  const version=versions[index];
  const votes=version?.votes||{};
  const groups=useMemo(()=>version?changes(source,version.text):[],[source,version?.text]);
  const edits=groups.map((g,i)=>g.same?null:i).filter(i=>i!==null);
  const output=renderText(groups,votes);
  const issues=version?verify(source,output):[];
  useEffect(()=>{
    const refresh=()=>checkLocalModel().then(setReady).catch(()=>setReady(false));
    refresh();
    const id=setInterval(refresh,10000);
    return ()=>clearInterval(id);
  },[]);
  useEffect(()=>{
    try{
      localStorage.setItem('cd-theme',JSON.stringify(theme));
      localStorage.setItem('cd-history',JSON.stringify(history));
    }catch{setError('Browser storage is full. Delete an older rewrite to save new edits.')}
  },[theme,history]);
  function save(next){
    setDoc(next);
    setHistory(old=>[next,...old.filter(item=>item.id!==next.id)].slice(0,30));
  }
  function load(next){
    setDoc(next);
    setError('');
    setCopied(false);
    if(innerWidth<=960)setOpen(false);
  }
  function lock(){
    const {selectionStart,selectionEnd}=area.current;
    const value=source.slice(selectionStart,selectionEnd).trim();
    if(!value)return setError('Select a passage in the original draft first.');
    if(locks.some(x=>x.includes(value)||value.includes(x)))return setError('This selection overlaps an existing lock.');
    setDoc({...doc,locks:[...locks,value]});
    setError('');
  }
  async function run(){
    controller.current=new AbortController();
    const signal=controller.current.signal;
    const {masked,restore}=lockDraft(source,locks);
    const next={...fresh(),source,locks};
    setDoc(next);
    setError('');
    setCopied(false);
    setHighlight(true);
    try{
      for(let i=1;i<=count;i++){
        setBusy(i);
        setStream('');
        let text;
        for(let attempt=0;attempt<3;attempt++){
          const raw=await rewriteWithLocalModel(masked,t=>setStream(restore(t,false)),signal);
          try{text=restore(raw)}catch(e){if(attempt===2)throw e;continue}
          if(!next.versions.some(v=>v.text===text))break;
          if(attempt===2)throw Error('The model repeated an earlier version. Kept the distinct rewrites.');
        }
        next.versions=[...next.versions,{text,votes:{}}];
        next.index=next.versions.length-1;
        save({...next,time:Date.now()});
      }
    }catch(e){if(!signal.aborted)setError(e.message)}
    finally{setBusy(0);setStream('')}
  }
  function decide(i,value){
    const updated={...votes,[i]:votes[i]===value?null:value};
    if(!kept(source,renderText(groups,updated),locks))return setError('This edit would change a locked passage.');
    setError('');
    save({...doc,versions:versions.map((v,j)=>j===index?{...v,votes:updated}:v)});
  }
  async function copy(){
    try{await navigator.clipboard.writeText(output);setCopied(true);setTimeout(()=>setCopied(false),1600)}
    catch{setError('Clipboard unavailable. Switch to plain text and select the rewrite.')}
  }
  return <div className="shell" data-theme={theme}>
    {open&&<aside>
      <div className="brand"><Feather/> ClearDraft</div>
      <button className="new" disabled={!!busy} onClick={()=>load(fresh())}><Plus/> New draft</button>
      <h3><History/> Recent rewrites</h3>
      {!history.length&&<p>Your last 30 rewrites will appear here.</p>}
      {history.map(item=><div className={'row '+(item.id===doc.id?'active':'')} key={item.id}>
        <button disabled={!!busy} onClick={()=>load(item)}><strong>{item.source}</strong><small>{new Date(item.time).toLocaleString()} · {item.versions.length} saved</small></button>
        <button aria-label="Delete rewrite" disabled={!!busy} onClick={()=>{setHistory(history.filter(h=>h.id!==item.id));if(item.id===doc.id)load(fresh())}}><Trash2/></button>
      </div>)}
      <div className="themes">{[['system',Monitor],['light',Sun],['dark',Moon]].map(([name,Icon])=><button title={name} aria-label={name} key={name} aria-pressed={theme===name} onClick={()=>setTheme(name)}><Icon/></button>)}</div>
    </aside>}
    <main>
      <header><button aria-label="Toggle sidebar" onClick={()=>setOpen(!open)}><PanelLeft/></button> {open?'Workspace':'ClearDraft'}
      <span className="status"><i className={ready?'online':''}/>Humanizer 12B · {ready?'Local':'Offline'}</span></header>
      <section>
        <div className="toolbar"><h1>Rewrite studio</h1>
        <div className="actions"><span className="variation-picker"><span aria-hidden="true">{count} variation{count > 1 ? "s" : ""}</span><select aria-label="Number of variations" disabled={!!busy} value={count} onChange={e=>setCount(+e.target.value)}>{[1,2,3].map(n=><option key={n} value={n}>{n} variation{n>1?'s':''}</option>)}</select><ChevronDown aria-hidden="true" size={16}/></span>
        {busy?<button className="primary" onClick={()=>controller.current.abort()}>Stop · {busy}/{count}</button>:<button className="primary" disabled={!source.trim()||!ready} onClick={run}><Feather/> Rewrite</button>}</div></div>
        {error&&<p role="alert">{error}</p>}
        <div className="panes">
          <article><header><PenLine/> Original <small>{words(source)} words</small></header>
          <textarea aria-label="Original draft" ref={area} disabled={!!busy} placeholder="Paste or type your draft here…" value={source} onChange={e=>{
            const text=e.target.value;
            setDoc({...fresh(),source:text,locks:locks.filter(x=>text.includes(x))});
            setError('');
          }}/>
          <footer><button disabled={!!busy} onClick={lock}><Lock/> Lock selection</button>
          <button disabled={!!busy} onClick={()=>load(fresh())}>Clear</button></footer>
          </article>
          <article><header><Layers/> Rewrite
          {!busy&&versions.map((v,j)=><button key={j} aria-label={'Variation '+(j+1)} aria-pressed={j===index} onClick={()=>load({...doc,index:j})}>{j+1}</button>)}
          <small>{words(busy?stream:output)} words</small></header>
          <div className="result">{busy?stream||'Writing locally…':!version?<div className="empty"><Feather/>Your rewrite will appear here</div>:!highlight?output:groups.map((g,i)=>g.same??<React.Fragment key={i}>
            {votes[i]!=='accept'&&g.before&&(votes[i]==='reject'?g.before:<del>{g.before}</del>)}
            {votes[i]!=='reject'&&g.after&&(votes[i]==='accept'?g.after:<ins>{g.after}</ins>)}
          </React.Fragment>)}</div>
          <footer><label><input type="checkbox" checked={highlight} onChange={()=>setHighlight(!highlight)}/> Show changes</label>
          <button disabled={!output||!!busy} onClick={copy}><Copy/>{copied?'Copied':'Copy'}</button></footer>
          </article>
        </div>
        <div className="locks"><Lock/>{locks.length?'Locked passages':'Select text in the original to keep it word for word.'}
        {locks.map(x=><button key={x} disabled={!!busy} onClick={()=>setDoc({...doc,locks:locks.filter(y=>y!==x)})}>{x}<X/></button>)}</div>
        {version&&!busy&&<div className="review">
          <article><header>Review changes <small>{edits.filter(i=>!votes[i]).length} pending</small></header>
          {!edits.length&&<p>Identical wording.</p>}
          {edits.map(i=><div key={i} className="edit"><div><del>{groups[i].before}</del> <ins>{groups[i].after}</ins></div>
          <button aria-pressed={votes[i]==='accept'} title="Accept" onClick={()=>decide(i,'accept')}><Check/></button>
          <button aria-pressed={votes[i]==='reject'} title="Reject" onClick={()=>decide(i,'reject')}><X/></button></div>)}</article>
          <article><header><ShieldCheck/> Meaning review</header>
          <p>Checks numbers, quotes, acronyms, qualifiers, negation and intent. Review claims manually.</p>
          {!issues.length&&<p>No tracked differences found.</p>}
          {issues.map(([label,left,right])=><div className="issue" key={label}><strong>{label}</strong><div><del>{left}</del> <ins>{right}</ins></div></div>)}</article>
        </div>}
      </section>
    </main>
  </div>
}
createRoot(document.getElementById('root')).render(<Studio/>);
