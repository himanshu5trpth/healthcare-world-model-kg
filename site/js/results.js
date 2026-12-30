import {sources,loadSource,describe,compareFeatures} from './chart-sources.js';
import {modes,many,multi,transform} from './chart-types.js';
import {chooseFields,world} from './chart-options.js';
const names={3:'Modules and checks',5:'Simulation tests',6:'Capability levels',7:'Audit of 95 records',8:'Coding rules',9:'Publication year',11:'Forecast horizons',12:'Planner sensitivity',13:'Simulation inference',14:'Two dynamics families',15:'Planner inference',16:'Audit inference',17:'World types',18:'Annotation agreement',19:'Translational evidence',20:'Decision utility',21:'Answer completeness',22:'Model panel'};
const groups={'All 18':Object.keys(names).map(Number),'Evidence':[3,6,7,8,9,16,17,18,19],'Simulations':[5,11,12,13,14,15,20],'Model panel':[21,22]};
const darkCharts=()=>document.documentElement.dataset.theme==='dark';
const heatScale=()=>darkCharts()
 ? [[0,'#152339'],[.35,'#185879'],[.7,'#218d9b'],[1,'#8cead4']]
 : [[0,'#ecf5fc'],[.35,'#81c7d0'],[1,'#145994']];
const scaled=t=>['heatmap','surface','histogram2d','histogram2dcontour','contour'].includes(t.type);
const palette=()=>darkCharts()?['#78bbff','#ffa475','#48d6b5','#daa1fa','#f7c762','#acc1db','#ff8caf']:['#388cde','#db764d','#11a285','#b77bd1','#cb9842','#6385a9','#dd5981'];
let plots;
function library(){
 return plots??=new Promise((resolve,reject)=>{
  const s=document.createElement('script');s.src='./vendor/plotly.min.js';s.onload=resolve;s.onerror=()=>{plots=null;reject(Error('Chart library unavailable'))};document.head.append(s)
 })
}
function add(parent,tag,text){
 const el=document.createElement(tag);parent.append(el);if(text!=null)el.textContent=text;return el
}
function btn(parent,label,fn){const b=add(parent,'button',label);b.onclick=fn;return b}
function choice(parent,label,list,current,fn){
 const item=add(parent,'label',label),menu=add(item,'select');
 for(const key of list)menu.add(new Option(String(key).replaceAll('_',' '),key));
 if(list.includes(current))menu.value=current;
 menu.onchange=()=>fn(menu.value);return menu.value
}
function download(data,name){
 const a=document.createElement('a');a.download=name;
 const escape=s=>'"'+String(s??'').replace(/^[=+@]/,"'$&").replaceAll('"','""')+'"';
 a.href=URL.createObjectURL(new Blob([data.map(r=>r.map(escape).join(',')).join('\r\n')],{type:'text/csv'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
function records(p){
 return p.traces.flatMap(t=>t.type==='heatmap'?t.z.flatMap((row,i)=>row.map((v,j)=>[t.name,t.x[j],t.y[i],v])):t.x.map((x,i)=>[t.name,x,t.y[i],t.text?.[i]??t.z?.[i]??'',t.error_y?t.y[i]-t.error_y.arrayminus[i]:null,t.error_y?t.y[i]+t.error_y.array[i]:null]))
}
function share(b,href=location.href){
 Promise.resolve().then(()=>navigator.clipboard.writeText(href)).then(()=>{b.textContent='Copied';setTimeout(()=>b.textContent='Copy link',1600)}).catch(()=>{const i=add(b.parentNode,'input');i.value=href;i.select()})
}
const origins={
 3:'Module and equation coding across the 95 graded papers',5:'Simulated treatment, rollout, planner and approval experiments',
 6:'Capability grades for the assessed papers',7:'Feature audit of 95 graded papers',8:'Strict, main and lenient coding rules',
 9:'Yearly audit cohorts',11:'Held-out horizon experiments',12:'Planner simulations by degree and noise',
 13:'Simulation estimates across linear and nonlinear worlds',14:'Abstention experiments across two dynamics families',
 15:'Planner comparisons across seeds',16:'Action-conditioned subset of the audit',17:'World-type feature counts',
 18:'Comparison of annotation passes',19:'Clinical readiness coding',20:'Simulated decision utility',
 21:'Model review answer logs, aggregated by section',22:'Automated model review and seeded-defect experiments'
};
function inspectMark(box,p,filename,rows,v){
 box.replaceChildren();
 const [,id,panel]=filename.split('-'),t=v.data||p.traces[v.curveNumber||0];
 const fmt=x=>typeof x==='number'?Number(x.toPrecision(7)).toLocaleString('en',{maximumSignificantDigits:7}):String(x);
 const x=v.label??v.theta??v.a??(p.horizontal||t.type==='funnel'?v.y:v.x);
 const y=v.value??v.r??v.b??(p.horizontal||t.type==='funnel'?v.x:v.y);
 const z=v.z??v.c;
 const lines=[];
 for(const [key,val] of [[p.x||'Category',x],[p.y||'Value',y],[p.z||'Cell value',z],['Detail',v.text??t.text?.[v.pointNumber]]]){
  if(val!=null&&val!=='')lines.push(key+' = '+fmt(val))
 }
 const error=t.error_y||t.error_x;
 if(error?.array?.[v.pointNumber]!=null)lines.push('Interval '+fmt(y-(error.arrayminus||error.array)[v.pointNumber])+' to '+fmt(y+error.array[v.pointNumber]));
 if(p.percent){
  const total=p.traces.reduce((sum,r)=>sum+(r.y[r.x.findIndex(a=>String(a)===String(x))]||0),0);
  if(total)lines.push(fmt(100*y/total)+'% of stack')
 }
 if(t.name)add(box,'strong',t.name);
 for(const line of lines)add(box,'div',line);
 if(origins[id]){
  add(box,'p',origins[id]+' · Figure '+id+', panel '+panel+' · '+p.title);
  const a=add(box,'a','Open source figure ↗');a.href='./assets/paper-v16/figure-'+id+'-0.pdf';a.target='_blank';
  if(id==='3'&&panel==='1'&&t.name==='Module'){
   const count=Math.round(y*95/100);
   add(box,'p',count+' of 95 graded papers document this module.');
   const key='module_'+String(x).split(' ')[0];
   const list=add(box,'div');
   fetch('./data/results/builder.json').then(r=>r.json()).then(data=>{
    const papers=data.Papers.filter(r=>r.in_analyzed_95&&r[key]===1);
    if(papers.length===count)paperLinks(list,papers)
   }).catch(()=>{list.textContent='Paper links unavailable.'})
  }
  btn(box,'Download panel values',()=>download([['Series',p.x,p.y,'Detail or value','Lower','Upper'],...records(p)],filename+'.csv'));
  return
 }
 const ctx=p.context;
 if(!ctx)return;
 const {source,kind,group,items}=ctx;
 add(box,'p','Source · '+source+' · '+kind+(ctx.agg?' · '+ctx.agg:'')+(ctx.filter&&ctx.filter!=='None'?' · '+ctx.filter+' = '+ctx.match:''));
 let matches;
 const set=items.filter(r=>!group||group==='None'||t.name==null||String(r[group])===t.name);
 if(kind==='Feature comparison')matches=items.filter(r=>String(r[x]||'No assertion').replaceAll('_',' ')===t.name);
 else if(['Heatmap','Bubble table','3D surface'].includes(kind))matches=set.filter(r=>String(r[ctx.x])===String(x)&&String(r[ctx.y])===String(y));
 else if(['Histogram','Density','Contours'].includes(kind)&&v.pointNumbers)matches=v.pointNumbers.map(i=>set[i]);
 else if(kind==='3D bars'&&p.labels){
  const a=p.labels.x[Math.round(v.x)],b=p.labels.y[Math.round(v.y)];
  matches=items.filter(r=>r[ctx.x]===a&&r[ctx.y]===b);
 }
 else if(kind==='Cumulative line')matches=set.filter(r=>r[ctx.x]<=x);
 else if(kind==='Triangle')matches=[items[v.pointNumber]];
 else if(['Scatter','Bubble','3D scatter','3D bubble','Study dots'].includes(kind))matches=[set[v.pointNumber]];
 else if(kind==='Radar')matches=items.filter(r=>r[x]===1);
 else if(kind==='Flow'&&v.source&&v.target){
  const labels=[v.source.label,v.target.label];
  matches=items.filter(r=>labels.every(l=>ctx.keys.some(k=>k+' · '+r[k]===l)))
 }
 else if(!many.includes(kind)&&!['Histogram','Density','Contours','3D bars'].includes(kind)){
  matches=(kind==='Sunburst'?items:set).filter(r=>String(r[ctx.x])===String(['Unit squares','Ridges'].includes(kind)?t.name:x)&&(kind!=='Sunburst'||!v.parent||String(r[group])===v.parent))
 }
 if(matches?.length&&matches.every(Boolean)){
  add(box,'p',matches.length+' contributing record'+(matches.length===1?'':'s'));
  paperLinks(box,matches);
  const keys=rows[0];
  btn(box,'Download matching rows',()=>download([keys,...matches.map(r=>keys.map(k=>r[k]))],'AVA-selection.csv'));
  const example=add(box,'details');add(example,'summary','Inspect source values');
  for(const r of matches.slice(0,10))add(example,'p',keys.map(k=>k+' = '+(r[k]??'missing')).join(' · '))
 }else add(box,'small','CSV contains all inputs for this view.');
}
function paperLinks(box,items){
 const papers=[...new Map(items.filter(r=>r.paper_record_id).map(r=>[r.paper_record_id,r])).values()];
 if(!papers.length)return;
 const details=add(box,'details');add(details,'summary','Source papers · '+papers.length);
 details.ontoggle=async()=>{
  if(!details.open||details.children.length>1)return;
  const catalog=await fetch('./data/results/builder.json').then(r=>r.json()).catch(()=>({Papers:[]}));
  for(const r of papers){
   const a=catalog.Papers.find(p=>p.paper_record_id===r.paper_record_id)||r;
   const link=add(add(details,'p'),'a',a.paper_record_id+' · '+(a.title||'Paper record'));
   if(/^https?:/.test(a.source_url)){link.href=a.source_url;link.target='_blank';link.rel='noopener'}
  }
 }
}
async function plot(host,p,filename,rows){
 const traces=structuredClone(p.traces),first=traces[0],heat=first.type==='heatmap';
 const tall=heat||p.horizontal;
 if(p.horizontal)for(const t of traces){
  [t.x,t.y]=[t.y,t.x];if(t.type==='bar')t.orientation='h';
  if(t.error_y){t.error_x=t.error_y;delete t.error_y}
 }
 for(const t of traces){
  if(scaled(t))t.colorscale=heatScale();
  if(t.type==='scatter'&&!t.marker)t.marker={size:8,opacity:.78};
  if(t.type==='bar'&&t.text)t.textposition='none'
 }
 host.replaceChildren();
 const tool=add(host,'div');tool.className='row plot-actions';
 const split=add(host,'div');split.className='plot-split';
 const scroller=add(split,'div');scroller.className='plot-scroll';
 const canvas=add(scroller,'div');canvas.className='plot-area';
 if(tall)canvas.style.minWidth='540px';
 const panel=add(split,'aside');panel.className='point-panel';panel.hidden=true;
 const bar=add(panel,'div');bar.className='row';add(bar,'h3','Data point');
 const resize=()=>requestAnimationFrame(()=>{if(canvas.isConnected)Plotly.Plots.resize(canvas)});
 btn(bar,'Close',()=>{panel.hidden=true;resize()});
 const readout=add(panel,'div');
 add(host,'small','Select a chart mark to see its values and source.');
 if(p.context&&['parcoords','parcats'].includes(first.type))host.lastChild.textContent='Drag to filter or reorder the dimensions. Inspect chart inputs below for source records.';
 readout.className='ava-callout';readout.setAttribute('aria-live','polite');
 readout.style.cssText='overflow-wrap:anywhere;display:grid;gap:12px';
 if(p.context){
  const d=add(host,'details');add(d,'summary','Inspect chart inputs · '+p.context.source);
  d.ontoggle=()=>{if(!d.open||d.children.length>1)return;
   add(d,'p',rows[0].join(' · '));
   for(const row of rows.slice(1,11))add(d,'p',row.join(' · '));
   btn(d,'Download all '+(rows.length-1)+' inputs',()=>download(rows,filename+'.csv'))
  }
 }
 const style=getComputedStyle(host),ink=style.color,bg=style.getPropertyValue('--obs-surface-1').trim()||'transparent';
 const axis=(label,log)=>({title:{text:label,standoff:12},automargin:true,gridcolor:'rgba(130,150,180,.21)',zerolinecolor:'#8595ae',...(log?{type:'log'}:{})});
 const layout={autosize:true,height:tall?Math.max(410,first.y.length*29+145):430,margin:{t:34,b:54,l:55,r:22},colorway:palette(),font:{family:'system-ui',color:ink,size:12},paper_bgcolor:bg,plot_bgcolor:bg,legend:{orientation:'h',y:-.24},barmode:p.stack?'stack':'group',boxmode:'group',hoverlabel:{namelength:-1},xaxis:axis(p.horizontal?p.y:p.x,p.logX),yaxis:axis(p.horizontal?p.x:p.y,p.log)};
 if(tall)layout.yaxis.autorange='reversed';
 if(p.labels){
  const axis3=k=>({title:{text:p[k]},tickvals:p.labels[k].map((_,i)=>i),ticktext:p.labels[k]});
  layout.scene={xaxis:axis3('x'),yaxis:axis3('y'),zaxis:axis('Count')}
 }
 if(first.type==='scatterternary')layout.ternary={aaxis:{title:{text:p.x}},baxis:{title:{text:p.y}},caxis:{title:{text:p.z}}};
 if(p.band)layout.shapes=[{type:'rect',xref:'paper',x0:0,x1:1,y0:-p.band,y1:p.band,fillcolor:'#26a58633',line:{width:0}}];
 if(p.percent)layout.barnorm='percent';
 if(first.type==='scatter3d'||first.type==='surface')layout.scene={xaxis:axis(p.x),yaxis:axis(p.y),zaxis:axis(p.z)};
 btn(tool,'Reset view',()=>{cleanup(host);plot(host,p,filename,rows)});
 for(const format of ['png','svg'])btn(tool,format.toUpperCase(),()=>Plotly.downloadImage(canvas,{filename,format,scale:2}));
 btn(tool,'CSV',()=>download(rows||[['Series',p.x,p.y,'Detail or value','Lower','Upper'],...records(p)],filename+'.csv'));
 btn(tool,'Copy link',e=>{
  if(/^AVA-\d+-\d+$/.test(filename)){
   const [,id,panel]=filename.split('-');
   const url=new URL('./paper.html',location.href);
   url.search=new URLSearchParams({v:'16',figure:id,panel});
   share(e.currentTarget,url.href)
  }else share(e.currentTarget)
 });
 const config={displaylogo:false,responsive:true,scrollZoom:false,displayModeBar:'hover'};
 function listen(){
  canvas.on('plotly_click',event=>{
   const v=event.points?.[0];if(v){if(panel.hidden){panel.hidden=false;resize()}inspectMark(readout,p,filename,rows,v);panel.scrollTop=0;readout.scrollTop=0}
   else if(event.points?.length===0&&p.context&&event.constraints)readout.textContent='Selection from '+p.context.source

  })
 }
 await Plotly.newPlot(canvas,traces,layout,config);listen()
}
function cleanup(root){for(const el of root.querySelectorAll('.js-plotly-plot'))Plotly.purge(el)}
function figure(root,id,list,standalone=false){
 const card=add(root,'article');card.className='result-card';card.dataset.figure=id;
 const header=add(card,'div');header.className='row';
 add(header,'small','Fig. '+id);add(header,'h3',names[id]);
 const original=add(header,'a','Original PDF ↗');original.href='./assets/paper-v16/figure-'+id+'-0.pdf';original.target='_blank';
 const controls=add(card,'div');controls.className='row panels';
 const view=add(card,'div');view.className='figure-view';
 let current=0;
 function render(i){
  current=i;details.open=false;cleanup(view);
  if(standalone){const url=new URL(location.href);url.searchParams.set('panel',i+1);history.replaceState(null,'',url)}
  Array.from(controls.children).forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
  plot(view,list[i],'AVA-'+id+'-'+(i+1)).catch(e=>view.textContent=e.message)
 }
 list.forEach((p,i)=>btn(controls,p.title,()=>render(i)));
 if(!standalone){
  const a=add(header,'a','Expand ↗');a.href='./paper.html?v=16&figure='+id;
 }
 const details=add(card,'details');add(details,'summary','View values');
 details.ontoggle=()=>{if(!details.open)return;const p=list[current];details.querySelector('div')?.remove();const box=add(details,'div');box.className='sheet';const table=add(box,'table');
 for(const [i,row] of [['Series',p.x,p.y,'Detail or value','Lower','Upper'],...records(p)].entries()){const r=table.insertRow();for(const c of row)add(r,i?'td':'th',c)}};
 const observer=new IntersectionObserver(([entry])=>{
  if(entry.isIntersecting){observer.disconnect();const i=standalone?Number(new URLSearchParams(location.search).get('panel'))-1:0;render(list[i]?i:0)}
 },{rootMargin:'300px'});
 observer.observe(card);return observer
}
export async function mount(host,sub,extra={},only){
 host.innerHTML='<div class="lab results"><div class="loading-grid" role="status">Preparing charts…</div></div>';
 const root=host.firstChild,builder=sub==='chart-builder';
 try{
  const [data]=await Promise.all([fetch('./data/results/'+(builder?'builder':'charts')+'.json').then(r=>r.json()),library()]);
  if(!root.isConnected)return;
  root.replaceChildren();
  const observers=[];
  const theme=new MutationObserver(()=>{
   for(const node of root.querySelectorAll('.js-plotly-plot')){
    const style=getComputedStyle(root),bg=style.getPropertyValue('--obs-surface-1').trim();
    if(!node.data)continue;
    const layout={'font.color':style.getPropertyValue('--obs-ink').trim()||style.color,paper_bgcolor:bg,plot_bgcolor:bg,colorway:palette()};
    const ids=node.data.flatMap((t,i)=>scaled(t)?[i]:[]);
    if(ids.length)Plotly.update(node,{colorscale:[heatScale()]},layout,ids);
    else Plotly.relayout(node,layout)
   }
  });
  theme.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  const disposal=new MutationObserver(()=>{if(!root.isConnected){disposal.disconnect();theme.disconnect();cleanup(root);observers.forEach(o=>o.disconnect())}});
  disposal.observe(host,{childList:true});
  if(only){observers.push(figure(root,only,data[only],true));return}
  if(builder){build(root,data,extra.view);return}
  const bar=add(root,'div');bar.className='row';add(bar,'h2','Results');
  const grid=add(root,'div');grid.className='gallery';
  function filter(label){
   observers.splice(0).forEach(o=>o.disconnect());cleanup(grid);grid.replaceChildren();
   for(const b of bar.querySelectorAll('button'))b.setAttribute('aria-pressed',b.textContent===label);
   for(const id of groups[label])observers.push(figure(grid,id,data[id]))
  }
  for(const label of Object.keys(groups))btn(bar,label,()=>filter(label));
  filter('All 18')
 }catch(e){root.textContent='Could not open charts. '+e.message;btn(root,'Retry',()=>mount(host,sub,extra,only))}
}
// Keep axes in their existing slots before filling gaps from the same source.
function suggest(kind,state,meta,rows){
 const {numeric,fields,small}=meta;
 const next={...state,kind};
 const nums=numeric.filter(k=>k!=='Row count');
 if(kind==='World map')return {next,note:'Needs country codes'};
 if(kind==='Feature comparison')return {next,note:'Choose features'};
 if(many.includes(kind)){
  const pool=['Radar','Overlaps'].includes(kind)?meta.flags:['Flow','Parallel bands'].includes(kind)?small:nums;
  const min={Radar:4,'All pairs':3,Overlaps:3}[kind]||2;
  const keys=[...new Set([...(state.keys||[]),state.x,state.y,state.z,...pool])].filter(k=>pool.includes(k));
  const selected=keys.slice(0,min);
  if(selected.length<min||!rows.some(r=>selected.every(k=>r[k]!=null))){
   const row=rows.find(r=>pool.filter(k=>r[k]!=null).length>=min);
   if(!row)return null;
   next.keys=pool.filter(k=>row[k]!=null).slice(0,min)
  }else next.keys=selected;
  return {next,note:next.keys.every(k=>[state.x,state.y,state.z,...(state.keys||[])].includes(k))?'':'Adjust fields'}
 }
 const three=['3D scatter','3D bubble','3D surface','Triangle'].includes(kind);
 const scatter=three||['Scatter','Bubble','Density','Contours'].includes(kind);
 const hist=['Histogram','Cumulative line'].includes(kind);
 const heat=['Heatmap','Bubble table','3D bars'].includes(kind);
 const dist=['Box','Violin','Study dots','Ridges'].includes(kind);
 const slots={x:scatter||hist?nums:fields};
 if(!hist)slots.y=heat?fields:scatter||dist?nums:['Count',...nums];
 if(three)slots.z=nums;
 if(kind.includes('ubble')&&!heat)slots.size=nums;
 const used=new Set(),changes=[];
 const valid=(k,key)=>slots[key].includes(k)&&(!['x','y'].includes(key)||!heat&&kind!=='3D surface'||meta.counts.get(k)<=200)&&(key!=='x'||scatter||hist||meta.counts.get(k)<=300);
 for(const key of Object.keys(slots)){
  if(valid(state[key],key)&&!used.has(state[key]))used.add(state[key]);
  else delete next[key]
 }
 for(const key of Object.keys(slots)){
  if(next[key])continue;
  const pool=[...(key==='y'&&slots.y.includes('Count')?['Count']:[]),...((scatter||hist||dist&&key==='y')?['n_modules','n_checks','n_equation_groups','steps','paths_with_violation','answered_steps','step_violations']:[]),...small,...slots[key]];
  next[key]=pool.find(k=>valid(k,key)&&!used.has(k)&&k!=='Row count');
  if(!next[key])return null;
  used.add(next[key]);changes.push(key.toUpperCase())
 }
 const keys=Object.keys(slots).map(k=>next[k]).filter(k=>k!=='Count');
 if(!rows.some(r=>keys.every(k=>r[k]!=null)&&(kind!=='Triangle'||keys.every(k=>r[k]>=0)&&keys.some(k=>r[k]>0)))){
  const row=rows.find(r=>nums.filter(k=>r[k]!=null&&r[k]>=0).length>=keys.length);
  if(!row)return null;
  const available=nums.filter(k=>row[k]!=null&&row[k]>=0).sort((a,b)=>row[b]-row[a]);
  for(const k of Object.keys(slots))if(next[k]!=='Count'){next[k]=available.shift();changes.push(k.toUpperCase())}
 }
 if(kind==='3D surface'){
  const dense=(x,y)=>{
   const cells=new Map();
   for(const r of rows)if(r[x]!=null&&r[y]!=null&&r[next.z]!=null){
    if(!cells.has(r[x]))cells.set(r[x],new Set());cells.get(r[x]).add(r[y])
   }
   const xs=[...cells.keys()].sort((a,b)=>a-b),ys=[...new Set(rows.map(r=>r[y]).filter(v=>v!=null))].sort((a,b)=>a-b);
   return xs.some((a,i)=>i&&ys.some((b,j)=>j&&[a,xs[i-1]].every(u=>cells.get(u).has(b)&&cells.get(u).has(ys[j-1]))))
  };
  if(!dense(next.x,next.y)){
   const pool=nums.filter(k=>k!==next.z&&meta.counts.get(k)>1&&meta.counts.get(k)<=200).slice(0,8);
   const pair=pool.flatMap(x=>pool.filter(y=>y!==x).map(y=>[x,y])).find(([x,y])=>dense(x,y));
   if(!pair)return null;
   [next.x,next.y]=pair;changes.push('X','Y')
  }
 }
 if(['Sunburst','Grouped bars','Stacked bars','100% stacked','Slope'].includes(kind)&&(!next.group||next.group==='None'||next.group===next.x)){
  next.group=small.find(k=>!used.has(k)&&meta.counts.get(k)>1);
  if(!next.group)return null;
  changes.push('group')
 }
 for(const key of ['y','z','size'])if(!slots[key])delete next[key];
 delete next.keys;
 return {next,note:changes.length?'Adjust '+[...new Set(changes)].join('/') : ''}
}
function build(root,data,view){
 const types=modes;
 let ticket=0,notice='';
 const plans=new Map();
 const metadata=new WeakMap();
 let state={};
 try{const saved=JSON.parse(view);if(saved&&typeof saved==='object')state=saved}catch{}
 const presets=add(root,'div');presets.className='row';add(presets,'h2','Build a chart');
 for(const [name,kind,x,y,z,group] of [
  ['Papers by year','Stacked bars','year_int','Count',null,'in_analyzed_95'],
  ['Readiness','Donut','readiness_rung','Count'],
  ['Checks in 3D','3D scatter','n_modules','n_checks','n_equation_groups','capability_level'],
  ['Horizon trials','Box','method','steps',null,'cohort']]){
  btn(presets,name,()=>{state={kind,x,y,z,group,source:name==='Horizon trials'?name:'Papers'};render()})
 }
 btn(presets,'Compare ontology features',()=>{
  state={kind:'Feature comparison',source:'Paper matrix',keys:['dynamics.action_conditioned','causal.estimand','causal.identification','action.support']};render()
 });
 const stage=add(root,'div');stage.className='stage';
 const controls=add(stage,'aside'),output=add(stage,'article');
 async function render(){
  const token=++ticket;
  controls.replaceChildren();cleanup(output);output.replaceChildren();
  const change=key=>async v=>{if(key==='source')state={kind:state.kind};if(key==='kind'){
    const plan=plans.get(v);
    if(plan===null){
     if(!confirm('This dataset lacks compatible fields. Use Papers for '+v+'?')){controls.querySelector('[data-key=kind]').value=state.kind;return}
     state={source:'Papers',kind:v,x:'n_modules',y:'n_checks',z:'n_equation_groups',size:'year_int'};
     if(v==='3D surface')Object.assign(state,{x:'module_M1',y:'module_M2'});
     notice='Switched to Papers.'
    }else if(plan){
     state=plan.next;
     notice=plan.note?plan.note+' · '+(state.keys||[state.x,state.y,state.z,state.size]).filter(Boolean).join(' / '):''
    }
   }state[key]=v;await render();controls.querySelector('[data-key="'+key+'"]')?.focus({preventScroll:true})};
  function field(key,name,list,fallback){
   state[key]=choice(controls,name,list,list.includes(state[key])?state[key]:fallback,change(key));
   controls.lastChild.lastChild.dataset.key=key;return state[key]
  }
  const source=field('source','Dataset',['Papers','Horizon trials',...sources],'Papers');
  const kind=field('kind','Chart',source==='Paper matrix'?['Feature comparison',...types]:types,'Bars'),three=['3D scatter','3D bubble','3D surface','Triangle'].includes(kind),bubble=['Bubble','3D bubble'].includes(kind);
  plans.clear();
  if(!Object.hasOwn(data,source)){
   add(output,'p','Loading '+source+'…');
   try{
    const result=await loadSource(source,data.Papers);
    if(token!==ticket||!root.isConnected)return;
    for(const k of sources)delete data[k];
    data[source]=result;output.replaceChildren()
   }catch{output.replaceChildren();add(output,'p','This table could not load.');btn(output,'Retry',render);return}
  }
  const all=data[source];
  if(!metadata.has(all))metadata.set(all,describe(all));
  const {fields,numeric,small}=metadata.get(all);
  const meta=metadata.get(all);
  if(!meta.flags){
   meta.flags=numeric.filter(k=>k!=='Row count'&&all.every(r=>r[k]==null||[0,1].includes(r[k])));
   meta.counts=new Map();
   for(const k of fields){
    const distinct=new Set();
    for(const row of all){if(row[k]!=null)distinct.add(row[k]);if(distinct.size>300)break}
    meta.counts.set(k,distinct.size)
   }
  }
  const menu=controls.querySelector('[data-key=kind]');
  queueMicrotask(()=>{
   if(token!==ticket)return;
  const filtered=state.filter&&state.filter!=='None'&&state.match!=null?all.filter(r=>String(r[state.filter]??'Missing')===state.match):all;
  for(const opt of menu.options){
   if(opt.value===kind)continue;
   const plan=suggest(opt.value,state,meta,filtered);
   plans.set(opt.value,plan);
   const note=plan===null?'Needs another dataset':plan.note;
   if(note){opt.style.color='GrayText';opt.textContent+=' · '+note}
  }
  });
  add(controls,'small','Grey charts adjust fields when selected.');
  if(notice){add(controls,'p',notice).setAttribute('role','status');notice=''}
  if(kind==='World map'){world(controls,output);return}
  const categories=fields;
  const search=add(controls,'input');search.type='search';search.placeholder='Find a field…';search.setAttribute('aria-label','Find a field');
  search.oninput=()=>{
   const term=search.value.toLowerCase();
   for(const option of controls.querySelectorAll('select:not([data-key=source]):not([data-key=kind]) option,.axis-choices label'))option.hidden=!option.textContent.toLowerCase().includes(term)
  };
  const unit=source==='Papers'||source==='Paper matrix'?'papers':source==='Horizon trials'?'trial rows':source.toLowerCase()+' rows';
  const ids=all.filter(r=>r.paper_record_id).map(r=>r.paper_record_id);
  if(ids.length) add(controls,'small',new Set(ids).size+' distinct papers');
  if(kind==='Feature comparison'){
   const featureKeys=fields.filter(k=>k.includes('.')&&!k.includes(' · ')&&!k.startsWith('strict:')&&!k.startsWith('main:')&&!k.startsWith('lenient:')&&all.some(r=>Object.hasOwn(r,k+' · count'))).sort();
   const cohort=field('cohort','Papers',['All 211','Graded 95','Ungraded 116'],'All 211');
   const rows=all.filter(r=>cohort==='All 211'||Boolean(r.in_analyzed_95)===(cohort==='Graded 95'));
   const selected=chooseFields(controls,kind,featureKeys,state,render);
   add(controls,'p',featureKeys.length+' features · '+rows.length+' papers. Each paper counts once per feature.');
   if(!selected.length){add(output,'p','Choose two or more features.');return}
   const params=new URLSearchParams(location.hash.slice(1));params.set('view',JSON.stringify(state));history.replaceState(null,'','#'+params);
   await plot(output,{context:{source,kind,items:rows},x:'Feature',y:'Papers',stack:true,traces:compareFeatures(rows,selected)},'AVA-features',[['Paper',...selected],...rows.map(r=>[r.paper_record_id,...selected.map(k=>r[k]||'No assertion')])]);
   add(output,'p','Combined states reflect different subjects in a paper. No assertion means the field has no entry.');
   return
  }
  if(many.includes(kind)){
   const allowed=['Radar','Overlaps'].includes(kind)?numeric.filter(k=>k!=='Row count'&&all.every(r=>r[k]==null||[0,1].includes(r[k]))):['Flow','Parallel bands'].includes(kind)?small:numeric;
   const selected=chooseFields(controls,kind,allowed,state,render);
   if(!selected.length){add(output,'p','Select enough compatible fields or choose another dataset.');return}
   const filter=field('filter','Filter',['None',...fields],'None');
   const keep=filter==='None'?null:field('match','Keep',[...new Set(all.map(r=>String(r[filter]??'Missing')))].sort());
   const subset=all.filter(r=>(keep===null||String(r[filter]??'Missing')===keep)&&selected.every(k=>r[k]!=null&&r[k]!==''));
   add(controls,'p',subset.length+' of '+all.length+' '+unit+' with values for every selected field.');
   if(!subset.length){add(output,'p','No rows have all these fields. Change the selection.');return}
   const params=new URLSearchParams(location.hash.slice(1));params.set('view',JSON.stringify(state));history.replaceState(null,'','#'+params);
   await plot(output,{context:{source,kind,items:subset,keys:selected,filter,match:keep},x:'',y:kind==='Overlaps'?'Rows':'',traces:multi(kind,subset,selected)},'AVA-chart',[selected,...subset.map(r=>selected.map(k=>r[k]))]);

   return
  }
  const scatter=three||['Bubble','Scatter','Density','Contours'].includes(kind),dist=['Box','Violin','Study dots','Ridges'].includes(kind),hist=['Histogram','Cumulative line'].includes(kind),heat=['Heatmap','Bubble table','3D bars'].includes(kind);
  const x=field('x','X',scatter||hist?numeric:categories,source==='Papers'?(scatter?'n_modules':'year_int'):source==='Horizon trials'?'steps':small.find(k=>k!=='Row count')||fields[0]);
  const y=hist?null:field('y','Y',heat?categories:scatter||dist?numeric:['Count',...numeric],heat?small.find(k=>k!==x):scatter||dist?numeric.find(k=>k!==x):'Count');
  const z=three?field('z','Z',numeric,numeric.find(k=>k!==x&&k!==y)):null;
  const size=bubble?field('size','Size',numeric,numeric[0]):null;
  const agg=!scatter&&!hist&&!dist&&!heat&&y!=='Count'?field('agg','Summarize',['Mean','Sum','Minimum','Maximum'],'Mean'):null;
  const single=['Pie','Donut','Treemap','Funnel','Density','Contours','Heatmap','3D surface','3D bars','Bubble table','Icicle','Unit squares','Triangle'].includes(kind);
  const group=single?'None':field('group','Group by',['None',...small],['Sunburst','Grouped bars','Stacked bars','100% stacked','Slope'].includes(kind)?small.find(k=>k!==x&&k!=='Row count'):'None');
  const filter=field('filter','Filter',['None',...categories],'None');
  const match=filter==='None'?null:field('match','Keep',[...new Set(all.map(r=>String(r[filter]??'Missing')))].sort());
  const keys=[x,y,z,size,group].filter(k=>k&&k!=='None'&&k!=='Count');
  const rows=all.filter(r=>(kind!=='Triangle'||(r[x]>=0&&r[y]>=0&&r[z]>=0&&r[x]+r[y]+r[z]>0))&&(!match||String(r[filter]??'Missing')===match)&&keys.every(k=>r[k]!=null));
  const sp=new URLSearchParams(location.hash.slice(1));sp.set('view',JSON.stringify(state));history.replaceState(null,'','#'+sp);
  add(controls,'p',rows.length+' of '+all.length+' '+unit+' with values for this view.');
  btn(controls,'Reset',()=>{state={};render()});
  if(!rows.length){add(output,'p','No matching values. Change a field or reset.');return}
  const by=(list,key)=>Map.groupBy(list,r=>key==='None'?source:String(r[key]));
  const traces=[];
  if(!scatter&&!hist&&new Set(rows.map(r=>r[x])).size>300){add(output,'p','More than 300 X categories. Choose a smaller group or filter the rows.');return}
  if((heat||kind==='3D surface')&&new Set(rows.map(r=>r[x])).size*new Set(rows.map(r=>r[y])).size>40000){
   add(output,'p','Choose axes with fewer distinct values, or filter to a smaller group.');return
  }
  for(const [name,g] of by(rows,group)){
   const t={name,x:g.map(r=>r[x]),y:g.map(r=>r[y]),type:'bar'};
   const raw=g.map(r=>r.paper_record_id||r.id||(r.seed!=null?'Seed '+r.seed:source));
   if(kind==='3D surface'||heat){
    const unique=k=>[...new Set(g.map(r=>r[k]))].sort((a,b)=>String(a).localeCompare(String(b),'en',{numeric:true}));
    t.x=unique(x);t.y=unique(y);t.type=heat?'heatmap':'surface';
    const cells=Map.groupBy(g,r=>JSON.stringify([r[x],r[y]]));
    t.z=t.y.map(b=>t.x.map(a=>{const c=cells.get(JSON.stringify([a,b]))||[];return heat?c.length:c.length?c.reduce((s,r)=>s+r[z],0)/c.length:null}));
    if(!heat)add(controls,'p','Surface height is the mean Z per X/Y pair. Sparse grids may have gaps.')
   }else if(scatter){
    t.type=three?'scatter3d':kind==='Density'?'histogram2d':kind==='Contours'?'histogram2dcontour':'scatter';
    if(t.type.startsWith('scatter')){t.mode='markers';t.text=raw;t.marker={opacity:.7,size:three?5:9}}
    if(three)t.z=g.map(r=>r[z]);
    if(bubble){const max=Math.max(1,...rows.map(r=>Math.abs(r[size])));t.marker.size=g.map(r=>4+22*Math.sqrt(Math.abs(r[size])/max))}
   }else if(hist){t.type='histogram';delete t.y}
   else if(dist){t.type=kind.toLowerCase();t.text=raw;t.points='all';t.boxpoints='all'}
   else{
    const entries=[...by(g,x)].sort(([a],[b])=>a.localeCompare(b,'en',{numeric:true}));
    t.x=entries.map(([k])=>k);t.y=entries.map(([,items])=>{
     if(!agg)return items.length;
     const vals=items.map(r=>r[y]),sum=vals.reduce((a,b)=>a+b,0);
     return agg==='Mean'?sum/vals.length:agg==='Sum'?sum:agg==='Minimum'?Math.min(...vals):Math.max(...vals)
    });
    if(['Pie','Donut','Treemap','Sunburst'].includes(kind)){
     t.type=kind==='Donut'?'pie':kind.toLowerCase();t.labels=t.x;t.values=t.y;
     if(kind==='Donut')t.hole=.53;
     if(['Treemap','Sunburst'].includes(kind))t.parents=t.x.map(()=>'')
    }
    if(kind==='Funnel'){t.type='funnel';[t.x,t.y]=[t.y,t.x]}
    if(kind==='Area'||kind==='Line'){t.type='scatter';t.mode='lines+markers';if(kind==='Area')t.fill='tozeroy'}
   }
   traces.push(t)
  }
  if(kind==='3D surface'&&!traces[0].z.some((row,i,grid)=>i&&row.some((v,j)=>j&&[v,row[j-1],grid[i-1][j],grid[i-1][j-1]].every(Number.isFinite)))){
   add(output,'p','There are too few neighboring values for a surface. Try a 3D scatter plot.');
   btn(output,'Use 3D scatter',()=>{state.kind='3D scatter';render()});return
  }
  if(kind==='Sunburst'&&group!=='None'){
   const combined={type:'sunburst',labels:[],ids:[],parents:[],values:[]};
   for(const t of traces){
    combined.labels.push(t.name,...t.labels);combined.ids.push(t.name,...t.labels.map(k=>t.name+'/'+k));
    combined.parents.push('',...t.labels.map(()=>t.name));combined.values.push(0,...t.values)
   }
   traces.splice(0,traces.length,combined)
  }
  const title=k=>String(k).replaceAll('_',' ');
  const shown=[...new Set(['paper_record_id','seed','id'].filter(k=>k in rows[0]).concat(keys))];
  const rendered=transform(kind,traces,rows,x,y,z);
  const labels=kind==='3D bars'?{x:traces[0].x,y:traces[0].y}:null;
  plot(output,{context:{source,kind,x,y,z,agg,group,items:rows,filter,match},labels,x:title(x),y:kind==='Cumulative line'?'Cumulative (%)':hist?'Count':(agg?agg+' ':'')+title(y),z:labels?'Count':title(z),traces:rendered,horizontal:kind==='Horizontal bars',stack:kind.includes('tacked'),percent:kind==='100% stacked'},'AVA-chart',[shown,...rows.map(r=>shown.map(k=>r[k]))]).catch(e=>output.textContent=e.message)
 }
 render()
}
