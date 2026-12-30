// Small, dependency-free ZIP writer for the selected UTF-8 source files (stored entries).
const enc=new TextEncoder()
function crc(bytes){
 let v=-1
 for(const byte of bytes){
  v^=byte
  for(let i=0;i<8;i++) v=(v>>>1)^((v&1)?0xedb88320:0)
 }
 return ~v>>>0
}
export function archive(files){
 const chunks=[],directory=[]
 let offset=0,size=0
 const pack=(...values)=>new Uint8Array(values.flatMap(n=>Array.isArray(n)?[n[0],n[0]>>>8,n[0]>>>16,n[0]>>>24]:[n,n>>>8]))
 for(const [path,text] of Object.entries(files)){
  if(!/^[a-zA-Z0-9_./-]+$/.test(path)||path.includes('..')||path.startsWith('/'))throw Error('Invalid filename')
  const name=enc.encode(path),data=enc.encode(text)
  const meta=[20,2048,0,0,33,[crc(data)],[data.length],[data.length],name.length,0]
  const header=pack([0x04034b50],...meta)
  const record=pack([0x02014b50],20,...meta,0,0,0,[0],[offset])
  chunks.push(header,name,data)
  directory.push(record,name)
  offset+=header.length+name.length+data.length
  size+=record.length+name.length
 }
 const n=directory.length/2
 return new Blob([...chunks,...directory,pack([0x06054b50],0,0,n,n,[size],[offset],0)],{type:'application/zip'})
}
export function selectFiles({files,catalog,order},ids){
 if(!ids.length)throw Error('Select an experiment')
 if(ids.length===Object.keys(catalog).length)return files
 const needed=new Set(ids.flatMap(id=>catalog[id].modules))
 const stages=new Set(ids.flatMap(id=>catalog[id].run))
 const selected=Object.fromEntries(Object.entries(files).filter(([p])=>!p.startsWith('tests/')&&(!p.startsWith('src/')||needed.has(p.split('/').pop().slice(0,-3)))))
 const run=order.filter(name=>stages.has(name))
 selected['run_all.py']=['from pathlib import Path','import sys','from importlib import import_module','root = Path(__file__).resolve().parent','sys.path.insert(0, str(root / "src"))','for stage in '+JSON.stringify(run)+':','    print(stage, flush=True)','    result = import_module("ava_exp." + stage).run(root)','    if result["status"] != "ok":','        raise SystemExit(stage + " failed. See outputs.")',''].join('\n')
 selected['README.md']+='\nSelected experiments\n\n'+ids.map(i=>'- '+catalog[i].label).join('\n')+'\n\nRun order including prerequisites\n\n'+run.join(' → ')+'\n'
 return selected
}
function dialog(title){
 const d=document.createElement('dialog')
 d.className='lab-dialog lab icu-dialog'
 d.setAttribute('aria-label',title)
 d.innerHTML='<button style="float:right">Close</button><h2></h2>'
 d.querySelector('h2').textContent=title
 d.querySelector('button').onclick=()=>d.close()
 d.onclose=()=>d.remove()
 document.body.append(d)
 d.showModal()
 return d
}
function save(blob,name){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(blob);a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
export async function experiments(){
 const d=dialog('Download experiment code')
 const status=document.createElement('p');status.role='status';status.textContent='Preparing the list…';d.append(status)
 try{
  const res=await fetch(new URL('../data/downloads/ava-experiments.json',import.meta.url))
  if(!res.ok)throw Error('Unavailable')
  const data=await res.json()
  const body=document.createElement('div')
  body.innerHTML='<p>Python source only. Use your own authorized MIMIC-IV v3.1 data. Required stages are included automatically.</p><label><input type="checkbox" checked> <b>All experiments, tests and audit</b></label><hr><div class="icu-list"></div>'
  d.insertBefore(body,status)
  const all=body.querySelector('input'),list=body.querySelector('.icu-list')
  for(const [id,item] of Object.entries(data.catalog)){
   const l=document.createElement('label')
   l.innerHTML='<input type="checkbox" checked> '
   l.firstChild.value=id;l.append(item.label);list.append(l)
  }
  const inputs=[...list.querySelectorAll('input')]
  const action=document.createElement('button');d.append(action)
  const chosen=()=>inputs.filter(i=>i.checked).map(i=>i.value)
  function update(){
   const n=chosen().length
   all.checked=n===inputs.length;all.indeterminate=n>0&&!all.checked
   status.textContent=n+' of '+inputs.length+' experiments selected'
   action.disabled=!n;action.textContent=all.checked?'Download all · ZIP':'Download selection · ZIP'
  }
  all.onchange=()=>{inputs.forEach(i=>i.checked=all.checked);update()}
  list.onchange=update;update()
  action.onclick=()=>save(archive(selectFiles(data,chosen())),all.checked?'AVA-experiments.zip':'AVA-selection.zip')
 }catch{status.textContent='Could not load the code. Close and try again.'}
}
export function horizons(){
 const d=dialog('How much of 12 hours can we answer?')
 d.insertAdjacentHTML('beforeend','<p>Mean arterial pressure under recorded care · 100 overlapping splits · Same release-time predictor</p><div class="row"><button>18 mmHg</button><button>10 mmHg</button></div><p>Median hours returned · Trajectories with at least one error above tolerance</p><div class="icu-bars"></div><aside aria-live="polite"></aside><small>AVA · Table IV · Experimental tolerances. Select a row for hourly errors and withheld forecasts.</small>')
 const rows=['Full forecast','Hourly check','First exceedance']
 const stats={18:[[12,47.30,9.20,0],[7,31.80,8.42,42.44],[1,6.84,6.75,91.50]],10:[[12,89.06,30.73,0],[0,null,null,100],[0,null,null,100]]}
 const buttons=[...d.querySelectorAll('.row button')],bars=d.querySelector('.icu-bars')
 function draw(t){
  buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.textContent.startsWith(t))))
  bars.replaceChildren()
  stats[t].forEach(([hours,path,step,held],i)=>{
   const b=document.createElement('button')
   b.innerHTML='<strong>'+rows[i]+'</strong><span>'+hours+' h</span><span>'+(path===null?'No forecast':path.toFixed(2)+'%')+'</span><i></i><i></i>'
   b.querySelectorAll('i').forEach((el,j)=>el.style.setProperty('--fill',(j?path||0:100*hours/12)+'%'))
   b.onclick=()=>{
    for(const row of bars.children)row.setAttribute('aria-pressed',String(row===b))
    d.querySelector('aside').textContent=rows[i]+' withheld '+held.toFixed(2)+'% of requested hours. '+(step===null?'No hours were returned, so an error rate cannot be estimated.':step.toFixed(2)+'% of returned hours exceeded '+t+' mmHg. The trajectory rate counts a stay once even if several hours missed.')
   }
   bars.append(b)
  })
  bars.lastChild.click()
 }
 buttons[0].onclick=()=>draw(18);buttons[1].onclick=()=>draw(10);draw(18)
}

