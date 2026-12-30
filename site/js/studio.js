import {experiments,horizons} from './experiments.js';
import {reviewFlag} from './ask.js';
import {sheets,paperGrid} from './explorer.js?v=ava30';
import {story} from './story.js?v=ava31';
import {AVADataStore} from './data-store.js';
const docs='documents/Healthcare_World_Model_';
const help={
 stories:'Follow one ICU patient through all three AVA decisions or choose one of five focused cases. Watch the model trace a mistake and replay the corrected path.',
 cases:'Step through the five focused cases in detail. Inspect the rules, numbers and evidence behind each outcome.',
 blueprint:'Select a part of the diagram to see its supporting papers. Expand the globe to explore the connected records.',
 exploded:'Inspect each layer separately to see what it receives, checks and passes to the next layer.',
 papers:'Search all 211 records. Click a title to read its extracted data. Select two to five papers for a side-by-side comparison.',
 'claim-explorer':'Pick a finding to see which papers count toward it, which were excluded and why.',
 'paper-comparison':'Choose two to five papers. Compare reported features and change how much evidence is needed for a check to count.',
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
   event.preventDefault();event.stopPropagation();app.navigateTo('evidence','papers',{subset:'all'});
 });
 const download=btn('Download full KG',()=>graphDownload(app));
 download.className='btn btn-xs btn-accent';
 document.querySelector('.table-toolbar').append(download);
 const nav=document.createElement('nav');nav.className='lab shortcuts';nav.ariaLabel='Quick access';
 const legends=btn('Legends',()=>{
  const box=popup('Legends and abbreviations');
  const terms={
  "Architecture": {
    "AVA": "Answerability, validity and authority",
    "A–D": "See, understand, plan, then check and approve",
    "M1–M10": "Architecture modules",
    "P1–P6": "Safety points",
    "Id": "Identification gate for causal claims",
    "Q0–Q4": "Query types, from current state to planning",
    "φ": "Formal requirement",
    "A": "See the released record",
    "B": "Understand state and simulate outcomes",
    "C": "Plan and compare options",
    "D": "Human review and approval",
    "Q0": "Summarize the current state",
    "Q1": "Forecast under usual care",
    "Q2": "Ask what happens under a specified action",
    "Q3": "Compare treatment regimes",
    "Q4": "Propose a plan subject to approval"
  },
  "Modules": {
    "M1": "Data adapters and provenance",
    "M2": "Observation encoders and fusion",
    "M3": "State and belief-state service",
    "M4": "Typed actions, schedules and support",
    "M5": "Pluggable state dynamics and emission models",
    "M6": "Rollout and predictive-query service",
    "M7": "Outcome readouts and conditional causal reasoning",
    "M8": "Replaceable planner or learned policy",
    "M9": "Safety, security, privacy and runtime assurance",
    "M10": "User interaction, evidence lifecycle and release governance"
  },
  "Papers and data": {
    "001, A01, B001": "Paper IDs from the original, recommended and expanded collections. The prefixes identify collections, not grades.",
    "n": "Number of records in the group",
    "KG": "Knowledge graph",
    "EHR": "Electronic health record",
    "ICU": "Intensive care unit",
    "CI": "Confidence interval",
    "LLM": "Large language model",
    "DOI": "Digital object identifier",
    "CSV / TSV": "Comma- or tab-separated values",
    "JSONL": "One JSON record per line"
  },
  "Capability": {
    "L0": "Representation evaluated only",
    "L1": "Temporal/successor-state prediction",
    "L2": "Specified-action prediction",
    "L3": "Matched alternative-action comparison",
    "L4": "Model-coupled optimization/policy control",
    "not_world_model": "No demonstrated world-model capability"
  },
  "Readiness": {
    "R0": "Concept/position",
    "R1": "Technical/simulation feasibility",
    "R2": "Retrospective internal validation",
    "R3": "External/multi-site validation",
    "R4": "Human/expert evaluation",
    "R5": "Prospective silent/shadow use",
    "R6": "Prospective interventional/feasibility",
    "R7": "Comparative effectiveness",
    "R8": "Authorized use and post-release monitoring"
  },
  "Evidence gates": {
    "G01": "Data, availability, provenance and leakage",
    "G02": "State-transition prediction evidence",
    "G03": "Multi-time prediction and supported horizon",
    "G04": "Uncertainty and calibration acceptance",
    "G05": "Action semantics and matched alternatives",
    "G06": "Causal-effect interpretation",
    "G07": "Model-coupled decision and exploitation assessment",
    "G08": "Risk control and fail behavior",
    "G09": "Transfer, subgroup and composition validation",
    "G10": "Real human and physical-environment evaluation",
    "G11": "Prospective workflow/patient utility",
    "G12": "Release, governance and monitoring"
  }
};
  const search=document.createElement('input');search.type='search';search.placeholder='Find a code or meaning';search.ariaLabel=search.placeholder;
  const list=document.createElement('div');box.append(search,list);
  search.oninput=()=>{
   list.replaceChildren();
   for(const [group,entries] of Object.entries(terms)){
    const rows=Object.entries(entries).filter(([key,value])=>(group+' '+key+' '+value).toLowerCase().includes(search.value.trim().toLowerCase()));
    if(!rows.length)continue;
    const title=document.createElement('h3');title.textContent=group;list.append(title);
    for(const [key,value] of rows){
     const line=document.createElement('p'),code=document.createElement('strong');code.textContent=key;line.append(code,' · '+value);list.append(line)
    }
   }
   if(!list.children.length)list.textContent='No matching terms.'
  };search.oninput();search.focus()
 });
 const items=Object.entries(tools).flatMap(([dest,list])=>list.map(x=>({...x,dest})));
 const category=id=>({discover:'Results & Charts',evaluate:'Build & Review'})[id]||id;
 const open=(id)=>{const item=items.find(x=>x.id===id);app.navigateTo(item.dest,id)};
 document.querySelector('.ava-dest-bar').append(document.getElementById('instrument-island'));
 const directory=btn('Explore all tools',()=>{
 const box=popup('Find a tool');box.closest('dialog').classList.add('tool-finder');box.innerHTML='<input type="search" aria-label="Search tools" placeholder="Search by task or topic"><div class="tiles"></div>';
 const search=box.firstChild;search.focus();search.oninput=()=>{box.lastChild.replaceChildren();for(const item of items){
 if(!(category(item.dest)+' '+item.dest+' '+item.label+' '+help[item.id]).toLowerCase().includes(search.value.toLowerCase()))continue;
 const card=document.createElement('article');card.innerHTML='<small></small><p></p>';card.firstChild.textContent=category(item.dest);card.lastChild.textContent=help[item.id];card.firstChild.after(btn(item.label,()=>{box.closest('dialog').close();open(item.id)}));box.lastChild.append(card)
 }if(!box.lastChild.children.length)box.lastChild.textContent='No matching tools. Try a shorter search.'};search.oninput()
 });
 directory.id='tool-directory';directory.className='btn btn-accent';
 document.getElementById('btn-open-cmdk').before(directory);
 for(const [id,name] of Object.entries({stories:'▶ Run a story',papers:'Papers · 211','chart-builder':'Live charts · XYZ',downloads:'Downloads'})){
 const b=btn(name,()=>open(id));b.dataset.quick=id;nav.append(b)}
 nav.append(btn('Results',()=>open('results')));nav.append(btn('Figures & equations',()=>location.assign('./paper.html?v=16&figure=1')));
 const flag=reviewFlag(()=>selection);
 flag.classList.add('btn','btn-xs','btn-ghost');
 document.getElementById('btn-interpret').before(flag);
 nav.append(legends);
 const pin=document.createElement('span');
 pin.className='pin-label';
 pin.innerHTML='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M14 3l7 7-3 1-4 4-1 4-8-8 4-1 4-4zM9 15l-6 6"/></svg>Pinned shortcuts';
 nav.prepend(pin);nav.ariaLabel='Pinned shortcuts';
 document.querySelector('.ava-dest-bar').before(nav);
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
function graphDownload(app){
 const formats={'CSV · nodes + relationships (ZIP)':'downloads/graph-csv.zip','TSV · nodes + relationships (ZIP)':'downloads/graph-tsv.zip'};
 if(app.worker){
   for(const [label,kind] of [['Nodes · 40,324','nodes'],['Relationships · 100,905','edges'],['Combined · 141,229','all']]){
     formats[label+' (CSV)']=()=>{
       const worker=app.worker;
       const notice=popup('Preparing full CSV');
       notice.textContent='Including all pages, regardless of current filters.';
       const receive=({data})=>{
         if(data.type!=='kgCSV'||data.kind!==kind)return;
         worker.removeEventListener('message',receive);
         if(!data.file){notice.textContent='Graph is loading. Try again or choose the CSV ZIP.';return}
         save('ava-kg-'+kind+'.csv',data.file);
         notice.closest('dialog')?.close()
       };
       worker.addEventListener('message',receive);
       notice.closest('dialog').addEventListener('close',()=>worker.removeEventListener('message',receive));
       worker.postMessage({type:'kgCSV',kind})
     }
   }
 }
 pick('Full knowledge graph',{...formats,'JSONL (ZIP)':'downloads/graph-jsonl.zip','SQLite (ZIP)':'downloads/sqlite.zip','GraphML · topology (ZIP)':'downloads/graphml.zip'})
}
const selection=new Set();
async function papers(root,app,subset){
 const {records}=await AVADataStore.getPapersCatalog();
 root.innerHTML='<div class="eyebrow">Dataset explorer · Capability audit</div><h2>Explore the papers</h2><div class="row subsets"></div><details class="scope"><summary>Why are 95 of 211 papers in the audit?</summary><p>All 211 papers remain in the graph. The audit counts papers with a recorded capability grade from L0 to L4. Screening role and capability grade are separate decisions.</p><p>The 95 graded records include 89 core models, 4 components and 2 pending records. The other 116 include 20 core models, 23 components, 22 surveys, 49 excluded at screening and 2 pending records. A missing grade does not mean that the model failed a check.</p></details><div class="row"><input type="search" placeholder="Search titles, IDs, years, topics" aria-label="Search papers"><select aria-label="Assessment"><option>All papers</option><option>Assessed</option><option>Outside assessment</option><option>Selected only</option></select><select aria-label="Screening role" class="role"><option value="">All screening roles</option></select><button class="compare">Compare</button><button class="clear">Clear selection</button></div><p class="status" role="status"></p><div class="paper-results"></div>';
 let facet=null;const summaries=sheets(root);
 const $=sel=>root.querySelector(sel);
 $('.subsets').before(btn('Download full KG · 40,324 nodes + 100,905 relationships',()=>graphDownload(app)));
 const subsets=['all','assessed','ungraded','selected'];
 const modeControl=$('select');modeControl.selectedIndex=Math.max(0,subsets.indexOf(subset));
 for(const role of new Set(records.map(r=>r.screening_role)))$('.role').add(new Option(role,role));
 for(const [i,label] of ['All 211 papers','95 capability graded','116 without a grade'].entries()){
  $('.subsets').append(btn(label,()=>{modeControl.selectedIndex=i;$('input').value='';$('.role').value='';modeControl.onchange()}))
 }
 let filtered=[];
 const selected=()=>records.filter(r=>selection.has(r.paper_record_id));
 function inspect(r){
 const box=popup(r.title);
 if(/^https?:/.test(r.source_url)){const a=document.createElement('a');a.href=r.source_url;a.target='_blank';a.rel='noopener';a.textContent='Open Paper Source ↗';box.append(a)}
 box.append(btn('Download record',()=>exportRows([r],'paper-'+r.paper_record_id)),btn('Locate in graph',()=>{box.closest('dialog').close();app.openContextualGraphDrawer({targetId:r.paper_version_id,reason:r.title})}));
 function section(k,v){const d=document.createElement('details');d.innerHTML='<summary></summary><pre></pre>';d.firstChild.textContent=k.replaceAll('_',' ')+(Array.isArray(v)?' · '+v.length:'');d.lastChild.textContent=JSON.stringify(v,null,2);box.append(d)}
 section('Catalog record',r);
 fetch('./data/'+r.annotation_path).then(res=>res.json()).then(a=>{box.append(btn('Download extraction',()=>pick('Extraction',{JSON:r.annotation_path})));for(const [k,v] of Object.entries(a))section(k,v)}).catch(()=>box.append('Extraction unavailable.'))
 }
 $('.compare').onclick=()=>{app.evidenceTools.compareIds=selected().map(r=>r.paper_record_id);app.navigateTo('evidence','paper-comparison')};
 $('.clear').onclick=()=>{selection.clear();refresh()};
 function status(){
 $('.status').textContent=(facet?facet[0]+' = '+facet[1]+' · Click the bar again to clear · ':'')+filtered.length+' papers · '+selection.size+' of 5 selected · Compare 2–5 papers.';
 $('.compare').disabled=selection.size<2;
 for(const c of root.querySelectorAll('.paper-results input[type=checkbox]'))c.disabled=selection.size>=5&&!c.checked
 }
 function refresh(){
 const term=$('input').value.toLowerCase(),mode=modeControl.selectedIndex;
 $('.subsets').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',i===mode));
 filtered=records.filter(r=>(!facet||String(r[facet[0]]||'Unreported')===facet[1])&&(!$('.role').value||r.screening_role===$('.role').value)&&[true,r.in_analyzed_95,!r.in_analyzed_95,selection.has(r.paper_record_id)][mode]&&[r.paper_record_id,r.title,r.year,r.world_types,r.modalities,r.source_url].join(' ').toLowerCase().includes(term));
 summaries(filtered,(k,v)=>{facet=facet?.[0]===k&&facet[1]===v?null:[k,v];refresh()});
 grid.update(filtered);status()
 }
 const grid=await paperGrid($('.paper-results'),selection,inspect,popup,()=>{
  if(modeControl.selectedIndex===3)refresh();else status()
 });
 let timer;$('input').oninput=()=>{clearTimeout(timer);timer=setTimeout(refresh,150)};$('.role').onchange=refresh;modeControl.onchange=()=>{facet=null;grid.reset();app.writeUrlHash({dest:'evidence',sub:'papers',subset:subsets[modeControl.selectedIndex]});refresh()};refresh()
}
async function resources(root,app){
 root.innerHTML='<div class="eyebrow">Resource library · Public snapshot</div><h2>Downloads</h2><p>Choose a collection, then a format. Large tables and graphs come in ZIP archives.</p><div class="tiles"></div>';
 const zip=n=>'downloads/'+n+'.zip';
 function card(title,note,formats){
 const box=document.createElement('article');box.innerHTML='<h3></h3><p></p>';box.firstChild.textContent=title;box.lastChild.textContent=note;
 box.append(btn('Download',()=>pick(title,formats)));root.lastChild.append(box)}
 const graph=document.createElement('article');
 graph.innerHTML='<h3>Complete knowledge graph</h3><p>40,324 nodes and 100,905 relationships. Includes all pages and properties, regardless of filters.</p>';
 graph.append(btn('Download full KG',()=>graphDownload(app)));root.lastChild.append(graph);
 card('Ontology','Classes, relations, checks and field definitions. JSON preserves the full hierarchy.',{JSON:docs+'Ontology.json','CSV tables':zip('ontology-tables'),'Guide · Markdown':docs+'Ontology_Guide.md'});
 card('Extracted evidence','Per-paper annotations or five tables of assertions, passages, metrics, relations and entities.',{'JSON per paper':zip('annotations'),'CSV tables':zip('extractions')});
 card('Extraction schema','Field definitions and reference notes.',{'Schema · JSON':docs+'Extraction_Schema.json','Knowledge base · Markdown':docs+'Knowledge_Base.md'});
 card('Audit and simulations','Check definitions, statistics and the two sets of 100 fits.',{'Trajectory data · CSV':'analysis/trajectory_200.csv','Summary · JSON':'analysis/trajectory_summary.json','By year · CSV':'analysis/e6_audit_by_year.csv','Modules · CSV':'analysis/ca4_module_vs_eq.csv','Coding rules · CSV':'analysis/e5_coding_rules.csv','Simulations · JSON':'analysis/simulation_benchmarks.json','Agreement · CSV':'analysis/e12_panel_agreement.csv','Defects · CSV':'analysis/e13_seeded_defects.csv'});
 card('Documentation','Graph checksums and research documentation.',{'Manifest · JSON':'analysis/download_manifest.json','Dictionary · Markdown':'analysis/DATA_DICTIONARY.md','Terms · Markdown':'analysis/TERMS.md'});
 const promptCard=document.createElement('article');
 promptCard.innerHTML='<h3>Ask another model</h3><p>Copy a review prompt with links to the graph, papers and ontology.</p>';
 promptCard.append(btn('Review & copy prompt',()=>document.querySelector('.ask-flag').click()));
 root.lastChild.prepend(promptCard);
 const library=document.createElement('article');library.innerHTML='<h3>Paper figures and equations</h3><p>Browse 26 figures and 15 equations in v16. Select an item to view it or save the original.</p>';
 library.append(btn('Browse figures',()=>location.assign('./paper.html?v=16&figure=1')),btn('Browse equations',()=>location.assign('./paper.html?v=16&equation=1')),btn('Download',()=>pick('Paper collection',{'Figures · ZIP':zip('ava-v16-figures'),'Equations · LaTeX':'downloads/ava-v16-equations.tex'})));root.lastChild.append(library);
 const paper=document.createElement('article');
 paper.innerHTML='<h3>Research paper · PDF</h3><small>Coming soon</small>';
 root.lastChild.prepend(paper);
 const code=document.createElement('article');
 code.innerHTML='<h3>ICU forecasting experiments</h3><p>Choose from 17 experiments or get the full Python suite. No patient data.</p>';
 code.append(btn('Download code',experiments),btn('Explore results',horizons));
 paper.after(code);
 if(new URLSearchParams(location.search).get('chart')==='horizon'&&!document.querySelector('.icu-dialog'))horizons();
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