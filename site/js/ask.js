export function reviewFlag(selected=()=>[]){
 const flag=document.createElement('button');
 flag.type='button';flag.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" style="vertical-align:-3px;margin-right:6px" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M5 22V4Q9 1 13 4T21 4V15Q17 18 13 15T5 15"/></svg>Ask another model';flag.className='ask-flag';
 flag.onclick=()=>{
  const dialog=document.createElement('dialog');dialog.className='lab lab-dialog review-prompt';
  dialog.setAttribute('aria-label','Ask another model');
  dialog.innerHTML='<div class="row"><h2>Ask another model</h2><button type="button">Close</button></div><p>Review or edit the prompt, then copy it into your model of choice. Nothing is sent from this site.</p><textarea aria-label="Review prompt" rows="13"></textarea><div class="row"><button type="button" class="compare">Copy prompt</button><span role="status"></span></div>';
  const area=dialog.querySelector('textarea'),status=dialog.querySelector('[role=status]');
  const ids=Array.from(selected());
  const topic=document.querySelector('.theater h2, .results h2, main h1, .ava-sec-title')?.textContent;
  const base=new URL('./',location.href);
  area.style.cssText='display:block;width:100%;max-width:none;box-sizing:border-box;min-height:220px;font:inherit;line-height:1.55;color:inherit;background:var(--obs-surface-1);padding:16px;border:1px solid var(--obs-border);border-radius:10px';area.value=[
   'Act as an independent reviewer of AVA, a research project on healthcare world models. Question the claims in the linked view and answer the questions using verifiable evidence.',
   'View: '+location.href,
   topic?'Focus: '+topic:'',
   ids.length?'Prioritize these paper IDs: '+ids.join(', '):'',
   'Graph tables: '+new URL('data/downloads/graph-csv.zip',base),
   'Paper catalog: '+new URL('data/analysis/papers_catalog.json',base),
   'Ontology: '+new URL('data/documents/Healthcare_World_Model_Ontology.json',base),
   '1. Explain the main claim in plain language. Which observation or assumption would change the conclusion?',
   '2. Ask and answer five difficult questions about the evidence, methods and limitations. Trace each answer to a paper ID, source passage, graph record, figure or equation. Check the denominator. The graph includes 211 papers and 95 have capability grades.',
   '3. Distinguish unreported features from absent ones, associations from causal effects, and simulated results from patient outcomes. Check what the system can answer, where its predictions hold and who may authorize action.',
   '4. Give the strongest counterexample and one concrete test that could resolve it. Separate verified facts, inferences and open questions.',
   'If you cannot open the sources, name the files or passages you need. Do not invent citations or claim to have inspected unavailable material.'
  ].filter(Boolean).join('\n\n');
  dialog.querySelector('button').onclick=()=>dialog.close();
  dialog.querySelector('.compare').onclick=async()=>{
   try{await navigator.clipboard.writeText(area.value);status.textContent='Prompt copied'}
   catch{area.focus();area.select();status.textContent='Selected. Press Ctrl+C or ⌘C to copy.'}
  };
  dialog.onclose=()=>dialog.remove();document.body.append(dialog);dialog.showModal();area.scrollTop=0
 };
 return flag
}
