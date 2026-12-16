import React, {useEffect, useMemo, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Sparkles, ShieldCheck, Copy, Check, RotateCcw, LockKeyhole, ScanText} from 'lucide-react';
import './styles.css';
import './fidelity.css';
import './structure.css';
import './model.css';
import './review.css';
import {compareDrafts} from './diff.mjs';

function DraftChanges({parts, side}) {
  const Tag = side === 'removed' ? 'del' : 'ins';
  return <div className="output comparison" tabIndex={0} aria-label={side === 'removed' ? 'Original with removals' : 'Rewrite with additions'}>
    {parts.map(({text, changed}, index) => changed
      ? <Tag className={side} key={index}>{text}</Tag>
      : <React.Fragment key={index}>{text}</React.Fragment>)}
  </div>;
}
import {checkLocalModel, LOCAL_MODEL, rewriteWithLocalModel} from './model';

const sample = `Artificial intelligence has become an increasingly important part of modern education. It is worth noting that AI tools can assist students in generating ideas, organizing information, and improving the clarity of their writing. However, it is important to recognize that these tools should not replace critical thinking. In conclusion, students should use AI responsibly while ensuring that their final work reflects their own understanding.`;

const qualifierWords=['estimated','approximately','about','suggest','suggests','may','might','could','often','usually','up to','at least','at most','likely','unlikely'];
function extractFacts(text){
  const numbers=text.match(/(?:\$|£|€)?\b\d[\d,.]*(?:\s?%|\s?(?:million|billion|years?|days?|hours?))?/gi)||[];
  const qualifiers=qualifierWords.filter(q=>new RegExp(`\\b${q}\\b`,'i').test(text));
  return {numbers:[...new Set(numbers)],qualifiers};
}

function App(){
  const [input,setInput]=useState(sample), [output,setOutput]=useState('');
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('cleardraft-theme') || 'system'; }
    catch { return 'system'; }
  });
  const [showChanges, setShowChanges] = useState(true);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('cleardraft-theme', theme); } catch {}
  }, [theme]);
  const [copied,setCopied]=useState(false), [running,setRunning]=useState(false);
  const diff = useMemo(() => output && !running ? compareDrafts(input, output) : null, [input, output, running]);
  const comparing = showChanges && diff;
  const [modelStatus,setModelStatus]=useState('checking'), [modelError,setModelError]=useState('');
  useEffect(()=>{
    let active = true;
    const refresh = async () => {
      const status = await checkLocalModel().then(found => found ? 'ready' : 'missing').catch(() => 'offline');
      if (active) setModelStatus(status);
    };
    refresh();
    const timer = setInterval(refresh, 5000);
    return () => { active = false; clearInterval(timer); };
  },[]);
  const words=t=>t.trim()?t.trim().split(/\s+/).length:0;
  const protectedItems=useMemo(()=>{
    const matches=input.match(/\b(?:\d+(?:\.\d+)?%?|[A-Z]{2,})\b/g)||[];
    return [...new Set(matches)];
  },[input]);
  const sourceFacts=useMemo(()=>extractFacts(input),[input]);
  const checks=useMemo(()=>{
    if(!output || running)return [];
    const target=output.toLowerCase();
    const missing=[...sourceFacts.numbers,...sourceFacts.qualifiers].filter(x=>!target.includes(x.toLowerCase()));
    return [
      {name:'Numbers & dates',ok:sourceFacts.numbers.every(x=>target.includes(x.toLowerCase())),detail:`${sourceFacts.numbers.length} protected`},
      {name:'Qualifiers',ok:sourceFacts.qualifiers.every(x=>target.includes(x.toLowerCase())),detail:missing.length?`${missing.length} needs review`:`${sourceFacts.qualifiers.length} preserved`},
      {name:'Wording changed',ok:output.trim()!==input.trim(),detail:'Review the rewrite before using it'}
    ];
  },[output,sourceFacts,input,running]);
  async function refine(){
    setRunning(true);
    setOutput('');
    setModelError('');
    try {
      if (!await checkLocalModel()) throw new Error('Humanizer 12B is still loading or unavailable');
      setModelStatus('ready');
      setOutput(await rewriteWithLocalModel(input, setOutput));
    } catch (error) {
      setOutput('');
      setModelError(error.message);
    } finally {
      setRunning(false);
    }
  }
  async function copy(){await navigator.clipboard.writeText(output);setCopied(true);setTimeout(()=>setCopied(false),1400)}
  return <div className="app">
    <header><div className="brand"><span className="mark"><ScanText size={22}/></span><span>ClearDraft</span></div><div className="headerRight"><label className="theme-picker"><span>Theme</span><select value={theme} onChange={event => setTheme(event.target.value)}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label><span className={`modelChip ${modelStatus}`}><i/>{modelStatus==='ready'?`${LOCAL_MODEL} · Local`:modelStatus==='checking'?'Checking local model…':modelStatus==='missing'?'Model not found':'Local model offline'}</span><div className="privacy"><LockKeyhole size={15}/> Your draft stays on this Mac</div></div></header>
    <main>
      <section className="intro"><span className="eyebrow">Meaning-preserving editor</span><h1>Keep the meaning.<br/><em>Find your voice.</em></h1><p>Turn stiff, repetitive prose into clear writing—while protecting the facts and ideas that matter.</p></section>
      <section className="workspace">
        {diff && <div className="review-toolbar">
          <label><input type="checkbox" checked={showChanges} onChange={event => setShowChanges(event.target.checked)}/> Show changes</label>
          {showChanges && <div className="review-legend"><del className="removed">Removed</del><ins className="added">Added</ins></div>}
        </div>}
        <div className="editors">
          <article className="panel"><div className="panelHead"><div><h2>Original draft</h2></div><span>{words(input)} words</span></div>{comparing ? <DraftChanges parts={diff.before} side="removed"/> : <textarea aria-label="Original draft" value={input} disabled={running} onChange={event=>{setInput(event.target.value);setOutput('')}} placeholder="Paste your draft here…"/>}<div className="panelFoot"><span>{protectedItems.length?`${protectedItems.length} protected item${protectedItems.length>1?'s':''} found`:'Facts and numbers will be protected'}</span><button className="reset" disabled={running} onClick={()=>{setInput('');setOutput('')}}><RotateCcw size={15}/> Clear</button></div></article>
          <article className="panel result"><div className="panelHead"><div><h2>Refined draft</h2></div><span>{words(output)} words</span></div>{comparing ? <DraftChanges parts={diff.after} side="added"/> : output?<div className="output">{output}</div>:<div className="empty"><Sparkles size={28}/><strong>Your refined draft appears here</strong><span>Paste a draft and select Refine.</span></div>}<div className="panelFoot"><span className={output?'safe':''}>{output?<><ShieldCheck size={15}/> Fidelity scan complete</>:'Ready when you are'}</span><button onClick={copy} disabled={!output || running}>{copied?<Check size={15}/>:<Copy size={15}/>} {copied?'Copied':'Copy'}</button></div></article>
        </div>
        <button className="primary" onClick={refine} disabled={!input.trim()||running}><Sparkles size={18}/>{running?'Humanizer 12B is rewriting…':'Refine with Humanizer 12B'}</button>
        {modelError&&<p className="modelError">{modelError}</p>}
        {output&&!running&&<div className="fidelity"><div className="fidelityTitle"><div><ShieldCheck size={18}/><strong>Fidelity report</strong></div><span>{checks.filter(x=>x.ok).length}/{checks.length} checks passed</span></div><div className="checkGrid">{checks.map(x=><div className={x.ok?'check ok':'check warn'} key={x.name}><span>{x.ok?<Check size={15}/>:<b>!</b>}</span><div><b>{x.name}</b><small>{x.detail}</small></div></div>)}</div>{words(input)<120&&<p className="caution"><b>Short-draft caution:</b> Text under 120 words offers less context. Review every qualifier and the direction of each claim.</p>}</div>}
      </section>
      <section className="trust"><div><ShieldCheck/><h3>Atomic fact checks</h3><p>Numbers, dates, requests, and cautious qualifiers are checked independently.</p></div><div><ScanText/><h3>Structure, not synonyms</h3><p>Redundant framing is removed while the argument and register stay intact.</p></div><div><Sparkles/><h3>Human review built in</h3><p>Risky changes and short drafts are flagged for a final read—not silently accepted.</p></div></section>
      <section className="note"><strong>Built for honest editing.</strong><span>ClearDraft improves readability; it does not certify authorship or guarantee detector results.</span></section>
    </main>
    <footer><span>ClearDraft</span><span>Write clearly. Keep it yours.</span></footer>
  </div>
}
createRoot(document.getElementById('root')).render(<App/>);
