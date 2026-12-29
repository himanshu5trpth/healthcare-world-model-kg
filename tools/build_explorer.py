"""Split public annotation data into independently loadable tables."""
from pathlib import Path
from collections import defaultdict
import json, gzip

site=Path(__file__).resolve().parents[1]/'site/data'
out=site/'explorer'
out.mkdir(exist_ok=True)
schema=json.loads((site/'documents/Healthcare_World_Model_Extraction_Schema.json').read_text('utf8'))
labels={c['column_letter']:c['name'] for c in schema['columns']}
tables=defaultdict(list)
for source in sorted((site/'annotations').glob('*.json')):
    record=json.loads(source.read_text(encoding='utf8'))
    key=record['paper_record_id']
    row={'paper_record_id':key}
    for field,value in record.items():
        if field=='legacy_cells':
            row.update({k+' · '+labels.get(k,'Original cell'):v for k,v in value.items()})
        elif field in ('entities','assertions','relation_assertions','evidence_fragments','metric_results','capability_assessments','readiness_assessments','gate_assessments','limitations'):
            row[field]=len(value)
            for item in value:
                data=item if isinstance(item,dict) else {'value':item}
                tables[field].append({'paper_record_id':key,**data})
                if field=='assertions':
                    k=item['feature_id']
                    row.setdefault(k,[])
                    if item['assessment_state'] not in row[k]:
                        row[k].append(item['assessment_state'])
        else:
            row[field]=value
    tables['matrix'].append(row)
assert len(tables['matrix'])==211
for key,rows in tables.items():
    raw=json.dumps(rows,ensure_ascii=False,separators=(',',':')).encode('utf8')
    if key=='assertions':
        (out/'assertions.json.gz').write_bytes(gzip.compress(raw,mtime=0))
    else:
        (out/(key+'.json')).write_bytes(raw)
    print(key,len(rows),len(set().union(*rows)))
