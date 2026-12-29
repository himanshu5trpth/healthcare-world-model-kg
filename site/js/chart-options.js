export function chooseFields(parent,kind,allowed,state,render){
 const min={Radar:4,'All pairs':3,Overlaps:3}[kind]||2;
 const max={'Feature comparison':12,Radar:9,'All pairs':5,Flow:4,'Parallel bands':5}[kind]||8;
 const selected=new Set((Array.isArray(state.keys)?state.keys:[]).filter(k=>allowed.includes(k)).slice(0,max));
 if(!selected.size)for(const k of allowed.slice(0,min))selected.add(k);
 const title=document.createElement('strong');title.textContent='Compare '+min+'–'+max+' fields';parent.append(title);
 const list=document.createElement('div');list.className='axis-choices';
 for(const key of allowed){
  const label=document.createElement('label'),box=document.createElement('input');box.type='checkbox';box.checked=selected.has(key);
  label.append(box,key);list.append(label);
  box.onchange=()=>{
   if(box.checked)selected.add(key);else selected.delete(key);
   state.keys=[...selected];const y=list.scrollTop;render();const next=parent.querySelector('.axis-choices');if(next)next.scrollTop=y
  };
  box.disabled=!box.checked&&selected.size>=max
 }
 parent.append(list);state.keys=[...selected];return selected.size<min?[]:state.keys
}
export function world(parent,output){
 const note=document.createElement('p');note.textContent='AVA does not record study countries. Paste your own ISO-3 country codes and values, one pair per line. Map boundaries load from Plotly.';output.append(note);
 const input=document.createElement('textarea');input.placeholder='ISO-3, value';input.setAttribute('aria-label','Country codes and values');input.rows=8;parent.append(input);
 const area=document.createElement('div');output.append(area);
 let timer;
 input.oninput=()=>{
  clearTimeout(timer);timer=setTimeout(async()=>{
   const list=input.value.trim().split(/\n/).map(line=>line.trim().split(/[,\s]+/));
   if(!list.every(([code,v])=>/^[a-z]{3}$/i.test(code)&&v!==''&&Number.isFinite(Number(v)))){
    area.textContent='Enter a three-letter country code and a number on each line.';return
   }
   try{
    await Plotly.newPlot(area,[{type:'choropleth',locations:list.map(r=>r[0].toUpperCase()),z:list.map(r=>Number(r[1])),colorscale:'Teal'}],{geo:{projection:{type:'natural earth'}},margin:{l:0,t:10,r:0,b:0}},{responsive:true,displaylogo:false});
    const value=output.querySelector('.map-value')||document.createElement('p');value.className='map-value';output.append(value);
    area.on('plotly_click',e=>{const p=e.points[0];value.textContent=p.location+' = '+p.z+' · Source: your pasted country values'})
   }catch{area.textContent='Map boundaries could not load. Check the connection and try again.'}
  },250)
 }
}
