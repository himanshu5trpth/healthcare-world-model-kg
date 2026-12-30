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

const colors={conflicting:'#c45d9a',present:'#159578',partial:'#de9a35',absent:'#d76560',not_reported:'#8095b0',not_applicable:'#a594c6',unknown:'#569bc3',not_assessed:'#87959e'};
const human=v=>label(String(v)).replace(/^./,a=>a.toUpperCase());
const color=(v,i)=>colors[v]||['#468ed7','#17a087','#c58835','#9377bd','#dc715a','#5bacc4'][i%6];
export async function paperGrid(host,selection,inspect,popup,onChange){
 const loading=el(host,'div','Loading paper ratings and coding rules…');loading.className='grid-loading';loading.setAttribute('role','status');
 const [matrix,ontology]=await Promise.all([readTable('matrix'),fetch('./data/documents/Healthcare_World_Model_Ontology.json').then(r=>r.json())]);
 loading.remove();
 const byId=new Map(matrix.map(r=>[r.paper_record_id,r]));
 const features=ontology.features;
 const fixed=[['year','Year'],['screening_role','Screening role'],['capability_level','Capability'],['readiness_rung','Readiness'],['n_modules','Modules'],['n_checks','Checks']];
 const defs=new Map(features.map(f=>[f.id,f]));
 const tools=el(host,'div');tools.className='row grid-tools';
 const search=el(tools,'input');search.type='search';search.placeholder='Find feature or module';search.ariaLabel='Find feature or module';
 const module=el(tools,'select');module.ariaLabel='Module';module.add(new Option('All modules',''));
 for(let i=1;i<=10;i++)module.add(new Option('M'+i,'M'+i));
 const style=el(tools,'select');style.ariaLabel='Column chart style';
 for(const name of ['Auto charts','Bars','Stacked bars','Donuts'])style.add(new Option(name,name));
 const clear=button(tools,'Clear filters',()=>{reset();render()});
 const pager=el(host,'div');pager.className='row grid-tools';
 const info=el(pager,'span');info.setAttribute('role','status');
 const applied=el(pager,'div');applied.className='row';
 const sheet=el(host,'div');sheet.className='sheet kg-matrix';sheet.tabIndex=0;
 const table=el(sheet,'table');table.ariaLabel='Paper assessments by ontology feature';
 const head=el(table,'thead'),body=el(table,'tbody');
 const filters=new Map();
 let rows=[],sort='paper_record_id',dir=1;
 let frame;
 const legend=el(host,'section');legend.className='rating-key';
 el(legend,'h3','How to read the ratings');
 const counts=new Map();
 el(legend,'p','Counts cover visible paper–feature pairs. A pair with several ratings counts once under each applicable label.');
 const keys=el(legend,'div');keys.className='rating-counts';
 for(const [k,meaning] of Object.entries({
 present:'The paper meets the feature criteria.',partial:'The paper meets some criteria.',
 absent:'The paper gives evidence that the feature is absent.',not_reported:'The sources were checked, but the feature was not reported or captured in enough detail.',
 not_applicable:'This feature does not apply to the system.',unknown:'The available evidence is unclear.',
 conflicting:'The evidence points to different conclusions.',not_assessed:'There was not enough review to rate this feature, for example because the full text was unavailable.'
 })){
  const item=el(keys,'div');item.style.borderLeft='4px solid '+colors[k];el(item,'strong',human(k)+' · ');counts.set(k,el(item,'b'));el(item,'p',meaning)
 }
 el(legend,'p','A + combines ratings for different assessments in one paper. Select a rating to see the evidence. Select a column chart to filter papers.');
 const label=el(legend,'label','Coding rules for '),rules=el(label,'select'),guide=el(legend,'div');
 for(const f of features)rules.add(new Option(f.label,f.id));
 rules.onchange=()=>{
  const f=defs.get(rules.value);guide.replaceChildren();
  for(const [key,val] of Object.entries(f))if(key.startsWith('consider_')||['minimum_evidence','not_sufficient'].includes(key)){
   const line=el(guide,'p');el(line,'strong',human(key.replace('consider_',''))+' · ');line.append(value(val))
  }
 };rules.onchange();
 const get=(r,k)=>defs.has(k)?(byId.get(r.paper_record_id)?.[k]||[]).join(' + ')||'no_assertion':String(r[k]??'ungraded');
 function reset(){filters.clear();module.value='';search.value='';sheet.scrollLeft=0}
 function chart(th,k,name,visible){
  const counts=new Map();
  for(const r of visible){const v=get(r,k);counts.set(v,(counts.get(v)||0)+1)}
  const numeric=['year','n_checks','n_modules'].includes(k);
  const entries=[...counts].sort(([a,n],[b,m])=>numeric?a.localeCompare(b,'en',{numeric:true}):m-n);
  if(!entries.length)return;
  const title=entries.map(([v,n])=>human(v)+' · '+n).join('\n');
  const open=()=>{
   const box=popup(name),f=defs.get(k);
   if(f){el(box,'strong',f.id+' · '+f.module_ids.join(', '));el(box,'p',f.consider_present_when)}
   el(box,'p',visible.length+' papers · Select a value to filter. Each paper counts once. Combined labels cover multiple assessments.');
   for(const [i,[v,n]] of entries.entries()){
    const item=button(box,human(v)+' · '+n+' ('+(100*n/visible.length).toFixed(1)+'%)',()=>{
     if(filters.get(k)===v)filters.delete(k);else filters.set(k,v);
     box.closest('dialog').close();render()
    });
    item.className='distribution-value';item.style.setProperty('--share',100*n/visible.length+'%');item.style.setProperty('--tone',color(v,i))
   }
  };
  const mini=button(th,'',open);mini.title=title;mini.setAttribute('aria-label',name+' distribution. '+title);
  const type=style.value==='Auto charts'?(numeric?'Bars':entries.length<=3?'Donuts':'Stacked bars'):style.value;
  mini.className='mini-dist';
  const plot=el(mini,'span');plot.className='mini-plot';plot.setAttribute('aria-hidden','true');
  let pos=0;
  const gradient=entries.map(([v,n],i)=>{const start=pos;pos+=100*n/visible.length;return color(v,i)+' '+start+'% '+pos+'%'}).join(',');
  if(type==='Bars'){
   const max=Math.max(...counts.values());
   entries.forEach(([v,n],i)=>{const bar=el(plot,'i');bar.style.cssText='flex:1;height:'+100*n/max+'%;background:'+color(v,i);bar.title=human(v)+' · '+n})
  }else if(type==='Donuts'){
   plot.classList.add('ring');plot.style.background='conic-gradient('+gradient+')'
  }else{
   plot.classList.add('strip');plot.style.background='linear-gradient(to right,'+gradient+')'
  }
  const [v,n]=entries.reduce((a,b)=>a[1]>=b[1]?a:b);
  el(mini,'small',human(v)+' · '+n)
 }
 async function evidence(r,f){
  const box=popup(f.label+' · '+r.paper_record_id);
  el(box,'strong',r.title);el(box,'p',f.id+' · '+f.module_ids.join(', '));
  el(box,'p','Recorded assessment · '+human(get(r,f.id)));
  const rule=el(box,'details');el(rule,'summary','How this feature is coded');
  for(const [k,v] of Object.entries(f))if(k.startsWith('consider_'))el(rule,'p',human(k.slice(9))+' · '+v);
  if(/^https?:/.test(r.source_url)){const a=el(box,'a','Open paper source ↗');a.href=r.source_url;a.target='_blank';a.rel='noopener'}
  const status=el(box,'p','Loading evidence…');
  try{
   const data=await fetch('./data/'+r.annotation_path).then(r=>r.json());
   const assertions=data.assertions.filter(a=>a.feature_id===f.id);
   status.textContent=assertions.length+(assertions.length===1?' assessment':' assessments');
   for(const a of assertions){
    el(box,'h3',human(a.assessment_state)+' · '+a.subject_id);
    el(box,'p',a.rationale||'No rationale recorded.');
    el(box,'small',human(a.evidence_stage)+' · '+human(a.verification_status));
    const evidence=(data.evidence_fragments||[]).filter(e=>a.evidence_ids?.includes(e.id));
    if(!evidence.length)el(box,'p','No linked passage.');
    for(const e of evidence){
     el(box,'p',[e.locator?.page?'Page '+e.locator.page:'',e.locator?.section_or_table,e.id].filter(Boolean).join(' · '));
     el(box,'blockquote',e.content)
    }
   }
  }catch{status.textContent='Could not load this paper’s evidence.'}
 }
 function render(){
  const term=search.value.trim().toLowerCase();
  const columns=features.filter(f=>(!module.value||f.module_ids.includes(module.value))&&[f.id,f.label,...f.module_ids].join(' ').toLowerCase().includes(term));
  const fields=columns.map(f=>[f.id,f.label]).concat(fixed);
  const visible=rows.filter(r=>[...filters].every(([k,v])=>get(r,k)===v));
  const totals=new Map();
  for(const r of visible)for(const f of columns)for(const k of new Set(byId.get(r.paper_record_id)?.[f.id]||[]))totals.set(k,(totals.get(k)||0)+1);
  for(const [k,node] of counts)node.textContent=(totals.get(k)||0).toLocaleString('en');
  visible.sort((a,b)=>dir*get(a,sort).localeCompare(get(b,sort),'en',{numeric:true}));
  clear.disabled=!filters.size&&!module.value&&!term;
  applied.replaceChildren();
  for(const [k,v] of filters)button(applied,(defs.get(k)?.label||human(k))+' · '+human(v)+' ×',()=>{filters.delete(k);render()});
  head.replaceChildren();body.replaceChildren();
  const tr=el(head,'tr');el(tr,'th','Pick');
  for(const [k,name] of [['paper_record_id','ID'],['title','Paper'],...fields]){
   const th=el(tr,'th');th.scope='col';
   const sortBtn=button(th,name+(sort===k?(dir===1?' ↑':' ↓'):''),()=>{dir=sort===k?-dir:1;sort=k;render()});
   sortBtn.title='Sort by '+name;
   if(sort===k)th.setAttribute('aria-sort',dir===1?'ascending':'descending');
   if(k==='title')el(th,'small','Select a rating for evidence');
   else if(k!=='paper_record_id')chart(th,k,name,visible)
  }
  cancelAnimationFrame(frame);
  let offset=0;
  sheet.setAttribute('aria-busy','true');
  function batch(){
   if(!host.isConnected)return;
   const end=Math.min(offset+8,visible.length);
   for(const r of visible.slice(offset,end)){
   const tr=el(body,'tr'),id=r.paper_record_id,c=el(el(tr,'td'),'input');c.type='checkbox';c.checked=selection.has(id);
   c.disabled=!c.checked&&selection.size>=5;c.setAttribute('aria-label','Select '+id);
   c.onchange=()=>{if(c.checked)selection.add(id);else selection.delete(id);onChange()};
   el(tr,'td',id);
   const title=el(tr,'td');title.className='paper-name';button(title,r.title,()=>inspect(r));
   if(/^https?:/.test(r.source_url)){const a=el(title,'a','Open Paper Source ↗');a.href=r.source_url;a.target='_blank';a.rel='noopener noreferrer'}
   for(const [k,name] of fields){
    const td=el(tr,'td'),v=get(r,k);
    if(!defs.has(k)){td.textContent=human(v);continue}
    const b=button(td,human(v),()=>evidence(r,defs.get(k)));b.className='rating';
    b.setAttribute('aria-label',id+' · '+name+' · '+human(v)+'. Show evidence');
    b.style.setProperty('--tone',colors[v]||'#4598bd')
   }
  }
   offset=end;
   info.textContent=visible.length+' papers · '+columns.length+' of '+features.length+' features'+(offset<visible.length?' · Loading '+offset+' of '+visible.length:'');
   if(offset<visible.length)frame=requestAnimationFrame(batch);
   else sheet.setAttribute('aria-busy','false')
  }
  sheet.scrollTop=0;batch()
 }
 search.oninput=module.onchange=()=>{sheet.scrollLeft=0;render()};
 style.onchange=render;
 return {update(list){rows=list;render()},reset}
}
