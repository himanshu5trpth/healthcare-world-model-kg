export const modes=['Bars','Horizontal bars','Grouped bars','Stacked bars','100% stacked','Lollipop','Dot plot','Radial bars','Unit squares','Line','Area','Slope','Pie','Donut','Treemap','Sunburst','Icicle','Funnel','Heatmap','Bubble table','Parallel bands','Flow','Overlaps','Radar','Histogram','Box','Violin','Study dots','Ridges','Cumulative line','Scatter','Bubble','Density','Contours','All pairs','Parallel lines','3D scatter','3D bubble','3D bars','3D surface','Triangle','World map'];
export const many=['Parallel bands','Flow','Overlaps','Radar','All pairs','Parallel lines'];
export function multi(kind,rows,keys){
 const dimensions=keys.map(label=>({label,values:rows.map(r=>r[label])}));
 if(kind==='Parallel bands')return [{type:'parcats',dimensions,arrangement:'freeform'}];
 if(kind==='Parallel lines')return [{type:'parcoords',dimensions}];
 if(kind==='All pairs')return [{type:'splom',dimensions,marker:{size:4,opacity:.6}}];
 if(kind==='Radar'){
  const values=keys.map(k=>rows.reduce((n,r)=>n+r[k],0)*100/rows.length);
  return [{type:'scatterpolar',theta:keys.concat(keys[0]),r:values.concat(values[0]),fill:'toself',name:'Share (%)'}]
 }
 if(kind==='Overlaps'){
  const groups=new Map();
  for(const r of rows){
   const active=keys.filter(k=>r[k]===1).map(k=>k.replaceAll('_',' ')).join(' + ')||'None';
   groups.set(active,(groups.get(active)||0)+1)
  }
  const sorted=[...groups].sort((a,b)=>b[1]-a[1]);
  return [{type:'bar',x:sorted.map(x=>x[0]),y:sorted.map(x=>x[1]),name:'Exact combination'}]
 }
 const ids=new Map(),labels=[],links=new Map();
 function node(i,value){
  const key=i+'|'+value;
  if(!ids.has(key)){ids.set(key,labels.length);labels.push(keys[i]+' · '+value)}
  return ids.get(key)
 }
 for(const r of rows)for(let i=1;i<keys.length;i++){
  const a=node(i-1,r[keys[i-1]]),b=node(i,r[keys[i]]),key=a+','+b;
  if(!links.has(key))links.set(key,{a,b,n:0});links.get(key).n++
 }
 const edges=[...links.values()];
 return [{type:'sankey',node:{label:labels,pad:12},link:{source:edges.map(e=>e.a),target:edges.map(e=>e.b),value:edges.map(e=>e.n)}}]
}
function columns(t){
 const x=[],y=[],z=[],i=[],j=[],k=[],text=[];
 t.z.forEach((line,b)=>line.forEach((height,a)=>{
  if(!height)return;
  const n=x.length;
  for(const dz of [0,height])for(const [dx,dy] of [[-.37,-.37],[.37,-.37],[.37,.37],[-.37,.37]]){
   x.push(a+dx);y.push(b+dy);z.push(dz);text.push(t.x[a]+' · '+t.y[b]+' · '+height)
  }
  for(const [a,b,c,d] of [[0,1,2,3],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]){
   i.push(n+a,n+a);j.push(n+b,n+c);k.push(n+c,n+d)
  }
 }));
 return {type:'mesh3d',x,y,z,i,j,k,intensity:z,text,hoverinfo:'text',colorscale:'Teal',flatshading:true,showscale:false}
}
export function transform(kind,traces,rows,x,y,z){
 const t=traces[0];
 if(kind==='3D bars')return [columns(t)];
 if(kind==='Bubble table'){
  const xx=[],yy=[],size=[];
  t.z.forEach((line,i)=>line.forEach((n,j)=>{if(n){xx.push(t.x[j]);yy.push(t.y[i]);size.push(n)}}));
  return [{type:'scatter',mode:'markers',x:xx,y:yy,text:size.map(n=>n+' rows'),marker:{size,sizemode:'area',sizeref:Math.max(...size)/480,color:size,colorscale:'Teal'}}]
 }
 if(kind==='Triangle')return [{type:'scatterternary',mode:'markers',a:rows.map(r=>r[x]),b:rows.map(r=>r[y]),c:rows.map(r=>r[z]),text:rows.map(r=>r.paper_record_id??r.seed)}];
 if(kind==='Unit squares'){
  const groups=Map.groupBy(rows,r=>String(r[x])),width=Math.ceil(Math.sqrt(rows.length));let idx=0;
  return [...groups].map(([name,g])=>({type:'scatter',mode:'markers',name,x:g.map((_,i)=>(idx+i)%width),y:g.map(()=>Math.floor(idx++/width)),text:g.map(r=>name+' · '+(r.paper_record_id||r.seed||r.id||'row')),hoverinfo:'text',marker:{symbol:'square',size:Math.max(2,Math.min(19,270/width))}}))
 }
 if(kind==='Ridges')return [...Map.groupBy(rows,r=>String(r[x]))].map(([name,g])=>({type:'violin',orientation:'h',side:'positive',points:false,name,x:g.map(r=>r[y]),y:g.map(()=>name),width:1.6,spanmode:'hard'}));
 return traces.flatMap(s=>{
  if(kind==='Lollipop')return [{...s,showlegend:false,type:'scatter',mode:'lines',x:s.x.flatMap(a=>[a,a,null]),y:s.y.flatMap(b=>[0,b,null]),line:{color:'#7897b2',width:2}},{...s,type:'scatter',mode:'markers',marker:{size:11}}];
  if(kind==='Dot plot'||kind==='Study dots')return [{...s,type:'scatter',mode:'markers',marker:{size:10,opacity:.65}}];
  if(kind==='Radial bars')return [{type:'barpolar',name:s.name,theta:s.x.map(String),r:s.y}];
  if(kind==='Slope')return [{...s,type:'scatter',mode:'lines+markers',x:[s.x[0],s.x.at(-1)],y:[s.y[0],s.y.at(-1)]}];
  if(kind==='Icicle')return [{type:'icicle',labels:s.x,values:s.y,parents:s.x.map(()=>'')}];
  if(kind==='Cumulative line'){
   const sorted=s.x.toSorted((a,b)=>a-b);
   return [{type:'scatter',mode:'lines',line:{shape:'hv'},x:sorted,y:sorted.map((_,i)=>(i+1)*100/sorted.length),name:s.name}]
  }
  return [s]
 })
}
