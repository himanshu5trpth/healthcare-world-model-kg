"""Cross-check chart and data explorer releases against their source tables."""
import json, gzip
import unittest
from pathlib import Path

site=Path(__file__).resolve().parents[1]/'site'
def read(p):
    if str(p).endswith('.gz'):return json.loads(gzip.decompress((site/p).read_bytes()))
    return json.loads((site/p).read_text(encoding='utf8'))

class Charts(unittest.TestCase):
    def test_figure_coverage(self):
        charts=read('data/results/charts.json')
        self.assertEqual(sorted(map(int,charts)),[3,5,6,7,8,9,*range(11,23)])
        self.assertEqual(sum(map(len,charts.values())),50)
        for fig,panels in charts.items():
            self.assertTrue((site/f'assets/paper-v16/figure-{fig}-0.pdf').exists())
            for panel in panels:
                for trace in panel['traces']:
                    self.assertTrue(trace['x'])
                    if trace['type']=='heatmap':
                        self.assertEqual(len(trace['z']),len(trace['y']))
                        self.assertTrue(all(len(row)==len(trace['x']) for row in trace['z']))
                    else:
                        self.assertEqual(len(trace['x']),len(trace['y']))
        self.assertAlmostEqual(charts['8'][0]['traces'][1]['y'][0],60/95*100)
        self.assertEqual(sum(charts['11'][0]['traces'][1]['y']),100)

    def test_extractions(self):
        papers=read('data/results/builder.json')['Papers']
        self.assertEqual(len(papers),211)
        self.assertEqual(sum(p['in_analyzed_95'] for p in papers),95)
        source=[read(path) for path in sorted((site/'data/annotations').glob('*.json'))]
        matrix=read('data/explorer/matrix.json')
        self.assertEqual({r['paper_record_id'] for r in papers},{r['paper_record_id'] for r in matrix})
        self.assertEqual(len(set().union(*matrix)),328)
        for path in (site/'data/explorer').glob('*.json*'):
            if path.stem=='matrix':continue
            expected=[{'paper_record_id':r['paper_record_id'],**(v if isinstance(v,dict) else {'value':v})} for r in source for v in r.get(path.name.split('.')[0],[])]
            self.assertEqual(read(path),expected)

    def test_public_figure_list(self):
        figs=read('assets/paper-v16/index.json')['figure']
        self.assertEqual(sorted(map(int,figs)),[*range(1,23),24,25,26,27])

if __name__=='__main__':
    unittest.main()

