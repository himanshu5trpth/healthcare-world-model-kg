import {equations,figures} from './reading-guide.js?v=17';
const explanations=[
 ['The decision world','Separate the patient state, hidden influences, actions and observations. The model also needs to describe how care is chosen and when measurements arrive.'],
 ['What was known at the time?','A sample drawn at 08:00 and reported at 08:45 cannot inform an 08:30 decision. The record includes only information available by the time of the query.'],
 ['The learned world model','The encoder and filter estimate the current state from observations. The model then describes future states, measurements and their timing.'],
 ['Observing and intervening','The first distribution asks what would happen if we set the treatment. The second describes patients who happened to receive it. Their initial conditions can differ.'],
 ['When may the model rank treatments?','A treatment effect or ranking requires an identification argument for the question being asked. A forecast alone cannot supply that argument.'],
 ['Comparing eligible plans','The score combines expected cost and a penalty for uncertainty. The planner compares only plans that pass the required checks.'],
 ['Estimating an outcome under a regime','Average the outcome over possible histories under the proposed treatment rule. This requires consistency, sequential exchangeability and sufficient support.'],
 ['The empirical forecast horizon','Starting at the first step, check the estimated error at every step. Stop the accepted interval before the first failure.'],
 ['A simultaneous error bound','With exchangeable calibration and test trajectories, the first-exceedance rule limits the chance of any error above tolerance in the accepted interval. The guarantee averages over calibration and test draws.'],
 ['Where an answer is valid','The inputs must have been released, the time must be within the usable horizon, and the proposed action and population must be supported.'],
 ['Action support','Compare the proposed action distribution to the one observed in care for comparable histories. A large ratio signals reliance on actions rarely taken in the data.'],
 ['Checking support from observations','Subtract an uncertainty allowance from the observed frequency. Compare the lower bound to the required minimum before allowing the action.'],
 ['Present, revise or abstain','Present an eligible proposal for review. If another plan is possible, revise the proposal. If no plan qualifies, abstain. Presenting a plan does not authorize execution.'],
 ['Monitoring prediction errors','Count confirmed misses among all forecasts due. Compare that fraction with the reference rate and check how many outcomes remain unresolved.'],
 ['How error propagates','The initial error can grow at each step. Each new approximation error also travels through the remaining steps. The bound depends on the stated local assumptions.']
];
const names=['Two responses to one clinical question','Healthcare architecture','Components and checks','Types of clinical questions','Four simulation tests','Coverage by capability','The 95-record audit','Coding rules','Audit by year','Architecture module key','Forecast horizons','Planner sensitivity','Simulation inference','Two families of dynamics','Planner inference','Audit inference','World types','Annotation agreement','Translational evidence','Decision utility','Appraisal completeness','Model panel results','Appraisal prompt','Architecture view','Module evidence','One ICU patient, three decisions','G-Net dossier','Extraction instructions','Evidence sources','Reading a paper','Ontology classification','Recording evidence','Identifiers and coverage','Graph construction','Semantic validation'];
const params=new URLSearchParams(location.search),kind=params.has('equation')?'equation':'figure',n=Number(params.get(kind)||1);
const base='./assets/paper-v16/',section=document.querySelector('section'),footer=document.querySelector('footer'),select=document.querySelector('select');
const version=params.get('v')==='16'?'16':'17';
document.querySelector('main>small').textContent='RESEARCH COMPANION / V'+version;
const url=(k,i)=>'?v='+version+'&'+k+'='+i;
function add(tag,text,parent=section){const el=document.createElement(tag);el.textContent=text;parent.append(el);return el}
function link(text,href,parent){const a=add('a',text,parent);a.href=href;return a}
function readingGuide(entry,math){
 if(!entry)return;
 const [example,consequence,...terms]=entry;
 const panel=add('div','');panel.className='guide';
 const key=add('div','',panel);
 add('h2',math?'What the symbols mean':'How to read the figure',key);
 const glossary=add('dl','',key);
 for(const [label,meaning] of terms){
  const term=add('dt',label,glossary);
  if(math)katex.render(label,term,{throwOnError:true});
  add('dd',meaning,glossary);
 }
 const notes=add('div','',panel);
 add('h2',math?'Worked example':'Follow an example',notes);
 add('p',example,notes);
 add('h2',math?'What changes if a part is missing?':'What could go wrong?',notes);
 add('p',consequence,notes);
}
async function init(){
 if(kind==='figure'&&(n===23||n>=28)){location.replace('./#dest=evidence&sub=papers');return}
 const catalog=await (await fetch(base+'index.json?v='+version)).json();
 if(version==='17') ['The architecture and the knowledge graph','Score Outcomes and the assumptions behind a treatment effect','Three decisions for one simulated patient','The G-Net paper dossier'].forEach((caption,i)=>{const id=24+i,image='v17-'+id+'.jpg';catalog.figure[id]={caption,images:[{image,original:image}],parts:[]};});
 for(const key of ['figure','equation']){
 const group=add('optgroup','',select);group.label=key==='figure'?'Figures':'Equations';
 for(const id of Object.keys(catalog[key])){
 if(key==='figure'&&(+id===23||+id>=28))continue;
 const option=add('option',(key==='figure'?'Fig. ':'Eq. ')+id+' · '+(key==='figure'?names[id-1]:explanations[id-1][0]),group);
 option.value=url(key,id);option.selected=key===kind&&Number(id)===n
 }}
 select.onchange=()=>location.assign(select.value);
 const item=catalog[kind][n];if(!item)throw Error('Choose an available entry above.');
 const title=kind==='figure'?'Figure '+n+' · '+names[n-1]:'Equation ('+n+') · '+explanations[n-1][0];
 document.querySelector('h1').textContent=title;document.title=title+' | AVA';
 const actions=add('div','');actions.className='actions';
 if(kind==='equation'){
 const formula=add('div','');formula.id='math';katex.render(item.tex,formula,{displayMode:true,throwOnError:true});
 add('p',explanations[n-1][1]);readingGuide(equations[item.key],true);const details=add('details','');add('summary','Show LaTeX',details);add('pre',item.tex,details);
 const copy=add('button','Copy LaTeX',actions);copy.onclick=async()=>{try{await navigator.clipboard.writeText(item.tex);copy.textContent='Copied'}catch{details.open=true;copy.textContent='Select the LaTeX below'}};
 const ep=['bedside','release','horizon','icu','icu','support','icu','horizon','horizon','release','support','support','authority','authority','horizon'][n-1];
 link('Run a related story','./#dest=architecture&sub=stories&episode='+ep,actions)
 }else{
 if(item.images.length){
 const interactive=[3,5,6,7,8,9,11,12,13,14,15,16,17,18,19,20,21,22].includes(n);
 const live=interactive?add('div',''):null;
 const art=add('div','');art.id='art';
 for(const [i,f] of item.images.entries()){
 const image=add('img','',art);image.src=base+f.image+'?v='+version;image.alt=item.caption;image.style.width=100/item.images.length+'%';image.onclick=()=>art.classList.toggle('zoom');
 const a=link('Download '+(item.images.length>1?'panel '+(i+1)+' · ':'')+f.original.split('.').pop().toUpperCase(),base+f.original+'?v='+version,actions);a.download=f.original}
 if(interactive){
 art.hidden=true;art.style.display='none';
 const toggle=add('button','Original figure',actions);
 toggle.onclick=()=>{art.hidden=!art.hidden;art.style.display=art.hidden?'none':'flex';live.hidden=!art.hidden;toggle.textContent=art.hidden?'Original figure':'Interactive figure'};
 link('All results','./#dest=discover&sub=results',actions);
 await (await import('./results.js')).mount(live,'results',{},n)
 }else{const zoom=add('button','Zoom',actions);zoom.onclick=()=>art.classList.toggle('zoom')}
 }
 add('p',item.caption);readingGuide(figures[n],false);
 for(const [label,txt] of item.parts){add('h2',label);add('pre',txt)}
 if(item.parts.length){const a=link('Download text',URL.createObjectURL(new Blob([item.parts.map(x=>x.join('\n')).join('\n\n')],{type:'text/plain'})),actions);a.download='AVA-figure-'+n+'.txt'}
 const route=[1,4,26].includes(n)?'architecture&sub=stories&episode=bedside':n===24?'graph&sub=graph':[2,10,25].includes(n)?'architecture&sub=blueprint'+(n===25?'&comp=outcomes':''):n===27?'evidence&sub=papers':n===23?'evaluate&sub=review-architecture':'discover&sub=chart-builder';
 link([1,4,26].includes(n)?'Run the ICU story':n===24?'Explore the graph':[2,10,25].includes(n)?'Explore architecture':n===27?'Browse papers':n===23?'Review a design':'Build a chart','./#dest='+route,actions)
 }
 if(n>1)link('← Previous',url(kind,kind==='figure'&&n===24?22:n-1),footer);
 if(catalog[kind][n+1]&&n!==27)link('Next →',url(kind,kind==='figure'&&n===22?24:n+1),footer);
 link('Open the graph','./',footer)
}
init().catch(e=>{document.querySelector('h1').textContent='Could not load this item';add('p',e.message)})

import('./ask.js').then(({reviewFlag})=>document.querySelector('nav').append(reviewFlag()));
