// Coordinates in the original 1177 × 465 draw.io export. Routes travel along
// the diagram's connector lanes, including the return path to the reviewer.
const bounds={
 start:[8,301,131,47],intake:[10,106,186,56],encoder:[10,24,181,49],
 belief:[258,34,172,57],dynamics:[445,26,197,59],rollout:[332,120,165,71],
 causal:[508,116,173,73],action:[730,32,166,60],planner:[731,116,165,59],
 guard:[934,26,230,55],governance:[934,104,127,55],approval:[948,185,143,64],
 drift:[628,242,262,35],end:[1117,98,43,65]
};
const lanes={
 'start-intake':'M22 301 V162','intake-encoder':'M100 106 V73',
 'encoder-belief':'M191 51 H258','intake-belief':'M196 138 H254 Q264 138 264 128 V90',
 'belief-dynamics':'M430 58 H445','dynamics-rollout':'M466 85 V120',
 'rollout-causal':'M497 157 H508','causal-planner':'M681 145 H731',
 'planner-guard':'M896 145 H904 Q913 145 913 136 V62 Q913 53 922 53 H934',
 'guard-governance':'M995 81 V104','governance-end':'M1061 131 H1119',
 'governance-approval':'M1020 159 V186','approval-drift':'M1020 249 V290 H853 V278',
 'drift-end':'M890 259 H914 V200 H1107 V130 H1119',
 'belief-action':'M430 58 H445 L462 26 H625 L642 59 H730',
 'action-dynamics':'M730 59 H642','planner-governance':'M896 145 H934',
 'causal-guard':'M681 145 H703 Q710 145 710 138 V111 Q710 105 717 105 H904 Q913 105 913 96 V62 Q913 53 922 53 H934',
 'rollout-planner':'M497 157 H502 V111 H707 Q717 111 717 121 V136 Q717 145 726 145 H731',
 'rollout-guard':'M497 157 H508 V110 H700 V145 H730 V107 H904 Q913 107 913 98 V62 Q913 53 922 53 H934',
 'rollout-governance':'M497 157 H508 V110 H700 V145 H731 V176 H896 V145 H934'
};
const titles={start:'Health record',intake:'M1 · Data adapters',encoder:'M2 · Encode and fuse',belief:'M3 · Current state',action:'M4 · Candidate actions',dynamics:'M5 · Next-state model',rollout:'M6 · Roll out futures',causal:'M7 · Score outcomes',planner:'M8 · Planner',guard:'M9 · Safety checks',governance:'M10 · Show and approve',approval:'Approval check',drift:'Watch in use',end:'Response to clinician'};
export function architectureStage(root){
 const map=root.querySelector('.map'),progress=root.querySelector('progress'),status=root.querySelector('.step-label');
 map.innerHTML='<div class="arch-sheet"><img alt="Healthcare world model architecture with clinician, record and oversight" src="./assets/architecture/healthcare_world_model_architecture.svg"><svg viewBox="0 0 1177 465" aria-hidden="true"></svg></div>';
 const svg=map.querySelector('svg'),sheet=map.firstChild;
 let current,zoom=1;
 function scale(amount){
  zoom=Math.max(1,Math.min(3,amount));sheet.style.width=zoom*100+'%';
  if(current)center(current)
 }
 function center([x,y,w,h]){
  if(zoom===1&&sheet.offsetWidth<=map.clientWidth)return;
  map.scrollTo({left:(x+w/2)*sheet.offsetWidth/1177-map.clientWidth/2,top:(y+h/2)*sheet.offsetHeight/465-map.clientHeight/2,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})
 }
 root.querySelector('.zoom-in').onclick=()=>scale(zoom+.5);
 root.querySelector('.zoom-out').onclick=()=>scale(zoom-.5);
 root.querySelector('.fit').onclick=()=>scale(1);
 root.querySelector('.expand').onclick=()=>document.fullscreenElement?document.exitFullscreen():root.querySelector('.stage').requestFullscreen();
 return function draw(path,at,color,previous=-1,fork=0){
  const back=color==='back',key=path[at];map.dataset.mode=color;
  root.dataset.phase=color;
  status.textContent=(at<0?'Ready':titles[key])+' · '+(at+1)+' / '+path.length;
  progress.max=path.length;progress.value=at+1;svg.replaceChildren();current=bounds[key];
  if(!current)return;
  const parts=[];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const moving=previous>=0&&at!==previous;
  const active=moving?Math.max(at,previous):-1;
  for(let i=1;i<path.length;i++){
   if(i>at&&!back)continue;
   const d=lanes[path[i-1]+'-'+path[i]];
   if(!d)throw Error('Missing connector '+path[i-1]+' to '+path[i]);
   const ink=i===active?'#c6d3df':i<=fork?'#145bba':back&&i<active?'#b82b24':'var(--signal)';
   parts.push('<path d="'+d+'" fill="none" stroke="white" stroke-width="8" stroke-linejoin="round"/>');
   parts.push('<path d="'+d+'" fill="none" stroke="'+ink+'" stroke-linejoin="round" stroke-width="4" '+(back&&i>=active?'stroke-dasharray="7 4"':'')+'/>');
   if(i===active)parts.push('<path class="flight" fill="none" stroke="var(--signal)" stroke-width="6" stroke-linecap="round" pathLength="1" stroke-dasharray="1 1" d="'+d+'"/>')
  }
  for(let i=0;i<=Math.max(at,previous);i++){
   const [x,y,w,h]=bounds[path[i]];
   parts.push('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="7" fill="none" stroke="'+(i<fork?'#145bba':'var(--signal)')+'" stroke-opacity=".68" stroke-width="2.2" stroke-dasharray="6 3"/>')
  }
  parts.push('<g class="traveller"><circle r="13" opacity=".35"/><circle r="7"/></g><g class="focus-box"><rect class="target" rx="6"/><rect class="tag" width="198" height="22" rx="5"/><text/></g>');
  svg.innerHTML=parts.join('');
  const line=svg.querySelector('.flight'),dot=svg.querySelector('.traveller'),focus=svg.querySelector('.focus-box');
  const length=line?.getTotalLength();
  function label(i){
   const [x,y,w,h]=bounds[path[i]],tx=Math.max(4,Math.min(976,x+w/2-99)),ty=y<28?y+h+5:y-26;
   const attrs=(node,values)=>{for(const [key,v] of Object.entries(values))node.setAttribute(key,v)};
   attrs(focus.children[0],{x,y,width:w,height:h});
   attrs(focus.children[1],{x:tx,y:ty});
   attrs(focus.children[2],{x:tx+99,y:ty+15});
   focus.children[2].textContent=titles[path[i]]
  }
  label(moving&&!reduced?previous:at);center(current);
  if(!line||reduced){dot.remove();return}
  let arrived=false;
  function frame(t){
   const f=Math.min(1,t);
   const point=line.getPointAtLength(length*(back?1-f:f));
   line.setAttribute('stroke-dashoffset',(back?-1:1)*(1-f));
   dot.setAttribute('transform','translate('+point.x+' '+point.y+')');
   if(!arrived&&f>=.96){arrived=true;label(at);dot.remove()}
  }
  frame(0);return frame
 }
}
