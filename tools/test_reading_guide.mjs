import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import katex from '../site/vendor/katex/katex.min.js';
import {equations,figures} from '../site/js/reading-guide.js';

const json=file=>JSON.parse(readFileSync(new URL('../site/'+file,import.meta.url)));
const catalog=json('assets/paper-v16/index.json');
test('Public equation guides match the released formulas and render their symbols',()=>{
 const items=Object.values(catalog.equation);
 assert.deepEqual(Object.keys(equations).sort(),items.map(item=>item.key).sort());
 for(const {key,tex} of items){
  katex.renderToString(tex,{throwOnError:true});
  const [example,risk,...terms]=equations[key];
  assert.ok(example && risk && terms.length>=3,key);
  for(const [label,meaning] of terms){
   assert.ok(meaning,key);
   katex.renderToString(label,{throwOnError:true});
  }
 }
});
test('Each public figure without a chart has an example, caveat and visual key',()=>{
 const charts=json('data/results/charts.json');
 assert.deepEqual(Object.keys(figures),Object.keys(catalog.figure).filter(id=>!Object.hasOwn(charts,id)));
 for(const [example,risk,...parts] of Object.values(figures)){
  assert.ok(example && risk && parts.length>=2);
  assert.ok(parts.every(([label,text])=>label && text));
 }
});
