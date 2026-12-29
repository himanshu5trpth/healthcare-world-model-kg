export async function readTable(kind,signal){
 const compressed=kind==='assertions';
 const res=await fetch('./data/explorer/'+kind+'.json'+(compressed?'.gz':''),{signal});
 if(!res.ok)throw Error('Table unavailable');
 if(!compressed)return res.json();
 return new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).json()
}
const collections={matrix:'All fields',assertions:'Assertions',evidence_fragments:'Evidence',entities:'Entities',relation_assertions:'Relations',metric_results:'Metrics',capability_assessments:'Capabilities',readiness_assessments:'Readiness',gate_assessments:'Gates',limitations:'Limitations'};
const value=v=>v==null?'':Array.isArray(v)&&v.every(x=>typeof x==='string')?v.join(', '):typeof v==='object'?JSON.stringify(v):String(v);
const label=k=>k.replaceAll('_',' ');
function el(parent,tag,text){
 const child=document.createElement(tag);if(text!=null)child.textContent=text;parent.append(child);return child;
}
function button(parent,name,action){
 const b=el(parent,'button',name);b.onclick=action;return b
}
export function sheets(root,records,selection,inspect,popup,exportRows){
 const tabs=document.createElement('div'),panel=document.createElement('div'),original=document.createElement('div');
 tabs.className='row data-tabs';panel.hidden=true;
 original.append(...root.childNodes);root.append(tabs,original,panel);
 const overview=button(tabs,'Papers',()=>open('papers'));
 overview.setAttribute('aria-pressed',true);
 const index=new Map(records.map(r=>[r.paper_record_id,r]));
 const summary=document.createElement('div');summary.className='summaries';
 original.querySelector('.scope').after(summary);
 let request;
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
 for(const [k,name] of Object.entries(collections))button(tabs,name,()=>open(k));
 async function open(kind){
  request?.abort();request=new AbortController();
  const signal=request.signal;
  original.hidden=kind!=='papers';panel.hidden=!original.hidden;
  for(const b of tabs.children)b.setAttribute('aria-pressed',b.textContent===(collections[kind]||'Papers'));
  if(!original.hidden)return;
  panel.innerHTML='<div class="loading-grid" role="status">Loading records…</div>';
  let rows;
  try{
   rows=await readTable(kind,signal)
  }catch(e){if(!signal.aborted){panel.textContent='Could not load these rows. ';button(panel,'Retry',()=>open(kind))}return}
  if(signal.aborted||!panel.isConnected)return;
  const matrix=kind==='matrix';
  if(matrix)rows=rows.map(r=>({paper_record_id:r.paper_record_id,title:index.get(r.paper_record_id)?.title,year:index.get(r.paper_record_id)?.year,...r}));
  const fields=[...new Set(rows.flatMap(Object.keys))];
  const search=rows.map(r=>Object.values(r).map(value).join(' ').toLowerCase());
  panel.innerHTML='<div class="row"><h2></h2><button class="selected">Selected papers</button><button class="download">Download</button></div><div class="row filters"><input type="search" aria-label="Search all values" placeholder="Search all values"><input type="search" aria-label="Find columns" placeholder="Find columns"><button class="reset">Reset</button></div><div class="summaries"></div><div class="row pages"><output></output></div><div class="sheet" tabindex="0"><table><thead></thead><tbody></tbody></table></div>';
  const $=s=>panel.querySelector(s),[query,columns]=panel.querySelectorAll('input');
  $('h2').textContent=collections[kind]+' · '+fields.length+' columns';
  let page=0,subset=false,sort='',dir=1,facet=null,timer,filtered;
  const prev=button($('.pages'),'← Previous',()=>{page--;render()}),next=button($('.pages'),'Next →',()=>{page++;render()});
  const selected=$('.selected');
  selected.disabled=!selection.size;selected.title='Select papers in the Papers tab';
  selected.onclick=()=>{subset=!subset;filter()};
  $('.download').onclick=()=>exportRows(filtered.map(r=>Object.fromEntries(fields.map(k=>[k,r[k]??null]))),'ava-'+kind);
  $('.reset').onclick=()=>{query.value=columns.value=sort='';subset=false;facet=null;filter()};
  for(const input of [query,columns])input.oninput=()=>{clearTimeout(timer);timer=setTimeout(filter,160)};
  function filter(){
   page=0;const term=query.value.trim().toLowerCase();
   filtered=rows.filter((r,i)=>(!subset||selection.has(r.paper_record_id))&&(!term||search[i].includes(term))&&(!facet||(value(r[facet[0]])||'Unreported')===facet[1]));
   if(sort)filtered.sort((a,b)=>dir*value(a[sort]).localeCompare(value(b[sort]),'en',{numeric:true}));
   const keys=(matrix?['year','annotation_status','dynamics.action_conditioned']:fields.filter(k=>/^(assessment_state|feature_id|class_id|predicate_id|verification_status|evidence_stage|metric_id|level|status|kind|paper_record_id|test_outcome)$/.test(k)).reverse()).slice(0,3);
   summaries($('.summaries'),filtered,keys,(k,v)=>{facet=facet?.[0]===k&&facet[1]===v?null:[k,v];filter()});
   selected.setAttribute('aria-pressed',subset);$('.download').disabled=!filtered.length;
   render()
  }
  function render(){
   const keys=fields.filter(k=>k==='paper_record_id'||label(k).toLowerCase().includes(columns.value.trim().toLowerCase().replaceAll('_',' ')));
   const size=keys.length>60?15:50,start=page*size;
   prev.disabled=!page;next.disabled=start+size>=filtered.length;
   $('output').textContent=(facet?label(facet[0])+' = '+facet[1]+' · ':'')+(filtered.length?(start+1)+'–'+Math.min(start+size,filtered.length)+' of '+filtered.length.toLocaleString():'No matching rows')+' · '+keys.length+' columns';
   const head=$('thead'),body=$('tbody');head.replaceChildren();body.replaceChildren();
   const tr=el(head,'tr');
   for(const key of keys)button(el(tr,'th'),label(key)+(sort===key?(dir===1?' ↑':' ↓'):''),()=>{dir=sort===key?-dir:1;sort=key;filter()});
   for(const r of filtered.slice(start,start+size)){
    const line=body.insertRow();
    for(const k of keys){
     const td=line.insertCell(),s=value(r[k]);
     if(k==='paper_record_id'){button(td,s,()=>inspect(index.get(s)));continue}
     if(!s){td.textContent='—';continue}
     const b=button(td,s.slice(0,48)+(s.length>48?'…':''),()=>{
      const box=popup(r.paper_record_id+' · '+label(k));el(box,'pre',typeof r[k]==='object'?JSON.stringify(r[k],null,2):s);
      const details=el(box,'details');el(details,'summary','Full row');el(details,'pre',JSON.stringify(r,null,2));
      button(box,'Open paper record',()=>inspect(index.get(r.paper_record_id)));
      button(box,'Download row',()=>exportRows([r],kind+'-'+r.paper_record_id))
     });b.title=s.slice(0,300)
    }
   }
   $('.sheet').scrollTo(0,0)
  }
  filter()
 }
 return (rows,pick)=>summaries(summary,rows,['year','screening_role','capability_level'],pick)
}
