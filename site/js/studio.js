import {sheets} from './explorer.js';
import {story} from './story.js';
import {AVADataStore} from './data-store.js';
const docs='documents/Healthcare_World_Model_';
const help={
 stories:'Run a simulated case. Make a choice and follow it to the outcome. Watch the model trace a mistake and replay the corrected path.',
 cases:'Step through the same five decisions in detail. Inspect the rules, numbers and evidence behind each outcome.',
 blueprint:'Select a part of the diagram to see its supporting papers. Expand the globe to explore the connected records.',
 exploded:'Inspect each layer separately to see what it receives, checks and passes to the next layer.',
 papers:'Search all 211 records. Click a title to read its extracted data. Tick two to five rows for a side-by-side comparison.',
 'claim-explorer':'Pick a finding to see which papers count toward it, which were excluded and why.',
 'paper-comparison':'Choose two to five papers. Compare reported features and change how much evidence is needed for a check to count.',
 'bring-your-own-paper':'Open a PDF on your device. The tool finds possible clues. Check each quotation against the source before accepting it.',
 'gap-explorer':'Choose a model feature and see which papers also report a check for it. Missing documentation is a reason to investigate.',
 'sensitivity-analysis':'Change the group of papers or the evidence rule. See whether the finding changes when you count differently.',
 'legacy-chart':'Browse additional simulation and evidence tables.',
 results:'Explore charts from the paper. Choose a panel, zoom or download the plotted data.',
 'chart-builder':'Pick a dataset and a chart. Change X for horizontal position, Y for height and Z for depth. Drag the 3D plot to rotate it. Export the result or its data.',
 'break-architecture':'Disable a safeguard in a simulation and see what changes when you put it back.',
 'equation-playground':'Choose a rule and change its inputs. Watch the calculation and see when the system should stop.',
 'reproducibility-lab':'Recalculate published results using the bundled data and compare them with the reported values.',
 'build-world-model':'Choose the parts of a proposed model and see what information and safeguards your design still needs.',
 'review-architecture':'Describe an existing design and check which requirements it meets. Use the gaps to plan a review.',
 downloads:'Choose a resource, then choose a format. GraphML keeps connections and types. JSON Lines includes the complete records.',
 'dataset-hub':'Check the dataset version, file descriptions and checksums before reusing the data.'
};
function btn(label,fn){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;return b}
function popup(title){
 const d=document.createElement('dialog');d.className='lab lab-dialog';d.innerHTML='<div class="row"><h2></h2></div><div class="contents"></div>';d.querySelector('h2').textContent=title;d.setAttribute('aria-label',title);d.firstChild.append(btn('Close',()=>d.close()));document.body.append(d);d.onclose=()=>d.remove();d.showModal();return d.lastChild
}
export function helpButton(id,label){
 const b=btn('Help',()=>{popup(label).textContent=help[id]});b.className='plain-help';b.setAttribute('aria-label','Help for '+label);return b
}
export function install(app,tools){
 document.getElementById('assessed-papers').addEventListener('click',event=>{
   event.preventDefault();event.stopPropagation();app.navigateTo('evidence','papers',{subset:'assessed'});
 });
 const nav=document.createElement('nav');nav.className='lab shortcuts';nav.ariaLabel='Quick access';
 const items=Object.entries(tools).flatMap(([dest,list])=>list.map(x=>({...x,dest})));
 const open=(id)=>{const item=items.find(x=>x.id===id);app.navigateTo(item.dest,id)};
 nav.append(btn('All tools',()=>{
 const box=popup('Find a tool');box.innerHTML='<input type="search" aria-label="Search tools" placeholder="Search by task or topic"><div class="tiles"></div>';
 const search=box.firstChild;search.focus();search.oninput=()=>{box.lastChild.replaceChildren();for(const item of items){
 if(!(item.dest+' '+item.label+' '+help[item.id]).toLowerCase().includes(search.value.toLowerCase()))continue;
 const card=document.createElement('article');card.innerHTML='<small></small><p></p>';card.firstChild.textContent=item.dest;card.lastChild.textContent=help[item.id];card.firstChild.after(btn(item.label,()=>{box.closest('dialog').close();open(item.id)}));card.append(helpButton(item.id,item.label));box.lastChild.append(card)
 }if(!box.lastChild.children.length)box.lastChild.textContent='No matching tools. Try a shorter search.'};search.oninput()
 }));
 for(const [id,name] of Object.entries({stories:'▶ Run a story',papers:'Papers · 211','chart-builder':'Live charts · XYZ',downloads:'Downloads'})){
 const b=btn(name,()=>open(id));b.dataset.quick=id;nav.append(b)}
 nav.append(btn('Results',()=>open('results')));nav.append(btn('Figures & equations',()=>location.assign('./paper.html?v=16&figure=1')));
 document.querySelector('.ava-header').append(nav);
 for(const b of document.querySelectorAll('.dock-tool-btn[data-launch-sub], [data-launch-case]')){
 const id=b.dataset.launchSub||'stories';const wrap=document.createElement('div');wrap.className='help-pair';b.replaceWith(wrap);wrap.append(b,helpButton(id,b.firstElementChild.textContent))}
}
function save(name,data){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)}
function pick(title,formats){
 const box=popup(title);box.innerHTML='<p>Choose a format</p><div class="row"></div>';
 for(const [k,v] of Object.entries(formats))box.lastChild.append(btn(k,()=>{if(typeof v==='function')v();else{const a=document.createElement('a');a.href='./data/'+v;a.download=v.split('/').pop();a.click()}box.closest('dialog').close()}))
}
const show=v=>v==null?'—':typeof v==='object'?JSON.stringify(v):String(v);
function exportRows(rows,name){
 const keys=Object.keys(rows[0]);function delimited(sep){return '\ufeff'+[keys,...rows.map(r=>keys.map(k=>r[k]))].map(row=>row.map(v=>{let s=v==null?'':show(v);if(typeof v==='string'&&/^[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}).join(sep)).join('\r\n')}
 pick('Download '+rows.length+' records',{CSV:()=>save(name+'.csv',delimited(',')),TSV:()=>save(name+'.tsv',delimited('\t')),JSON:()=>save(name+'.json',JSON.stringify(rows,null,2)),JSONL:()=>save(name+'.jsonl',rows.map(r=>JSON.stringify(r)).join('\n'))})
}
const selection=new Set();
async function papers(root,app,subset){
 const {records}=await AVADataStore.getPapersCatalog();
 root.innerHTML='<div class="eyebrow">Dataset explorer · Capability audit</div><h2>Explore the papers</h2><div class="row subsets"></div><details class="scope"><summary>Why are 95 of 211 papers in the audit?</summary><p>All 211 papers remain in the graph. The audit counts papers with a recorded capability grade from L0 to L4. Screening role and capability grade are separate decisions.</p><p>The 95 graded records include 89 core models, 4 components and 2 pending records. The other 116 include 20 core models, 23 components, 22 surveys, 49 excluded at screening and 2 pending records. A missing grade does not mean that the model failed a check.</p></details><div class="row"><input type="search" placeholder="Search titles, IDs, years, topics" aria-label="Search papers"><select aria-label="Assessment"><option>All papers</option><option>Assessed</option><option>Outside assessment</option><option>Selected only</option></select><select aria-label="Screening role" class="role"><option value="">All screening roles</option></select><button class="columns">Columns</button><button class="compare">Compare</button><button class="clear">Clear selection</button><button class="export">Download rows</button></div><p class="status" role="status"></p><div class="sheet" tabindex="0"><table><thead></thead><tbody></tbody></table></div>';
 let facet=null;const summaries=sheets(root,records,selection,inspect,popup,exportRows);
 const $=sel=>root.children[1].querySelector(sel),fields={paper_record_id:'ID',title:'Paper',year:'Year',screening_role:'Screening role',in_analyzed_95:'Capability audit',capability_level:'Capability',readiness_rung:'Readiness',n_modules:'Modules',n_checks:'Checks',pdf_pages:'Pages',world_types:'World types',modalities:'Modalities',completion_state:'Review status'};
 const subsets=['all','assessed','ungraded','selected'];
 const modeControl=$('select');modeControl.selectedIndex=Math.max(0,subsets.indexOf(subset));
 for(const role of new Set(records.map(r=>r.screening_role)))$('.role').add(new Option(role,role));
 for(const [i,label] of ['All 211 papers','95 capability graded','116 without a grade'].entries()){
  $('.subsets').append(btn(label,()=>{modeControl.selectedIndex=i;$('input').value='';$('.role').value='';modeControl.onchange()}))
 }
 const visible=new Set(Object.keys(fields));for(const k of Object.keys(records[0]))fields[k]??=k.replaceAll('_',' ');
 let key='paper_record_id',dir=1,filtered=[];
 const selected=()=>records.filter(r=>selection.has(r.paper_record_id));
 function inspect(r){
 const box=popup(r.title);
 if(/^https?:/.test(r.source_url)){const a=document.createElement('a');a.href=r.source_url;a.target='_blank';a.rel='noopener';a.textContent='Open Paper Source ↗';box.append(a)}
 box.append(btn('Download record',()=>exportRows([r],'paper-'+r.paper_record_id)),btn('Locate in graph',()=>{box.closest('dialog').close();app.openContextualGraphDrawer({targetId:r.paper_version_id,reason:r.title})}));
 function section(k,v){const d=document.createElement('details');d.innerHTML='<summary></summary><pre></pre>';d.firstChild.textContent=k.replaceAll('_',' ')+(Array.isArray(v)?' · '+v.length:'');d.lastChild.textContent=JSON.stringify(v,null,2);box.append(d)}
 section('Catalog record',r);
 fetch('./data/'+r.annotation_path).then(res=>res.json()).then(a=>{box.append(btn('Download extraction',()=>pick('Extraction',{JSON:r.annotation_path})));for(const [k,v] of Object.entries(a))section(k,v)}).catch(()=>box.append('Extraction unavailable.'))
 }
 $('.columns').onclick=()=>{const box=popup('Show columns');for(const [k,label] of Object.entries(fields)){
 const l=document.createElement('label');l.innerHTML='<input type="checkbox">';l.append(label);const c=l.firstChild;c.checked=visible.has(k);c.disabled=k==='title';c.onchange=()=>{if(c.checked)visible.add(k);else visible.delete(k);refresh()};box.append(l)}};
 $('.compare').onclick=()=>{app.evidenceTools.compareIds=selected().map(r=>r.paper_record_id);app.navigateTo('evidence','paper-comparison')};
 $('.export').onclick=()=>exportRows(selection.size?selected():filtered,'ava-papers');
 $('.clear').onclick=()=>{selection.clear();refresh()};
 function status(){
 $('.status').textContent=(facet?facet[0]+' = '+facet[1]+' · Click the bar again to clear · ':'')+filtered.length+' rows · '+selection.size+' of 5 selected · Compare 2–5 papers. Download '+(selection.size?'selected':'filtered')+' rows.';
 $('.compare').disabled=selection.size<2;$('.export').disabled=!selection.size&&!filtered.length;
 for(const c of root.querySelectorAll('tbody input'))c.disabled=selection.size>=5&&!c.checked
 }
 function refresh(){
 const term=$('input').value.toLowerCase(),mode=$('select').selectedIndex;
 $('.subsets').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',i===mode));
 filtered=records.filter(r=>(!facet||String(r[facet[0]]||'Unreported')===facet[1])&&(!$('.role').value||r.screening_role===$('.role').value)&&[true,r.in_analyzed_95,!r.in_analyzed_95,selection.has(r.paper_record_id)][mode]&&[r.paper_record_id,r.title,r.year,r.world_types,r.modalities,r.source_url].join(' ').toLowerCase().includes(term));
 summaries(filtered,(k,v)=>{facet=facet?.[0]===k&&facet[1]===v?null:[k,v];refresh()});
 filtered.sort((a,b)=>dir*show(a[key]).localeCompare(show(b[key]),'en',{numeric:true}));
 const head=$('thead');head.innerHTML='<tr><th>Pick</th></tr>';for(const k of visible){const th=document.createElement('th');th.append(btn(fields[k]+(k===key?(dir===1?' ↑':' ↓'):''),()=>{dir=k===key?-dir:1;key=k;refresh()}));head.firstChild.append(th)}
 const body=$('tbody');body.replaceChildren();for(const r of filtered){
 const row=body.insertRow(),id=r.paper_record_id,c=document.createElement('input');c.type='checkbox';c.checked=selection.has(id);c.setAttribute('aria-label','Select '+id);row.insertCell().append(c);
 c.onchange=()=>{if(c.checked)selection.add(id);else selection.delete(id);if(mode===3)refresh();else status()};
 for(const k of visible){const td=row.insertCell();if(k==='title'){td.className='paper-name';const a=document.createElement('a');a.href=r.source_url;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Open Paper Source ↗';td.append(btn(r.title,()=>inspect(r)),a)}else{const v=typeof r[k]==='boolean'?(r[k]?'Yes':'No'):Array.isArray(r[k])&&r[k].every(x=>typeof x==='string')?(r[k].map(x=>x.replace(/^WT_/,'').replaceAll('_',' ')).join(', ')||'—'):show(r[k]);td.textContent=v.slice(0,90)+(v.length>90?'…':'');if(v.length>90)td.title=v;
 if(k==='n_modules'||k==='n_checks'){if(r[k]!=null){td.className='measure';td.style.setProperty('--amount',100*r[k]/(k==='n_checks'?18:10)+'%')}}
 if(k==='in_analyzed_95'){td.className='assessed';td.textContent=r[k]?'Graded':'No grade';td.dataset.assessed=String(r[k])}
 if(k==='capability_level'&&r[k])td.className='level'}}
 }status()
 }
 let timer;$('input').oninput=()=>{clearTimeout(timer);timer=setTimeout(refresh,150)};$('.role').onchange=refresh;modeControl.onchange=()=>{facet=null;app.writeUrlHash({dest:'evidence',sub:'papers',subset:subsets[modeControl.selectedIndex]});refresh()};refresh()
}
async function resources(root,app){
 root.innerHTML='<div class="eyebrow">Resource library · Public snapshot</div><h2>Downloads</h2><p>Choose a collection, then a format. Large tables and graphs come in ZIP archives.</p><div class="tiles"></div>';
 const zip=n=>'downloads/'+n+'.zip';
 function card(title,note,formats){
 const box=document.createElement('article');box.innerHTML='<h3></h3><p></p>';box.firstChild.textContent=title;box.lastChild.textContent=note;
 box.append(btn('Download',()=>pick(title,formats)));root.lastChild.append(box)}
 card('Knowledge graph','40,324 nodes and 100,905 links. GraphML contains topology and types. The other formats include properties.',Object.fromEntries(['GraphML','CSV','TSV','JSONL','SQLite'].map((x,i)=>[x,zip(['graphml','graph-csv','graph-tsv','graph-jsonl','sqlite'][i])])));
 card('Ontology','Classes, relations, checks and field definitions. JSON preserves the full hierarchy.',{JSON:docs+'Ontology.json','CSV tables':zip('ontology-tables'),'Guide · Markdown':docs+'Ontology_Guide.md'});
 card('Paper catalog','211 records with identifiers, study characteristics and assessment status.',{CSV:'analysis/papers_flat.csv',JSON:'analysis/papers_catalog.json','Registry · JSONL':'registry.jsonl','Registry · gzip':'registry.jsonl.gz'});
 card('Extracted evidence','Per-paper annotations or five tables of assertions, passages, metrics, relations and entities.',{'JSON per paper':zip('annotations'),'CSV tables':zip('extractions')});
 card('Extraction schema','Field definitions and reference notes.',{'Schema · JSON':docs+'Extraction_Schema.json','Knowledge base · Markdown':docs+'Knowledge_Base.md'});
 card('Audit and simulations','Check definitions, statistics and the two sets of 100 fits.',{'Trajectory data · CSV':'analysis/trajectory_200.csv','Summary · JSON':'analysis/trajectory_summary.json','By year · CSV':'analysis/e6_audit_by_year.csv','Modules · CSV':'analysis/ca4_module_vs_eq.csv','Coding rules · CSV':'analysis/e5_coding_rules.csv','Simulations · JSON':'analysis/simulation_benchmarks.json','Agreement · CSV':'analysis/e12_panel_agreement.csv','Defects · CSV':'analysis/e13_seeded_defects.csv'});
 card('Public release','Original dataset package, documentation and integrity checks.',{'ZIP':zip('ava-public-dataset-v2.0'),'Manifest · JSON':'analysis/download_manifest.json','Dictionary · Markdown':'analysis/DATA_DICTIONARY.md','Terms · Markdown':'analysis/TERMS.md'});
 const library=document.createElement('article');library.innerHTML='<h3>Paper figures and equations</h3><p>Browse 26 figures and 15 equations in v16. Select an item to view it or save the original.</p>';
 library.append(btn('Browse figures',()=>location.assign('./paper.html?v=16&figure=1')),btn('Browse equations',()=>location.assign('./paper.html?v=16&equation=1')),btn('Download',()=>pick('Paper collection',{'Figures · ZIP':zip('ava-v16-figures'),'Equations · LaTeX':'downloads/ava-v16-equations.tex'})));root.lastChild.append(library);
 const chart=app.discoverTools.lastChart;
 if(chart)card('Your latest chart',chart.title,chart.formats);
 else card('Chart data','Open the live chart builder to choose axes and export a custom figure.',{'Open builder':()=>app.navigateTo('discover','chart-builder'),'Module counts · CSV':'analysis/ca4_module_vs_eq.csv','Benchmark data · JSON':'analysis/simulation_benchmarks.json'});
 const b=document.createElement('article');b.innerHTML='<h3>Architecture</h3><p>Full diagram with the clinician, model components and approval process.</p>';b.append(btn('Download',()=>pick('Architecture',{'Vector · SVG':'../assets/architecture/healthcare_world_model_architecture.svg','Evidence paths · JSON':'architecture-evidence.json'})));root.lastChild.append(b)
}
export async function renderStudio(host,app,sub,extra){
 host.innerHTML='<section class="lab">Loading…</section>';const root=host.firstChild;
 try{
 if(sub==='stories')return story(host,app,extra.episode,extra.autoplay===true);
 if(sub==='papers')return await papers(root,app,extra.subset);
 if(sub==='downloads')return await resources(root,app);
 }catch(e){root.textContent='Could not open this resource. '+e.message}
}