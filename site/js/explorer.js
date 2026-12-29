export async function readTable(kind,signal){
 const compressed=kind==='assertions';
 const res=await fetch('./data/explorer/'+kind+'.json'+(compressed?'.gz':''),{signal});
 if(!res.ok)throw Error('Table unavailable');
 if(!compressed)return res.json();
 return new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).json()
}
const value=v=>v==null?'':Array.isArray(v)&&v.every(x=>typeof x==='string')?v.join(', '):typeof v==='object'?JSON.stringify(v):String(v);
const label=k=>k.replaceAll('_',' ');
function el(parent,tag,text){
 const child=document.createElement(tag);if(text!=null)child.textContent=text;parent.append(child);return child;
}
function button(parent,name,action){
 const b=el(parent,'button',name);b.onclick=action;return b
}
export function sheets(root){
 const summary=document.createElement('div');summary.className='summaries';
 root.querySelector('.scope').after(summary);
 function summaries(host,rows,keys,onpick){
  host.replaceChildren();
  for(const key of keys){
   const freq=new Map();
   for(const row of rows){const s=value(row[key])||'Unreported';freq.set(s,(freq.get(s)||0)+1)}
   const sorted=[...freq].sort((a,b)=>b[1]-a[1]).slice(0,6);
   const wrap=el(host,'div');el(wrap,'strong',label(key));
   for(const [v,n] of sorted){
    const b=button(wrap,'',()=>onpick(key,v));b.title=v;
    el(b,'span',v);el(b,'b',n);b.style.setProperty('--pct',100*n/rows.length+'%')
   }
  }
 }
 return (rows,pick)=>summaries(summary,rows,['year','screening_role','capability_level'],pick)
}
