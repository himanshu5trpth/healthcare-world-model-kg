import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {loadSource,describe,sources,compareFeatures} from '../site/js/chart-sources.js';
import {modes,multi,transform} from '../site/js/chart-types.js';
const read=path=>JSON.parse(fs.readFileSync(new URL('../site/'+path,import.meta.url)));
const papers=read('data/results/builder.json').Papers;
const features=read('data/documents/Healthcare_World_Model_Ontology.json').features.map(f=>f.id);
test('All chart sources load with distinct paper denominators',async()=>{
 const native=globalThis.fetch;
 try{
  globalThis.fetch=async path=>new Response(fs.readFileSync(new URL('../site/'+path,import.meta.url)));
  for(const name of sources){
   const rows=await loadSource(name,papers);
   assert.ok(rows.length,name);
   assert.ok(describe(rows).numeric.length,name);
   if(name!=='Paper matrix')continue;
   assert.equal(features.length,128);
   const keys=new Set(describe(rows).fields);
   assert.ok(features.every(k=>keys.has(k)));
   for(const subset of [rows,rows.filter(r=>r.in_analyzed_95),rows.filter(r=>!r.in_analyzed_95)]){
    const traces=compareFeatures(subset,features);
    for(const i of features.keys())assert.equal(traces.reduce((n,t)=>n+t.y[i],0),subset.length);
   }
  }
 }finally{globalThis.fetch=native}
});
test('Chart transformations preserve records, axes and counts',()=>{
 assert.equal(new Set(modes).size,42);
 const rows=papers.filter(r=>r.in_analyzed_95);
 const keys=['n_modules','n_checks','n_equation_groups'];
 for(const kind of ['Parallel bands','Parallel lines','All pairs','Flow'])assert.ok(multi(kind,rows,keys)[0].type);
 const flags=['module_M1','module_M2','module_M3','module_M4'];
 assert.equal(multi('Overlaps',rows,flags)[0].y.reduce((n,v)=>n+v,0),95);
 assert.equal(multi('Radar',rows,flags)[0].r.length,5);
 const sample=[{x:[1,2],y:[3,4],z:[[2,3],[5,7]],name:'Test'}];
 for(const kind of ['Unit squares','Ridges','Study dots','Lollipop','Radial bars','Dot plot','Slope','Icicle','Cumulative line','Triangle','Bubble table','3D bars']){
  const traces=transform(kind,sample,rows,...keys);
  assert.ok(traces.every(t=>!!t.type),kind);
  if(kind==='3D bars')assert.equal(traces[0].i.length,48);
  if(kind==='Bubble table')assert.equal(traces[0].marker.size.reduce((a,b)=>a+b),17);
  if(kind==='Unit squares')assert.equal(traces.reduce((a,b)=>a+b.x.length,0),95);
 }
});
