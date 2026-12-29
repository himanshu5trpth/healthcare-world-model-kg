import {readTable} from './explorer.js';
const tables={'Paper matrix':'matrix','Assertions':'assertions','Entities':'entities','Evidence passages':'evidence_fragments','Relations':'relation_assertions','Metric results':'metric_results','Capability grades':'capability_assessments','Readiness grades':'readiness_assessments','Gate assessments':'gate_assessments','Limitations':'limitations'};
const ontology=['classes','relations','features','modules','interface_contracts','world_types','design_axes','failure_modes','requirements','evidence_gates','extraction_crosswalk','competency_questions','paper_registry','worked_examples','blueprint_profiles','architecture_archetypes','specialty_profiles','principle_crosswalk','semantic_constraints','classification_edge_cases','controlled_vocabularies','action_ontology','observation_clock_regimes','annotation_record_schema','membership_and_capability','readiness_model','blueprint_topology','blueprint_derivation','epistemic_policy','ontology_metadata','source_manifest','source_resolution_log','coverage_summary','annotation_model_notes','world_type_import_rules'];
const lookup=new Map(ontology.map(k=>['Ontology · '+k.replaceAll('_',' '),k]));
export const sources=[...Object.keys(tables),...lookup.keys()];
let dictionary;
function flatten(record,prefix='',result={}){
 for(const [k,v] of Object.entries(record)){
  const path=prefix+k;
  if(Array.isArray(v)){
   result[path]=(path.includes('.')&&v.every(x=>typeof x==='string')?[...v].sort():v).map(item=>typeof item==='object'?JSON.stringify(item):item).join(' | ')||null;
   result[path+' · count']=v.length
  }else if(v&&typeof v==='object')flatten(v,path+'.',result);
  else result[path]=v
 }
 return result
}
export async function loadSource(name,papers){
 const key=lookup.get(name);
 let table;
 if(key){
  dictionary??=await (await fetch('./data/documents/Healthcare_World_Model_Ontology.json')).json();
  table=dictionary[key];
  if(!Array.isArray(table))table=Object.entries(table).map(([field,value])=>({field,value}))
 }else{
  table=await readTable(tables[name])
 }
 const paperMap=new Map(papers.map(p=>[p.paper_record_id,p]));
 return table.map(r=>{
  const row=flatten(typeof r==='object'&&r?r:{value:r});
  const paper=paperMap.get(row.paper_record_id);
  const merged=paper?{year_int:paper.year_int,capability_level:paper.capability_level,in_analyzed_95:paper.in_analyzed_95,...row}:row;
  return {...(name==='Paper matrix'?paper:{}),...merged,'Row count':1}
 })
}
export function describe(rows){
 const fields=new Map();
 for(const row of rows)for(const [key,v] of Object.entries(row)){
  if(v==null||v==='')continue;
  let f=fields.get(key);if(!f){f={numbers:true,distinct:new Set()};fields.set(key,f)}
  if(typeof v!=='number')f.numbers=false;
  if(f.distinct.size<41)f.distinct.add(v)
 }
 const keys=[...fields.keys()];
 return {fields:keys,numeric:keys.filter(k=>fields.get(k).numbers),small:keys.filter(k=>fields.get(k).distinct.size<=40)}
}

// Compare at paper level. A paper with several subject-specific states occupies
// one combined category, so it is never counted twice for the same feature.
export function compareFeatures(rows,keys){
 const counts=new Map();
 for(const [i,key] of keys.entries())for(const r of rows){
  const state=r[key]||'No assertion';
  if(!counts.has(state))counts.set(state,Array(keys.length).fill(0));
  counts.get(state)[i]++;
 }
 return [...counts].map(([name,y])=>({type:'bar',name:name.replaceAll('_',' '),x:keys,y}))
}
