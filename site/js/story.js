import {architectureStage} from './architecture-story.js?v=ava26';
import {CASE_DEFINITIONS as cases} from './cases-engine.js';
const scripts={
icu:['Does treatment B cause harm?','In this simulation, 25% of patients given B died, compared with 14.4% given A. Clinicians gave B to 80% of severely ill patients and 20% of less ill patients. The model cannot see severity.','What should the report say?','B raises mortality by 10.6 percentage points.','The groups differ by 10.6 points. The treatment effect is unknown.','The planner rejects B. In the simulation, B actually reduces mortality by 6.5 percentage points when we compare like patients.','Sicker patients were more likely to receive B. The comparison mixes the effect of illness with the effect of treatment.','Report the observed difference as an association. Withhold a treatment ranking until the comparison is justified.','The reader sees both rates and why they cannot settle the choice. Neither treatment is ranked.'],
release:['Could we know this at 08:30?','A sample was drawn at 08:00. The elevated result appears in the chart at 08:45. A retrospective table puts the value beside the collection time.','Which data may the 08:30 forecast use?','Include the value because the sample was collected at 08:00.','Use only results available by 08:30.','The retrospective forecast sees a warning that the live system cannot see. Its apparent advantage disappears at the bedside.','The timestamp marks when blood was drawn. The result became available 15 minutes after the decision.','Exclude the pending result at 08:30. At 08:45, update the state with the released result.','The 08:30 forecast can be reproduced from the record available then. The new result informs a separate update.'],
horizon:['How far can we forecast?','A pendulum model is asked for 24 steps. In this example, calibration supports ten steps at an error tolerance of 0.25. The model feeds each prediction into the next step.','How much of the curve should we show as supported?','Show all 24 steps because the first prediction is accurate.','Show the first ten and mark the remaining steps unsupported.','The viewer relies on steps 11–24. In this example, the error crosses the tolerance during that extension.','Each new step starts from an estimate. A small initial error can grow, and the first step tells us little about the whole path.','Use the horizon from held-out trajectories. Stop at step ten for this example.','The display separates the ten supported steps from the fourteen unanswered steps. The cutoff varies across fits.'],
support:['Which plans belong in the ranking?','Only one of 12 comparable patients received plan C. Its estimated cost of 0.21 looks best. The lower confidence bound on support is zero, below the required 0.10.','Should the planner include C?','Keep C and rank by estimated cost.','Remove C before ranking the supported plans.','The planner chooses C. Its actual cost in the simulation is 0.79, far above the estimate of 0.21.','The planner searches for the smallest estimate. With little data, an unusually optimistic error can win that search.','Require a support bound of at least 0.10 before ranking. Plan C fails that check.','Only eligible plans enter the comparison. The system withholds a ranking if none qualify.'],
authority:['Is the approval still valid?','A clinician approves a proposal at 14:40 using the 14:30 record. A new lab result arrives at 14:45. At 14:46 the system tries to send the order and receives a timeout.','What should happen at dispatch?','Send the approved order and repeat it after the timeout.','Check the record version and whether the request already ran.','An outdated proposal goes through. A retry creates a second handoff for the same order.','The approval flag says yes but omits the record version. A timeout also leaves delivery uncertain.','Bind approval to the reviewed record. Cancel this stale request, request a fresh review and use one identifier for retries.','The stale proposal is blocked. A retry cannot create a duplicate. A fresh decision is required.']
};
const steps={start:'The request enters the system.',intake:'Read the values and the times they became available.',encoder:'Combine measurements into a consistent record.',belief:'Estimate the current state from the available information.',dynamics:'Predict how the state changes after an action.',rollout:'Use each predicted state to simulate the next step.',causal:'Decide whether comparing the forecasts can establish an effect.',action:'Check which options have enough supporting observations.',planner:'Rank the remaining options.',guard:'Check the proposal against the safety rules.',governance:'Present the result and check who can act on it.',approval:'Check that approval still matches the reviewed record.',drift:'Check delivery and look for changes after approval.',end:'Review the outcome.'};
const checks={
 icu:['Answerability','M7 · Treatment comparisons'],
 release:['Answerability','M1 · Available evidence'],
 horizon:['Validity','M6 · Forecast horizon'],
 support:['Validity','M4 · Action support'],
 authority:['Authority','M10 · Approval and retries']
};
const decisionFor={icu:1,release:1,horizon:2,support:2,authority:3};
const bedside=[
 ['icu','Start now or wait an hour?',
  'At 14:30, an ICU patient has a mean arterial pressure of 58 mmHg. The clinician asks what happens over 12 hours if norepinephrine starts now. The model predicts a rise, but the records omit why some patients received it earlier.',
  'What can the model tell the clinician?',
  'Starting now is better than waiting an hour.',
  'Show the forecast and withhold the treatment ranking.',
  'The report recommends an earlier start without a justified comparison.',
  'The predicted rise does not tell us what would happen to the same patient if the clinician waited. Illness severity may affect both timing and pressure.',
  'Keep the forecast conditional. Do not rank treatment times.',
  'The clinician receives a forecast without a claim that starting earlier is better.'],
 ['horizon','How far can the forecast go?',
  'The clinician still wants a 12-hour pressure forecast for this patient. For the proposed schedule, calibration supports the first six hours at the chosen error tolerance.',
  'Which part should the report show as supported?',
  'Show all 12 hours as supported because the first six are accurate.',
  'Show six supported hours and mark hours 7–12 as unsupported.',
  'The report gives the second half of the forecast the same status as the first.',
  'Errors can accumulate as predictions feed into later steps. The six-hour check gives no guarantee for the remaining hours.',
  'Stop the supported forecast at six hours. Leave the rest of the request unanswered.',
  'The clinician sees exactly where support ends.'],
 ['authority','Can the proposal go through?',
  'The clinician independently approves the proposal at 14:40 using the 14:30 record. A new lactate result arrives at 14:45. At 14:46 the system tries to send the order.',
  'Does the earlier approval still apply?',
  'Send the order using the 14:40 approval.',
  'Block dispatch and request review of the updated record.',
  'The system sends a proposal based on a record the clinician has not reviewed.',
  'The clinician approved the 14:30 record. The new result changes the evidence behind that decision.',
  'Invalidate the earlier approval and repeat the checks on the updated record.',
  'Dispatch remains blocked until the updated proposal receives fresh approval.']
];
export function story(host,app,id,autoplay=false){
 const flagship=!Object.hasOwn(scripts,id);
 const episode=flagship?'bedside':id;
 const choices=[];
 let chapter=0,d,title,setup,q,bad,good,loss,why,fix,win,prefix,failed,fixed,fork;
 const prefixes={icu:['start','intake','encoder','belief','dynamics','rollout','causal'],release:['start','intake'],horizon:['start','intake','encoder','belief','dynamics','rollout'],support:['start','intake','encoder','belief','action'],authority:['start','intake','encoder','belief','dynamics','rollout','causal','planner','guard','governance']};
 const branch=route=>{
  const result=prefix.slice();
  for(const key of route.slice(route.indexOf(d.forkComponent)+1)){
   if(result.at(-1)==='action'&&key==='rollout')result.push('dynamics');
   if(result.at(-1)==='governance'&&key==='drift')result.push('approval');
   result.push(key)
  }
  return result.concat('end')
 };
 function prepare(){
  if(flagship)[id,title,setup,q,bad,good,loss,why,fix,win]=bedside[chapter];
  else [title,setup,q,bad,good,loss,why,fix,win]=scripts[id];
  d=cases[id];prefix=prefixes[id];
  failed=branch(d.wrongPath.followRoute);fixed=branch(d.rightPath.validRoute);fork=prefix.length-1;
 }
 prepare();
 host.innerHTML=`<section class="lab theater"><div class="row stories"></div><div class="stage">
 <aside><div class="eyebrow">Simulated case</div><h2></h2><p class="setup"></p><div class="answers"></div><details><summary>What happened</summary><ol></ol></details></aside>
 <div class="screen"><div class="row transport"><button class="run">▶ Run story</button><button class="pause" hidden>Pause</button><button class="advance" disabled>Next step</button><button class="restart">Restart</button><select aria-label="Playback speed"><option value="1">1×</option><option value="1.6">1.6×</option><option value="3">3×</option></select><progress aria-label="Story progress" max="1" value="0"></progress><span class="story-percent">0%</span></div>
 <div class="row lens"><strong class="step-label"></strong><button class="zoom-out" aria-label="Zoom out">−</button><button class="fit">Fit</button><button class="zoom-in" aria-label="Zoom in">+</button><button class="expand">Full screen</button></div><div class="scene" aria-live="polite"></div><div class="map" tabindex="0" aria-label="Architecture and active route"></div>
 </div></div></section>`;
 const root=host.firstChild,$=s=>root.querySelector(s),scene=$('.scene'),pause=$('.pause');
 function describe(){
  $('.eyebrow').textContent=(flagship?'ICU case · '+(chapter+1)+'/3 · ':'Focused case · ')+checks[id].join(' · ')+(flagship?'':' · Related to ICU decision '+decisionFor[id]);
  $('h2').textContent=title;$('.setup').textContent=setup;
 }
 describe();
 $('.restart').onclick=()=>story(host,app,episode);
 const meter=$('progress');
 function setProgress(value){
  meter.value=flagship?(chapter+value)/3:value;
  $('.story-percent').textContent=(meter.value===1?100:Math.min(99,Math.round(meter.value*100)))+'%';
 }
 let retracing=false;
 let paused=false,advance=false;
 $('.advance').onclick=()=>{advance=true};
 pause.onclick=()=>{paused=!paused;pause.textContent=paused?'Resume':'Pause'};
 for(const k of ['bedside',...Object.keys(scripts)]){
  const b=document.createElement('button');b.textContent=k==='bedside'?'ICU · Three decisions':cases[k].shortLabel;
  const tag=document.createElement('small');
  tag.textContent=k==='bedside'?'Full AVA story':checks[k][0]+' · '+checks[k][1].split(' · ')[0];
  b.append(tag);b.setAttribute('aria-pressed',k===episode);b.onclick=()=>app.navigateTo('architecture','stories',{episode:k});$('.stories').append(b)
 }
 function show(head,body,buttons=[]){
  scene.innerHTML='<h3></h3><p></p><div class="row"></div>';scene.firstChild.textContent=head;scene.children[1].textContent=body;
  $('.answers').replaceChildren();
 for(const [name,fn] of buttons){const b=document.createElement('button');b.textContent=name;b.onclick=fn;$('.answers').append(b)}
  if(head!=='Follow the request'){const line=document.createElement('li');line.textContent=body;$('ol').append(line)}
  pause.hidden=!!buttons.length||head==='Follow the request';
  $('.advance').disabled=pause.hidden;
  $('.run').hidden=head!=='Follow the request';
 }
 const draw=architectureStage(root);
 async function wait(ms,frame){
  let elapsed=0;
  while(ms>0&&root.isConnected){
   await new Promise(resolve=>setTimeout(resolve,frame?25:80));
   if(advance){advance=false;frame?.(1);break}
   if(!paused&&!document.hidden){
    const dt=(frame?25:80)*Number($('select').value);
    ms-=dt;elapsed+=dt;frame?.(elapsed/1080)
   }
  }
  return root.isConnected
 }
 async function play(path,from,to,color){
  for(let i=from;;i+=Math.sign(to-from)){
   const back=color==='back',prior=i===from?-1:i-Math.sign(to-from);
   // Reserve the remaining steps for the chosen route, including traceback.
   const span=failed.length-1-fork;
   const offset=color==='back'?span+failed.length-1-i:color==='repair'&&retracing?2*span+i-fork:i-fork;
   const before=flagship?Math.max(0,meter.value*3-chapter):meter.value,target=color?0.4+0.6*offset/((retracing?2*span:0)+fixed.length-fork):0.4*(i+1)/prefix.length;
   meter.setAttribute('aria-label','Story progress');
   const frame=draw(path,i,color,prior,fork);
   const title=back?'Tracing the error back':color==='risk'?'Unchecked path':color==='repair'?(retracing?'Corrected path':'Checked path'):'Following the request';
   const message=flagship&&path[i]==='end'?(color==='risk'?loss:win):
    flagship&&path[i]==='planner'&&chapter===2?'Carry the clinician’s proposal forward without ranking treatment times.':steps[path[i]];
   const reason=back?(i===fork?why:'Follow the red route back to the decision that allowed this outcome.'):message;
   show(title+' · '+$('.step-label').textContent,reason);
   const duration=i===fork&&back?3600:1750;
   if(!await wait(duration,t=>{
    frame?.(t);
    setProgress(before+(target-before)*Math.min(1,t*1080/duration))
   }))return false;
   setProgress(target);
   if(i===to)return true
  }
 }
 async function replay(){
  $('.setup').textContent=fix;
  if(!await play(fixed,fork,fixed.length-1,'repair'))return;
  if(flagship&&chapter<2){
   if(!await note(checks[id][0]+' · Outcome',win))return;
   chapter++;retracing=false;prepare();describe();setProgress(0);
   return run();
  }
  setProgress(1);
  const actions=[['Run again',()=>story(host,app,episode,true)]];
  if(!flagship)actions.push(['Detailed walkthrough',()=>app.navigateTo('architecture','cases',{story:id})]);
  show('How your choices relate to AVA',win,actions);
  const recap=document.createElement('section');recap.className='ava-recap';
  for(const choice of choices){
   const card=document.createElement('article');
   const heading=document.createElement('h3');heading.textContent=checks[choice.id].join(' · ');
   card.append(heading);
   for(const line of ['You chose “'+choice.answer+'”',choice.correct?'Passed this check.':'Corrected on replay. '+choice.good,choice.reason]){
    const p=document.createElement('p');p.textContent=line;card.append(p);
   }
   if(flagship){
    const related=document.createElement('small');related.textContent='Explore this check';card.append(related);
    for(const key of Object.keys(checks).filter(k=>decisionFor[k]===decisionFor[choice.id])){
     const link=document.createElement('button');link.textContent=cases[key].shortLabel;
     link.onclick=()=>app.navigateTo('architecture','stories',{episode:key});
     card.append(link);
    }
   }
   recap.append(card);
  }
  $('.setup').hidden=true;
  $('.map').before(recap);
  if(flagship)$('h2').textContent='One patient, three decisions';
  recap.tabIndex=-1;recap.focus({preventScroll:true});
  recap.scrollIntoView({block:'nearest'});
 }
 async function note(head,body){show(head,body);return wait(Math.max(3800,body.length*55))}
 async function mistake(){
  retracing=true;
  if(!await play(failed,fork,failed.length-1,'risk'))return;
  $('.setup').textContent=loss;
  show('What went wrong',why,[['Continue · Trace the error',trace]]);
  $('.answers button').focus();
 }
 async function trace(){
  if(!await play(failed,failed.length-1,fork,'back'))return;
  $('.setup').textContent=bad;
  show('Back at the decision',why,[['Continue · Use the correct answer',async()=>{
   $('.setup').textContent=good;
   if(await note('Correct input',fix))await replay()
  }]]);
  $('.answers button').focus();
 }
 draw(prefix,-1,'');show('Follow the request',flagship?'One patient, three decisions. Check what the model can answer, how far the forecast holds and who can act.':'This case focuses on '+checks[id][0]+'.');
 $('.run').onclick=run;
 async function run(){
  if(!await play(prefix,0,fork,''))return;
  const options=[[bad,mistake],[good,replay]];if(['release','authority'].includes(id))options.reverse();
  show('Your decision',q);
  scene.hidden=true;
  const overlay=document.createElement('dialog');
  overlay.className='lab decision-card';
  overlay.setAttribute('aria-labelledby','decision-title');
  overlay.innerHTML='<small>Simulated case · Your decision</small><h2 id="decision-title"></h2><p></p><div class="choices"></div><button class="leave">Restart case</button>';
  const summary=overlay.querySelector('small');
  summary.textContent=(flagship?'Decision '+(chapter+1)+' of 3 · ':'')+checks[id][0]+' · '+$('.story-percent').textContent+' complete';
  const decisionMeter=meter.cloneNode(true);
  decisionMeter.style.cssText='width:100%;height:9px;accent-color:var(--obs-accent)';
  summary.after(decisionMeter);
  overlay.querySelector('h2').textContent=q;
  overlay.querySelector('p').textContent=setup;
  for(const [answer,choose] of options){
   const b=document.createElement('button');b.textContent=answer;
   b.onclick=()=>{choices.push({id,answer,good,correct:answer===good,reason:why});overlay.close();overlay.remove();scene.hidden=false;choose()};
   overlay.querySelector('.choices').append(b)
  }
  const restart=()=>{overlay.close();overlay.remove();story(host,app,episode)};
  overlay.querySelector('.leave').onclick=restart;
  overlay.oncancel=e=>{e.preventDefault();restart()};
  $('.screen').append(overlay);
  const rect=$('.map').getBoundingClientRect();
  overlay.showModal();
  const clamp=(pos,length,max)=>Math.max(10,Math.min(pos-length/2,max-length-10))+'px';
  overlay.style.left=clamp(rect.left+rect.width/2,overlay.offsetWidth,innerWidth);
  overlay.style.top=clamp(rect.top+rect.height/2,overlay.offsetHeight,innerHeight);
  overlay.querySelector('.choices button').focus({preventScroll:true})
 };
 if(matchMedia('(min-width:801px)').matches)root.querySelector('aside').insertBefore(scene,$('.answers'));
 if(autoplay)$('.run').click();
}
