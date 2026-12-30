import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {archive,selectFiles} from '../site/js/experiments.js'
const data=JSON.parse(readFileSync(new URL('../site/data/downloads/ava-experiments.json',import.meta.url)))
test('experiment picker includes prerequisites and excludes unrelated studies',()=>{
 for(const id of Object.keys(data.catalog)){
  const f=selectFiles(data,[id])
  for(const mod of data.catalog[id].run)assert.ok(f['src/ava_exp/'+mod+'.py'])
 }
 const pair=selectFiles(data,['7','13'])
 assert.ok(pair['src/ava_exp/study100.py'] && pair['src/ava_exp/gate_release.py'])
 assert.ok(!pair['src/ava_exp/gate_trace.py'])
 assert.throws(()=>selectFiles(data,[]))
})
test('full ZIP contains only distributable source and documentation',async()=>{
 const all=selectFiles(data,Object.keys(data.catalog))
 for(const path of Object.keys(all))assert.match(path,/^(?:(?:src\/ava_exp|tests|scripts)\/\w+\.py|run_all\.py|requirements\.txt|config\.json|README\.md|\.gitignore)$/)
 assert.doesNotMatch(JSON.stringify(all),/\b[A-Z]:\\\\|\/Users\/|\/home\/|BEGIN PRIVATE KEY/i)
 const buf=Buffer.from(await archive(all).arrayBuffer())
 assert.equal(buf.readUInt32LE(),0x04034b50)
 assert.equal(buf.readUInt16LE(buf.length-12),Object.keys(all).length)
 assert.throws(()=>archive({'../bad':''}))
})
