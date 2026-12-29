"""Regenerate downloadable graph formats from the published site snapshot."""
from pathlib import Path
import json,zipfile,sqlite3,tempfile,csv,io
from xml.sax.saxutils import quoteattr
base=Path(__file__).resolve().parents[1]/'site/data'
dest=base/'downloads'
def pack(name):
 return zipfile.ZipFile(dest/(name+'.zip'),'w',zipfile.ZIP_DEFLATED)
def lines(name):
 with (base/'graph'/(name+'.jsonl')).open(encoding='utf8') as stream:
  for row in stream: yield json.loads(row)
def table(z,name,rows,sep=','):
 keys=list(dict.fromkeys(k for r in rows for k in r))
 with z.open(name,'w') as out,io.TextIOWrapper(out,encoding='utf-8-sig',newline='') as f:
  w=csv.writer(f,delimiter=sep);w.writerow(keys)
  for r in rows:
   w.writerow([json.dumps(v,ensure_ascii=False) if isinstance(v,(dict,list)) else v for v in (r.get(k) for k in keys)])
nodes=list(lines('nodes'))+list(lines('catalog_nodes'));edges=list(lines('edges'))
ids={r['id'] for r in nodes}
assert len(ids)==len(nodes) and all(r[k] in ids for r in edges for k in ('subject_id','object_id'))
with pack('graphml') as z,z.open('ava.graphml','w') as f:
 def put(s):f.write((s+'\n').encode())
 put('<graphml xmlns="http://graphml.graphdrawing.org/xmlns"><key id="type" for="all" attr.name="type" attr.type="string"/><graph edgedefault="directed">')
 from xml.sax.saxutils import escape
 for n in nodes:put(f'<node id={quoteattr(n["id"])}><data key="type">{escape(n["class_id"])}</data></node>')
 for e in edges:put(f'<edge id={quoteattr(e["id"])} source={quoteattr(e["subject_id"])} target={quoteattr(e["object_id"])}><data key="type">{escape(e["predicate_id"])}</data></edge>')
 put('</graph></graphml>')
for ext,sep in [('csv',','),('tsv','\t')]:
 with pack('graph-'+ext) as z:
  table(z,'nodes.'+ext,nodes,sep);table(z,'edges.'+ext,edges,sep)
with pack('graph-jsonl') as z:
 for n in ['nodes','catalog_nodes','edges']:z.write(base/'graph'/(n+'.jsonl'),n+'.jsonl')
with pack('ontology-tables') as z:
 for key,rows in json.loads((base/'documents/Healthcare_World_Model_Ontology.json').read_text('utf8')).items():
  if isinstance(rows,list) and rows and all(isinstance(r,dict) for r in rows): table(z,key+'.csv',rows)
 print(z.namelist())
files=sorted((base/'annotations').glob('*.json'))
with pack('annotations') as z:
 for f in files:z.write(f,f.name)
with pack('extractions') as z:
 for k in ['assertions','evidence_fragments','metric_results','relation_assertions','entities','legacy_cells']:
  rows=[]
  for f in files:
   items=json.loads(f.read_text('utf8')).get(k,[])
   if isinstance(items,list):rows.extend(dict(r,record=f.stem) for r in items if isinstance(r,dict))
  if rows:table(z,k+'.csv',rows)
  print(k,len(rows))
with tempfile.TemporaryDirectory(dir=dest) as t:
 db=Path(t)/'ava.sqlite';con=sqlite3.connect(db)
 con.executescript('PRAGMA page_size=8192; CREATE TABLE nodes(id TEXT PRIMARY KEY,class_id TEXT,record TEXT);CREATE TABLE edges(id TEXT PRIMARY KEY,source TEXT,target TEXT,predicate TEXT,record TEXT);CREATE TABLE papers(id TEXT PRIMARY KEY,title TEXT,record TEXT);')
 con.executemany('INSERT INTO nodes VALUES(?,?,?)',((r['id'],r['class_id'],json.dumps(r)) for r in sorted(nodes,key=lambda r:(r["class_id"],r["id"]))))
 con.executemany('INSERT INTO edges VALUES(?,?,?,?,?)',((r['id'],r['subject_id'],r['object_id'],r['predicate_id'],json.dumps(r)) for r in sorted(edges,key=lambda r:(r["subject_id"],r["predicate_id"],r["object_id"]))))
 con.executemany('INSERT INTO papers VALUES(?,?,?)',((r['paper_record_id'],r['title'],json.dumps(r)) for r in json.loads((base/'analysis/papers_catalog.json').read_text('utf8'))['records']))
 con.executescript('CREATE INDEX src ON edges(source);CREATE INDEX dst ON edges(target);');con.commit();con.close()
 with pack('sqlite') as z:z.write(db,db.name,compresslevel=9)


# The Graph Table and resource hub share the same full-snapshot download.
import hashlib
archive=dest/'graph-csv.zip'
with zipfile.ZipFile(archive) as z:
 members=[dict(filename=m.filename,bytes=m.file_size,sha256=hashlib.sha256(z.read(m)).hexdigest()) for m in z.infolist()]
manifest=dict(dataset='AVA Knowledge Graph',version='2.0.0',snapshot_hash=json.loads((base/'snapshot-manifest.json').read_text('utf8'))['snapshot_hash'],
 archive_filename=archive.name,archive_relative_url='data/downloads/'+archive.name,
 compressed_bytes=archive.stat().st_size,uncompressed_bytes=sum(m['bytes'] for m in members),
 sha256=hashlib.sha256(archive.read_bytes()).hexdigest(),counts=dict(nodes=len(nodes),edges=len(edges)),members=members)
(base/'analysis/download_manifest.json').write_bytes(json.dumps(manifest,indent=2).encode())
