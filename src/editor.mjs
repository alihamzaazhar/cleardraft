import {diffWordsWithSpace} from 'diff';

export function changes(source,result) {
  const groups=[];
  for(const part of diffWordsWithSpace(source,result,{timeout:250}) || [{removed:true,value:source},{added:true,value:result}]) {
    if(!part.added && !part.removed) {
      groups.push({same:part.value});
      continue;
    }
    if(!groups.length || groups.at(-1).same) groups.push({before:'',after:''});
    groups.at(-1)[part.added?'after':'before']+=part.value;
  }
  return groups;
}

export function renderText(groups,votes) {
  return groups.map((g,i)=>g.same ?? (votes[i]==='reject'?g.before:g.after)).join('');
}

export function kept(source,output,locks){
  return locks.every(x=>source.split(x).length===output.split(x).length);
}

export function lockDraft(text,locks) {
  let prefix='HZ_LOCK_';
  while(text.includes(prefix)) prefix='_'+prefix;
  const saved=[];
  const expressions=locks.map(x=>x.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&'));
  const masked=!locks.length ? text : text.replace(new RegExp(expressions.join('|'),'g'),value=>{
    const token='[['+prefix+saved.length+']]';
    saved.push({token,value});
    return token;
  });
  function restore(output,strict=true) {
    for(const {token,value} of saved) {
      if(strict && output.split(token).length!==2) throw Error('A locked passage changed. Try again or shorten the selection.');
      output=output.replaceAll(token,()=>value);
    }
    if(strict && (output.includes(prefix) || !kept(text,output,locks))) throw Error('A locked passage changed. Please retry.');
    return output;
  }
  return {masked,restore};
}

export function verify(a,b) {
  const issues=[];
  for(const [label,pattern] of [
    ['Numbers',/\d+(?:[.,]\d+)*(?:\s?%)?/g],
    ['Acronyms',/\b[A-Z]{2,}\b/g],
    ['Quoted text',/["“][^"”\n]+["”]/g],
    ['Certainty or conditions',/\b(?:may|might|could|estimated|approximately|suggests?|unless|only|at least|at most|must|should|if)\b/gi],
    ['Negation',/\b(?:no|never|not|without|neither|cannot|[\w]+n['’]t)\b/gi],
    ['Intent or outcome',/\b(?:as desired|as intended|on purpose|intentionally|deliberately|failed|succeeded|increased|decreased)\b/gi]
  ]){
    const left=a.match(pattern)||[], right=b.match(pattern)||[];
    const missing=left.filter(x=>{
      const i=right.findIndex(y=>y.toLowerCase()===x.toLowerCase());
      if(i<0)return true;
      right.splice(i,1);
      return false;
    });
    if(missing.length || right.length) issues.push([label,missing.join(', '),right.join(', ')]);
  }
  return issues;
}
