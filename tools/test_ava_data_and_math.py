"""TDD Verification Suite for AVA Explorer Data Pipeline, Denominators, Math & Public Allowlist."""
import csv
import hashlib
import json
import math
import unittest
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
SITE = HERE.parent / 'site'
ANALYSIS = SITE / 'data' / 'analysis'
DOWNLOADS = SITE / 'data' / 'downloads'


class AVADataAndMathTests(unittest.TestCase):
    def test_builder_module_and_math_helpers(self):
        import build_ava_site_data as builder

        # Wilson 95% score interval checks against manuscript values
        lo60, hi60 = builder.wilson_95(60, 95)
        self.assertAlmostEqual(lo60, 0.53123, places=4)
        self.assertAlmostEqual(hi60, 0.72170, places=4)

        lo0, hi0 = builder.wilson_95(0, 95)
        self.assertEqual(lo0, 0.0)
        self.assertAlmostEqual(hi0, 0.038866, places=4)

        lo4, hi4 = builder.wilson_95(4, 95)
        self.assertAlmostEqual(lo4, 0.016494, places=4)
        self.assertAlmostEqual(hi4, 0.103310, places=4)

        # Conservative action-support lower bound L_x(B) (Hoeffding + union bound)
        self.assertEqual(builder.support_lower_bound(k=10, n_x=0, m=4, delta=0.05), 0.0)
        lb = builder.support_lower_bound(k=40, n_x=100, m=4, delta=0.05)
        expected_lb = max(0.0, 0.40 - math.sqrt(math.log(4 / 0.05) / 200.0))
        self.assertAlmostEqual(lb, expected_lb, places=6)

        # Lipschitz rollout recursion certificate example (apx/proofs.tex Listing)
        # e0 = 0, eps = 0.02, Lambda = 1.1 -> step 6: 0.154, step 7: 0.190, step 8: 0.229
        self.assertAlmostEqual(builder.rollout_lipschitz_bound(0.0, 0.02, 1.1, 6), 0.154312, places=3)
        self.assertAlmostEqual(builder.rollout_lipschitz_bound(0.0, 0.02, 1.1, 7), 0.189743, places=3)
        self.assertAlmostEqual(builder.rollout_lipschitz_bound(0.0, 0.02, 1.1, 8), 0.228718, places=3)

        # Confounding by indication sign-reversal example (sec/method.tex Listing 1)
        conf = builder.confounding_reversal_example()
        self.assertAlmostEqual(conf['observed_treated'], 0.250, places=4)
        self.assertAlmostEqual(conf['observed_untreated'], 0.144, places=4)
        self.assertAlmostEqual(conf['adjusted_treated'], 0.175, places=4)
        self.assertAlmostEqual(conf['adjusted_untreated'], 0.240, places=4)

    def test_papers_catalog_denominators_and_null_preservation(self):
        self.assertTrue((ANALYSIS / 'papers_catalog.json').is_file())
        cat = json.loads((ANALYSIS / 'papers_catalog.json').read_text(encoding='utf-8'))

        self.assertEqual(cat['counts']['registered_records'], 211)
        self.assertEqual(cat['counts']['analyzed_records'], 95)
        self.assertEqual(cat['counts']['non_analyzed_records'], 116)
        self.assertEqual(cat['counts']['capability_levels'], {
            'L0': 4, 'L1': 32, 'L2': 23, 'L3': 10, 'L4': 26
        })

        records = cat['records']
        self.assertEqual(len(records), 211)
        ids = [r['paper_record_id'] for r in records]
        self.assertEqual(len(ids), len(set(ids)))
        # String IDs with leading zeros and prefixes preserved
        for expected_id in ('001', '006', '021', '091', 'A12', 'A20', 'B066', 'B080'):
            self.assertIn(expected_id, ids)

        analyzed = [r for r in records if r['in_analyzed_95']]
        unanalyzed = [r for r in records if not r['in_analyzed_95']]
        self.assertEqual(len(analyzed), 95)
        self.assertEqual(len(unanalyzed), 116)

        # Unanalyzed records must preserve null (never coerced to 0 or False)
        for r in unanalyzed:
            self.assertIsNone(r['capability_level'])
            self.assertIsNone(r['n_modules'])
            self.assertIsNone(r['n_checks'])
            for m_val in r['modules'].values():
                self.assertIsNone(m_val)
            for rule in ('strict', 'main', 'lenient'):
                for f_val in r['audit'][rule].values():
                    self.assertIsNone(f_val)

        # Analyzed records must verify 60/95 action-conditioned under main rule
        ac_strict = sum(1 for r in analyzed if r['audit']['strict']['dynamics.action_conditioned'])
        ac_main = sum(1 for r in analyzed if r['audit']['main']['dynamics.action_conditioned'])
        ac_lenient = sum(1 for r in analyzed if r['audit']['lenient']['dynamics.action_conditioned'])
        self.assertEqual((ac_strict, ac_main, ac_lenient), (44, 60, 63))

        # Modules by rule must match Table tab:ca_modules in AVA-v10/apx/corpus_arch.tex
        expected_mod_main = {
            'M1': 40, 'M2': 68, 'M3': 95, 'M4': 61, 'M5': 95,
            'M6': 54, 'M7': 25, 'M8': 28, 'M9': 9, 'M10': 48,
        }
        for mod_id, exp_count in expected_mod_main.items():
            got = sum(1 for r in analyzed if r['modules'][mod_id] is True)
            self.assertEqual(got, exp_count, f'Mismatch on {mod_id}')

        # Full-text causal assumptions (4 of 95: A12, A13, B075, B080)
        ft_ids = sorted(r['paper_record_id'] for r in analyzed if r.get('fulltext_causal_assumption'))
        self.assertEqual(ft_ids, ['A12', 'A13', 'B075', 'B080'])

        # Inverse route: every analyzed paper has claim_ids populated
        for r in analyzed:
            self.assertTrue(len(r.get('claim_ids', [])) >= 1)

    def test_trajectory_200_and_summary_invariants(self):
        csv_path = ANALYSIS / 'trajectory_200.csv'
        sum_path = ANALYSIS / 'trajectory_summary.json'
        self.assertTrue(csv_path.is_file())
        self.assertTrue(sum_path.is_file())

        with csv_path.open(encoding='utf-8', newline='') as f:
            rows = list(csv.DictReader(f))

        # 600 unique (seed, method) rows; never concatenated with legacy 200-row CSV
        self.assertEqual(len(rows), 600)
        keys = [(int(r['seed']), r['method']) for r in rows]
        self.assertEqual(len(keys), len(set(keys)))

        methods = ['pointwise', 'simultaneous', 'direct']
        for i in range(0, 600, 3):
            triplet = rows[i:i + 3]
            self.assertEqual([t['method'] for t in triplet], methods)
            h_pw, h_sim, h_dir = (int(t['steps']) for t in triplet)
            # Direct strictly exceeds simultaneous in 200/200 fits
            self.assertGreater(h_dir, h_sim)
            for t in triplet:
                h = int(t['steps'])
                v = int(t['paths_with_violation'])
                sv = int(t['step_violations'])
                ans = int(t['answered_steps'])
                self.assertTrue(0 <= h <= 40)
                self.assertTrue(0 <= v <= 600)
                self.assertEqual(ans, 600 * h)
                self.assertTrue(v <= sv <= ans)

        summary = json.loads(sum_path.read_text(encoding='utf-8'))
        orig = summary['cohorts']['original']['methods']
        conf = summary['cohorts']['confirmation']['methods']

        self.assertEqual(
            [orig['pointwise']['median_steps'], orig['simultaneous']['median_steps'], orig['direct']['median_steps']],
            [10, 1, 10],
        )
        self.assertEqual(
            [orig['pointwise']['paths_with_violation'], orig['simultaneous']['paths_with_violation'], orig['direct']['paths_with_violation']],
            [5649, 849, 5382],
        )
        self.assertEqual(orig['simultaneous']['empty_fits'], 21)

        self.assertEqual(
            [conf['pointwise']['median_steps'], conf['simultaneous']['median_steps'], conf['direct']['median_steps']],
            [10, 1.5, 10],
        )
        self.assertEqual(
            [conf['pointwise']['paths_with_violation'], conf['simultaneous']['paths_with_violation'], conf['direct']['paths_with_violation']],
            [5776, 826, 5500],
        )
        self.assertEqual(conf['simultaneous']['empty_fits'], 20)
        self.assertEqual(summary['direct_greater_than_simultaneous_fits'], '200/200')

    def test_claims_formulas_appraisal_and_public_zip_allowlist(self):
        claims = json.loads((ANALYSIS / 'claims_evidence.json').read_text(encoding='utf-8'))
        c01 = claims['claims'][0]
        self.assertEqual(c01['claim_id'], 'C01_action_conditioned')
        self.assertEqual(c01['numerator'], 60)
        self.assertEqual(c01['denominator'], 95)
        self.assertEqual(len(c01['numerator_ids']), 60)
        self.assertEqual(len(c01['denominator_ids']), 95)
        self.assertEqual(len(c01['excluded_ids']), 116)

        appraisal = json.loads((ANALYSIS / 'internal_appraisal.json').read_text(encoding='utf-8'))
        self.assertEqual(appraisal['label'], 'internal design appraisal')
        self.assertEqual(appraisal['n_forms'], 3)
        self.assertAlmostEqual(appraisal['mean_requirement_index_pct'], 73.7, places=1)
        self.assertNotIn('individual_scores', appraisal)

        formulas = json.loads((ANALYSIS / 'ava_v10_formulas.json').read_text(encoding='utf-8'))
        eq_ids = {e['id'] for e in formulas['equations']}
        for req_eq in ('eq:world', 'eq:filtration', 'eq:typing', 'eq:gformula', 'eq:hstar',
                       'simultaneous_horizon', 'direct_first_exceedance', 'support_lower_bound',
                       'eq:planning', 'eq:guard', 'eq:drift'):
            self.assertIn(req_eq, eq_ids)
        direct_eq = next(e for e in formulas['equations'] if e['id'] == 'direct_first_exceedance')
        self.assertTrue(direct_eq.get('follow_up_pending_integration'))
        self.assertEqual(len(formulas['trace_properties']), 11)

        dl_manifest = json.loads((ANALYSIS / 'download_manifest.json').read_text(encoding='utf-8'))
        zip_path = DOWNLOADS / dl_manifest['archive_filename']
        self.assertTrue(zip_path.is_file())
        actual_sha = hashlib.sha256(zip_path.read_bytes()).hexdigest()
        self.assertEqual(actual_sha, dl_manifest['sha256'])
        self.assertEqual(zip_path.stat().st_size, dl_manifest['compressed_bytes'])

        with zipfile.ZipFile(zip_path) as zf:
            names = zf.namelist()
            for n in names:
                self.assertFalse(n.lower().endswith('.pdf'), f'Forbidden PDF in archive: {n}')
                self.assertNotIn('openai_api', n.lower())
                self.assertNotIn('project_memory', n.lower())
                raw_txt = zf.read(n).decode('utf-8', errors='ignore')
                self.assertNotIn('C:\\Users\\', raw_txt)
                self.assertNotIn('c:/users/', raw_txt.lower())


if __name__ == '__main__':
    unittest.main()
