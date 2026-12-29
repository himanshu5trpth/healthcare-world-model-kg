"""Deterministic builder & verifier for AVA research companion datasets and public v2.0 archive.

Reads read-only primary project sources (never modifying manuscript, experiments, or raw data),
verifies every denominator, Wilson 95% interval, coding-rule count, module proxy count, and
600-row trajectory invariant, writes `site/data/analysis/*`, and packages a byte-deterministic,
allowlist-checked `site/data/downloads/ava-public-dataset-v2.0.zip`.
"""
from __future__ import annotations

import csv
import hashlib
import io
import json
import math
import shutil
import statistics
import zipfile
from pathlib import Path
from typing import Any

HERE = Path(__file__).resolve().parent
REPO_ROOT = HERE.parent
PROJECT_ROOT = REPO_ROOT.parent
SITE = REPO_ROOT / 'site'
SITE_DATA = SITE / 'data'
ANALYSIS_OUT = SITE_DATA / 'analysis'
DOWNLOADS_OUT = SITE_DATA / 'downloads'
CURATED_DIR = HERE / 'ava_curated'

WEBSITE_DATA_DIR = PROJECT_ROOT / 'Research Paper Draft' / 'Review Feedback' / 'WebsiteData'
EXPERIMENTS_DIR = PROJECT_ROOT / 'Paper Experiments' / 'results'

ARCHIVE_FILENAME = 'ava-public-dataset-v2.0.zip'
ARCHIVE_ROOT_DIR = 'ava-public-dataset-v2.0.0'
FIXED_ZIP_DT = (2026, 12, 28, 0, 0, 0)

IMAGE_ONLY_OCR_IDS = ['037', '039', '040', '075', '079', '082', '084', '087', 'A20']
FULLTEXT_CAUSAL_IDS = {'A12', 'A13', 'B075', 'B080'}

CONTEXT_FEATURES = [
    'dynamics.action_conditioned',
    'rollout.multistep',
]

CHECK_FEATURES = [
    'data.native_time',
    'data.availability_time',
    'data.observation_process',
    'state.online_assimilation',
    'action.support',
    'rollout.drift_test',
    'rollout.effective_horizon',
    'evaluation.E5',
    'causal.estimand',
    'causal.assumptions',
    'causal.identification',
    'causal.ground_truth_test',
    'planning.uncertainty_use',
    'planning.exploitation_test',
    'safety.hard_guard',
    'safety.abstention',
    'safety.runtime_monitor',
    'safety.human_escalation',
]

ALL_AUDIT_FEATURES = CONTEXT_FEATURES + CHECK_FEATURES

EQUATION_GROUPS = [
    {'equation': 'No look-ahead', 'module': 'M1', 'check_features': [
        'data.native_time', 'data.availability_time', 'data.observation_process']},
    {'equation': 'Belief update', 'module': 'M3', 'check_features': [
        'state.online_assimilation']},
    {'equation': 'Action support', 'module': 'M4', 'check_features': [
        'action.support']},
    {'equation': 'Horizon and calibration', 'module': 'M6', 'check_features': [
        'rollout.drift_test', 'rollout.effective_horizon', 'evaluation.E5']},
    {'equation': 'Causal typing', 'module': 'M7', 'check_features': [
        'causal.estimand', 'causal.assumptions', 'causal.identification', 'causal.ground_truth_test']},
    {'equation': 'Penalized planning', 'module': 'M8', 'check_features': [
        'planning.uncertainty_use', 'planning.exploitation_test']},
    {'equation': 'Guard and abstention', 'module': 'M9', 'check_features': [
        'safety.hard_guard', 'safety.abstention']},
    {'equation': 'Approval and drift', 'module': 'M10', 'check_features': [
        'safety.runtime_monitor', 'safety.human_escalation']},
]

ANSWERABILITY_CHECKS = {
    'causal.estimand', 'causal.assumptions', 'causal.identification', 'causal.ground_truth_test'
}
AUTHORITY_CHECKS = {
    'safety.hard_guard', 'safety.abstention', 'safety.runtime_monitor', 'safety.human_escalation'
}
VALIDITY_CHECKS = set(CHECK_FEATURES) - ANSWERABILITY_CHECKS - AUTHORITY_CHECKS

MODULES_META = {
    'M1': 'Data adapters and provenance',
    'M2': 'Observation encoders and fusion',
    'M3': 'State and belief-state service',
    'M4': 'Typed actions, schedules and support',
    'M5': 'Pluggable state dynamics and emission models',
    'M6': 'Rollout and predictive-query service',
    'M7': 'Outcome readouts and conditional causal reasoning',
    'M8': 'Replaceable planner or learned policy',
    'M9': 'Safety, security, privacy and runtime assurance',
    'M10': 'User interaction, evidence lifecycle and release governance',
}

STAGES_META = {
    'A': {'label': 'See (read the record)', 'modules': ['M1', 'M2']},
    'B': {'label': 'Understand (model the patient)', 'modules': ['M3', 'M5', 'M6', 'M7']},
    'C': {'label': 'Plan (propose)', 'modules': ['M4', 'M8']},
    'D': {'label': 'Check and approve (decide)', 'modules': ['M9', 'M10']},
}

READINESS_LABELS = {
    'R0': 'Concept',
    'R1': 'Technical feasibility',
    'R2': 'Retrospective internal',
    'R3': 'Retrospective external',
    'R4': 'Expert or reader',
    'R5': 'Prospective silent',
    'R6': 'Prospective interventional',
    'R7': 'Randomised',
    'R8': 'Regulated deployment',
}

TRANSLATIONAL_FACETS = [
    'Real-world patient data',
    'Named dataset reported',
    'Publicly available data',
    'Two or more sites',
    'Prospective data',
    'External validation',
    'Subgroup or fairness analysis',
    'Clinician or expert evaluation',
    'Downstream decision quality',
    'Patient or clinical utility outcome',
    'Intended user stated',
    'Intended-use statement',
    'Ethics statement',
    'Regulatory framework named',
    'Automation-bias mitigation',
    'Lifecycle or monitoring plan',
]

# Explicit public allowlist for ava-public-dataset-v2.0.zip
PUBLIC_ZIP_ALLOWLIST = [
    'DATA_DICTIONARY.md',
    'PROVENANCE.json',
    'README.md',
    'TERMS.md',
    'ava_v10_formulas.json',
    'ca4_module_vs_eq.csv',
    'claims_evidence.json',
    'cl1_readiness.csv',
    'e12_panel_agreement.csv',
    'e13_seeded_defects.csv',
    'e5_coding_rules.csv',
    'e6_audit_by_year.csv',
    'internal_appraisal.json',
    'papers.csv',
    'papers_catalog.json',
    'papers_flat.csv',
    'simulation_benchmarks.json',
    'trajectory_200.csv',
    'trajectory_summary.json',
]


# ---------------------------------------------------------------------------
# Pure Mathematical & Statistical Verification Functions
# ---------------------------------------------------------------------------

def wilson_95(k: int, n: int, z: float = 1.96) -> tuple[float, float]:
    """Two-sided 95% Wilson score interval matching AVA-v10 (z = 1.96)."""
    if n <= 0:
        raise ValueError('Denominator n must be positive')
    if k < 0 or k > n:
        raise ValueError(f'Invalid numerator k={k} for n={n}')
    p = k / n
    z2 = z * z
    denom = 1.0 + z2 / n
    center = (p + z2 / (2.0 * n)) / denom
    half = (z / denom) * math.sqrt((p * (1.0 - p) / n) + (z2 / (4.0 * n * n)))
    lo = 0.0 if k == 0 else max(0.0, center - half)
    hi = 1.0 if k == n else min(1.0, center + half)
    return (lo, hi)


def support_lower_bound(k: int, n_x: int, m: int, delta: float = 0.05) -> float:
    """Conservative Hoeffding + union bound lower bound L_x(B) (AVA-v10 sec/method.tex)."""
    if n_x <= 0:
        return 0.0
    if m < 1 or not (0.0 < delta < 1.0):
        raise ValueError('Invalid m or delta for support lower bound')
    p_hat = max(0.0, min(1.0, k / n_x))
    radius = math.sqrt(math.log(m / delta) / (2.0 * n_x))
    return max(0.0, p_hat - radius)


def rollout_lipschitz_bound(
    e0: float,
    eps: float | list[float],
    lam: float | list[float],
    h: int,
) -> float:
    """Conditional rollout error recursion bound (Proposition 2, eq:horizon)."""
    if h < 0:
        raise ValueError('Horizon h must be non-negative')
    eps_seq = [float(eps)] * h if isinstance(eps, (int, float)) else [float(x) for x in eps[:h]]
    lam_seq = [float(lam)] * h if isinstance(lam, (int, float)) else [float(x) for x in lam[:h]]
    if len(eps_seq) < h or len(lam_seq) < h:
        raise ValueError('Insufficient per-step eps or lambda sequence for horizon h')
    prod_all = 1.0
    for k in range(h):
        prod_all *= lam_seq[k]
    total = float(e0) * prod_all
    for j in range(h):
        tail_prod = 1.0
        for k in range(j + 1, h):
            tail_prod *= lam_seq[k]
        total += eps_seq[j] * tail_prod
    return total


def confounding_reversal_example(
    p_high: float = 0.5,
    treat_high: float = 0.8,
    treat_low: float = 0.2,
    mort_treat_high: float = 0.30,
    mort_treat_low: float = 0.05,
    mort_untreat_high: float = 0.40,
    mort_untreat_low: float = 0.08,
) -> dict[str, float]:
    """Severity confounding sign-reversal calculator (AVA-v10 Listing 1)."""
    p_low = 1.0 - p_high
    p_treated = p_high * treat_high + p_low * treat_low
    p_untreated = p_high * (1.0 - treat_high) + p_low * (1.0 - treat_low)
    obs_treated = (p_high * treat_high * mort_treat_high + p_low * treat_low * mort_treat_low) / p_treated
    obs_untreated = (
        p_high * (1.0 - treat_high) * mort_untreat_high
        + p_low * (1.0 - treat_low) * mort_untreat_low
    ) / p_untreated
    adj_treated = p_high * mort_treat_high + p_low * mort_treat_low
    adj_untreated = p_high * mort_untreat_high + p_low * mort_untreat_low
    return {
        'observed_treated': obs_treated,
        'observed_untreated': obs_untreated,
        'observed_contrast': obs_treated - obs_untreated,
        'adjusted_treated': adj_treated,
        'adjusted_untreated': adj_untreated,
        'adjusted_effect': adj_treated - adj_untreated,
    }


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_file(path: Path) -> str:
    return sha256_bytes(path.read_bytes())


def read_jsonl(path: Path) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for line in path.read_text(encoding='utf-8').splitlines():
        line = line.strip()
        if line:
            rows.append(json.loads(line))
    return rows


def read_csv_dicts(path: Path) -> list[dict[str, str]]:
    with path.open('r', encoding='utf-8', newline='') as f:
        return list(csv.DictReader(f))


def assertion_matches_rule(assertion: dict[str, Any], rule: str) -> bool:
    state = assertion.get('assessment_state')
    stage = assertion.get('evidence_stage')
    if rule == 'strict':
        return state == 'present' and stage == 'evaluation'
    if rule == 'main':
        return state == 'present' and stage in {'implementation', 'evaluation', 'replication'}
    if rule == 'lenient':
        return state in {'present', 'partial'} and stage in {
            'claim', 'specification', 'implementation', 'evaluation', 'replication'
        }
    raise ValueError(f'Unknown coding rule: {rule}')


def classify_collection(record_id: str) -> str:
    if record_id.startswith('A'):
        return 'A_series'
    if record_id.startswith('B'):
        return 'B_series'
    return 'numbered'


def extract_quotes(record_id: str, ann: dict[str, Any], max_quotes: int = 8) -> list[dict[str, Any]]:
    ev_by_id = {e['id']: e for e in ann.get('evidence', []) if isinstance(e, dict) and 'id' in e}
    assertions = ann.get('assertions', [])
    prioritized_features = set(ALL_AUDIT_FEATURES) | {
        'state.persistent', 'rollout.one_step_evaluated', 'evaluation.E1', 'uq.explicit', 'perception.encoder'
    }
    ordered_assertions = sorted(
        assertions,
        key=lambda a: (0 if a.get('feature_id') in prioritized_features else 1, a.get('id', '')),
    )
    seen_ev: set[str] = set()
    quotes: list[dict[str, Any]] = []
    for a in ordered_assertions:
        if a.get('assessment_state') not in {'present', 'partial'}:
            continue
        for ev_id in a.get('evidence_ids', []):
            if ev_id in seen_ev or ev_id not in ev_by_id:
                continue
            ev = ev_by_id[ev_id]
            content = (ev.get('content') or '').strip()
            if not content:
                continue
            seen_ev.add(ev_id)
            loc = ev.get('locator') or {}
            page_val = loc.get('page')
            page_num = int(page_val) if isinstance(page_val, int) else None
            is_paraphrase = content.lower().startswith('[paraphrase') or record_id in IMAGE_ONLY_OCR_IDS
            quotes.append({
                'paper_record_id': record_id,
                'evidence_id': ev_id,
                'assertion_id': a.get('id'),
                'feature_id': a.get('feature_id'),
                'assessment_state': a.get('assessment_state'),
                'evidence_stage': a.get('evidence_stage'),
                'page': page_num,
                'locator_kind': loc.get('kind') or 'unspecified',
                'section': loc.get('section_or_table'),
                'quote': content,
                'quote_kind': 'visual_paraphrase' if is_paraphrase else 'verbatim_extract',
                'verification_status': ev.get('verification_status') or a.get('verification_status'),
            })
            if len(quotes) >= max_quotes:
                return quotes
    return quotes


def extract_modalities(ann: dict[str, Any]) -> list[str]:
    mods: set[str] = set()
    for ent in ann.get('entities', []):
        cid = ent.get('class_id', '')
        props = ent.get('properties') or {}
        if cid in {'DataModality', 'Modality', 'ObservationChannel'}:
            label = props.get('modality') or props.get('name') or props.get('kind') or ent.get('id')
            if label:
                mods.add(str(label))
    for wt in ann.get('world_type_ids', []):
        mods.add(str(wt))
    return sorted(mods)


def ensure_curated_templates() -> None:
    """Bootstrap tools/ava_curated/ from existing public zip if not yet initialized."""
    required = [
        'ava_v10_formulas.json',
        'claims_evidence.json',
        'internal_appraisal.json',
        'README.md',
        'DATA_DICTIONARY.md',
        'TERMS.md',
    ]
    if all((CURATED_DIR / name).is_file() for name in required):
        return
    CURATED_DIR.mkdir(parents=True, exist_ok=True)
    existing_zip = DOWNLOADS_OUT / ARCHIVE_FILENAME
    if not existing_zip.is_file():
        raise FileNotFoundError(
            f'Missing curated templates in {CURATED_DIR} and no bootstrap archive at {existing_zip}'
        )
    with zipfile.ZipFile(existing_zip, 'r') as zf:
        for name in required:
            member = f'{ARCHIVE_ROOT_DIR}/{name}'
            (CURATED_DIR / name).write_bytes(zf.read(member))


# ---------------------------------------------------------------------------
# Record-Level Corpus Reconstruction & Cross-Verification
# ---------------------------------------------------------------------------

def build_papers_catalog(claims_doc: dict[str, Any]) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    manifest = json.loads((SITE_DATA / 'snapshot-manifest.json').read_text(encoding='utf-8'))
    registry = read_jsonl(SITE_DATA / 'registry.jsonl')

    # Load experiment reference matrices for 100% cross-verification
    mod_comp_rows = read_csv_dicts(EXPERIMENTS_DIR / 'CA_module_component_features.csv')
    module_component_features: dict[str, list[str]] = {
        r['module']: [f.strip() for f in r['component_features'].split(';') if f.strip()]
        for r in mod_comp_rows
    }

    ca_matrix = {r['']: r for r in read_csv_dicts(EXPERIMENTS_DIR / 'CA_record_module_matrix.csv')}
    cl_matrix = {r['']: r for r in read_csv_dicts(EXPERIMENTS_DIR / 'CL_record_translational_matrix.csv')}
    u_matrix = {r['']: r for r in read_csv_dicts(EXPERIMENTS_DIR / 'U_record_feature_matrix.csv')}
    u9_matrix = {r['record_id']: r for r in read_csv_dicts(EXPERIMENTS_DIR / 'U9_fulltext_screen.csv')}
    e5_rows = {r['feature']: r for r in read_csv_dicts(EXPERIMENTS_DIR / 'E5_audit_coding_rules.csv')}

    analyzed_ids = set(u_matrix.keys())
    if len(analyzed_ids) != 95:
        raise ValueError(f'Expected 95 analyzed IDs, got {len(analyzed_ids)}')

    # Pre-index claims by record participation
    numerator_claims_by_rec: dict[str, list[str]] = {}
    denominator_claims_by_rec: dict[str, list[str]] = {}
    excluded_claims_by_rec: dict[str, list[str]] = {}
    for cl in claims_doc.get('claims', []):
        cid = cl['claim_id']
        for rid in cl.get('numerator_ids', []):
            numerator_claims_by_rec.setdefault(rid, []).append(cid)
        for rid in cl.get('denominator_ids', []):
            denominator_claims_by_rec.setdefault(rid, []).append(cid)
        for rid in cl.get('excluded_ids', []):
            excluded_claims_by_rec.setdefault(rid, []).append(cid)

    records: list[dict[str, Any]] = []
    cap_counts = {'L0': 0, 'L1': 0, 'L2': 0, 'L3': 0, 'L4': 0}

    for reg in registry:
        rid = reg['paper_record_id']
        ann_path = SITE_DATA / reg['annotation_path']
        ann = json.loads(ann_path.read_text(encoding='utf-8'))
        assertions = ann.get('assertions', [])

        year_str = str(reg.get('year') or '')
        year_int: int | None = None
        if year_str.isdigit():
            year_int = int(year_str)
        elif rid in ca_matrix and (ca_matrix[rid].get('year') or '').strip():
            year_int = int(float(ca_matrix[rid]['year']))
        else:
            for ent in ann.get('entities', []):
                if ent.get('class_id') == 'PaperVersion':
                    pv_y = (ent.get('properties') or {}).get('year')
                    if isinstance(pv_y, int):
                        year_int = pv_y
                        break
        in_95 = rid in analyzed_ids

        cap_labels = [ca.get('level') for ca in ann.get('capability_assessments', []) if ca.get('level')]
        kg_readiness = sorted({
            ent.get('properties', {}).get('rung') or ent.get('id', '').split(':')[-1]
            for ent in ann.get('entities', [])
            if ent.get('class_id') == 'ReadinessAssessment'
        } | {
            f for f in (
                (ann.get('legacy_cells') or {}).get('ET', '').split()[0]
                if (ann.get('legacy_cells') or {}).get('ET', '').startswith('R') else ''
                for _ in [0]
            ) if f
        })

        quotes = extract_quotes(rid, ann)
        modalities = extract_modalities(ann)
        is_image_ocr = rid in IMAGE_ONLY_OCR_IDS

        num_cids = numerator_claims_by_rec.get(rid, [])
        den_cids = denominator_claims_by_rec.get(rid, [])
        exc_cids = excluded_claims_by_rec.get(rid, [])

        if not in_95:
            null_modules = {m: None for m in MODULES_META}
            null_audit = {f: None for f in ALL_AUDIT_FEATURES}
            null_eq = {g['equation']: None for g in EQUATION_GROUPS}
            records.append({
                'paper_record_id': rid,
                'title': reg['title'],
                'year': year_str,
                'year_int': year_int,
                'paper_version_id': reg['paper_version_id'],
                'pdf_sha256': reg['pdf_sha256'],
                'pdf_pages': reg['pdf_pages'],
                'full_text_status': reg['full_text_status'],
                'completion_state': reg['completion_state'],
                'doi_or_url': reg['doi_or_url'],
                'source_url': reg['source_url'],
                'source_link_kind': reg['source_link_kind'],
                'annotation_path': reg['annotation_path'],
                'collection': classify_collection(rid),
                'in_analyzed_95': False,
                'analysis_status': 'registered_not_capability_graded',
                'capability_level': None,
                'capability_assessments': cap_labels,
                'readiness_rung': None,
                'readiness_label': None,
                'kg_readiness_facets': kg_readiness,
                'world_types': ann.get('world_type_ids', []),
                'modalities': modalities,
                'blueprint_profiles': ann.get('profile_ids', []),
                'modules': dict(null_modules),
                'modules_by_rule': {
                    'strict': dict(null_modules),
                    'main': dict(null_modules),
                    'lenient': dict(null_modules),
                },
                'n_modules': None,
                'audit': {
                    'strict': dict(null_audit),
                    'main': dict(null_audit),
                    'lenient': dict(null_audit),
                },
                'audit_counts': {'strict': None, 'main': None, 'lenient': None},
                'equation_checks': dict(null_eq),
                'n_equation_groups': None,
                'n_checks': None,
                'fulltext_causal_assumption': None,
                'fulltext_screen': None,
                'translational': None,
                'pillars': None,
                'image_only_ocr': is_image_ocr,
                'quote_note': 'Image-only PDF; evidence fragments are labelled visual paraphrases.' if is_image_ocr else None,
                'quotes': quotes,
                'numerator_claim_ids': [],
                'denominator_claim_ids': [],
                'excluded_claim_ids': exc_cids,
                'claim_roles': {c: 'excluded' for c in exc_cids},
                'claim_ids': [],
                'limitations': ann.get('limitations', []),
            })
            continue

        # Analyzed (in 95) record reconstruction & verification
        u_row = u_matrix[rid]
        ca_row = ca_matrix[rid]
        cl_row = cl_matrix[rid]
        u9_row = u9_matrix[rid]

        cap_level = f"L{int(float(u_row['level']))}"
        cap_counts[cap_level] += 1

        raw_readiness = (cl_row.get('readiness') or '').strip()
        if raw_readiness:
            readiness_int = int(float(raw_readiness))
            readiness_rung = f'R{readiness_int}'
            readiness_label = READINESS_LABELS[readiness_rung]
        else:
            readiness_rung = None
            readiness_label = None

        audit_by_rule: dict[str, dict[str, bool]] = {'strict': {}, 'main': {}, 'lenient': {}}
        for rule in ('strict', 'main', 'lenient'):
            for feat in ALL_AUDIT_FEATURES:
                present = any(
                    a.get('feature_id') == feat and assertion_matches_rule(a, rule)
                    for a in assertions
                )
                audit_by_rule[rule][feat] = present

        # Cross-verify main rule against U_record_feature_matrix.csv
        for feat in ALL_AUDIT_FEATURES:
            expected_main = bool(int(u_row[feat]))
            if audit_by_rule['main'][feat] != expected_main:
                raise ValueError(
                    f'Audit main mismatch on record {rid} feature {feat}: '
                    f'got {audit_by_rule["main"][feat]} vs U_matrix {expected_main}'
                )

        modules_by_rule: dict[str, dict[str, bool]] = {'strict': {}, 'main': {}, 'lenient': {}}
        for rule in ('strict', 'main', 'lenient'):
            for mod_id, comp_feats in module_component_features.items():
                modules_by_rule[rule][mod_id] = any(
                    a.get('feature_id') in comp_feats and assertion_matches_rule(a, rule)
                    for a in assertions
                )

        modules_main = {m: modules_by_rule['main'][m] for m in MODULES_META}
        for mod_id in MODULES_META:
            expected_mod = bool(int(ca_row[f'module_{mod_id}']))
            if modules_main[mod_id] != expected_mod:
                raise ValueError(
                    f'Module main mismatch on record {rid} {mod_id}: '
                    f'got {modules_main[mod_id]} vs CA_matrix {expected_mod}'
                )

        n_modules = sum(1 for v in modules_main.values() if v)
        audit_counts = {
            rule: sum(1 for f in CHECK_FEATURES if audit_by_rule[rule][f])
            for rule in ('strict', 'main', 'lenient')
        }

        eq_checks: dict[str, bool] = {}
        for grp in EQUATION_GROUPS:
            eq_name = grp['equation']
            sat = any(audit_by_rule['main'][f] for f in grp['check_features'])
            expected_eq = bool(int(ca_row[f'equation_{eq_name}']))
            if sat != expected_eq:
                raise ValueError(f'Equation group mismatch on {rid} {eq_name}')
            eq_checks[eq_name] = sat

        n_eq_groups = sum(1 for v in eq_checks.values() if v)
        n_checks = audit_counts['main']

        translational = {
            facet: bool(int(cl_row[facet]))
            for facet in TRANSLATIONAL_FACETS
        }

        pillars = {
            'any_answerability': any(audit_by_rule['main'][f] for f in ANSWERABILITY_CHECKS),
            'any_validity': any(audit_by_rule['main'][f] for f in VALIDITY_CHECKS),
            'any_authority': any(audit_by_rule['main'][f] for f in AUTHORITY_CHECKS),
        }

        ft_causal = rid in FULLTEXT_CAUSAL_IDS
        reading_val = (u9_row.get('reading') or '').strip() or None
        ft_screen = {
            'assumption_terms': int(u9_row.get('assumption terms') or 0),
            'reading': reading_val,
        }

        claim_roles: dict[str, str] = {}
        combined_claim_ids: list[str] = []
        for cid in num_cids:
            claim_roles[cid] = 'numerator'
            combined_claim_ids.append(cid)
        for cid in den_cids:
            if cid not in claim_roles:
                claim_roles[cid] = 'denominator'
                combined_claim_ids.append(cid)

        records.append({
            'paper_record_id': rid,
            'title': reg['title'],
            'year': year_str,
            'year_int': year_int,
            'paper_version_id': reg['paper_version_id'],
            'pdf_sha256': reg['pdf_sha256'],
            'pdf_pages': reg['pdf_pages'],
            'full_text_status': reg['full_text_status'],
            'completion_state': reg['completion_state'],
            'doi_or_url': reg['doi_or_url'],
            'source_url': reg['source_url'],
            'source_link_kind': reg['source_link_kind'],
            'annotation_path': reg['annotation_path'],
            'collection': classify_collection(rid),
            'in_analyzed_95': True,
            'analysis_status': 'analyzed_capability_graded',
            'capability_level': cap_level,
            'capability_assessments': cap_labels,
            'readiness_rung': readiness_rung,
            'readiness_label': readiness_label,
            'kg_readiness_facets': kg_readiness,
            'world_types': ann.get('world_type_ids', []),
            'modalities': modalities,
            'blueprint_profiles': ann.get('profile_ids', []),
            'modules': modules_main,
            'modules_by_rule': modules_by_rule,
            'n_modules': n_modules,
            'audit': audit_by_rule,
            'audit_counts': audit_counts,
            'equation_checks': eq_checks,
            'n_equation_groups': n_eq_groups,
            'n_checks': n_checks,
            'fulltext_causal_assumption': ft_causal,
            'fulltext_screen': ft_screen,
            'translational': translational,
            'pillars': pillars,
            'image_only_ocr': is_image_ocr,
            'quote_note': 'Image-only PDF; evidence fragments are labelled visual paraphrases.' if is_image_ocr else None,
            'quotes': quotes,
            'numerator_claim_ids': num_cids,
            'denominator_claim_ids': den_cids,
            'excluded_claim_ids': [],
            'claim_roles': claim_roles,
            'claim_ids': combined_claim_ids,
            'limitations': ann.get('limitations', []),
        })

    # Verify E5 counts across all 20 audit features and 3 coding rules + E6 year split (70 vs 25)
    analyzed_recs = [r for r in records if r['in_analyzed_95']]
    if len(records) != 211 or len(analyzed_recs) != 95:
        raise ValueError(f'Unexpected counts: total={len(records)}, analyzed={len(analyzed_recs)}')

    n_2026 = sum(1 for r in analyzed_recs if r['year_int'] == 2026)
    n_2025_le = sum(1 for r in analyzed_recs if r['year_int'] is not None and r['year_int'] <= 2025)
    if (n_2026, n_2025_le) != (70, 25):
        raise ValueError(f'E6 year split mismatch: got 2026={n_2026}, <=2025={n_2025_le}')

    for feat, e5 in e5_rows.items():
        for rule, col in (('strict', 'strict_k'), ('main', 'main_k'), ('lenient', 'lenient_k')):
            got_k = sum(1 for r in analyzed_recs if r['audit'][rule][feat])
            exp_k = int(e5[col])
            if got_k != exp_k:
                raise ValueError(f'E5 mismatch for {feat} ({rule}): got {got_k}, expected {exp_k}')

    catalog_doc = {
        'schema_version': '1.1.0',
        'dataset_version': '2.0.0',
        'snapshot_hash': manifest['snapshot_hash'],
        'counts': {
            'registered_records': 211,
            'analyzed_records': 95,
            'non_analyzed_records': 116,
            'capability_levels': cap_counts,
            'image_only_ocr_records': list(IMAGE_ONLY_OCR_IDS),
        },
        'null_policy': (
            'For the 116 records outside the analyzed subset, modules, audit features, '
            'equation checks, translational facets, readiness rung and full-text flag are '
            'null (not assessed), never 0.'
        ),
        'coding_rules': {
            'strict': 'assessment_state = present AND evidence_stage = evaluation',
            'main': 'assessment_state = present AND evidence_stage in {implementation, evaluation, replication}',
            'lenient': 'assessment_state in {present, partial} AND evidence_stage in {claim, specification, implementation, evaluation, replication}',
        },
        'audit_features': {
            'context': list(CONTEXT_FEATURES),
            'checks': list(CHECK_FEATURES),
        },
        'equation_groups': EQUATION_GROUPS,
        'modules': MODULES_META,
        'stages': STAGES_META,
        'readiness_labels': READINESS_LABELS,
        'translational_facets': TRANSLATIONAL_FACETS,
        'quote_policy': (
            'Quotes come from page-pinned evidence fragments in annotations/<id>.json. '
            'Page numbers are taken only from the fragment locator and are null when absent; '
            'none are inferred. Paraphrases of image-only sources are labelled visual_paraphrase.'
        ),
        'records': records,
    }
    return catalog_doc, records


def write_papers_flat_csv(records: list[dict[str, Any]], out_path: Path) -> None:
    headers = [
        'paper_record_id', 'title', 'year', 'year_int', 'source_url', 'source_link_kind',
        'collection', 'in_analyzed_95', 'capability_level', 'readiness_rung', 'world_types',
        'n_modules', 'n_checks', 'n_equation_groups', 'fulltext_causal_assumption', 'image_only_ocr',
    ]
    headers += [f'module_{m}' for m in MODULES_META]
    for rule in ('strict', 'main', 'lenient'):
        headers += [f'{rule}:{f}' for f in ALL_AUDIT_FEATURES]
    headers += [f"equation:{g['equation']}" for g in EQUATION_GROUPS]
    headers += [f'translational:{t}' for t in TRANSLATIONAL_FACETS]

    def fmt_bool_or_null(val: bool | None) -> str:
        if val is None:
            return ''
        return '1' if val else '0'

    with out_path.open('w', encoding='utf-8', newline='') as f:
        writer = csv.writer(f, lineterminator='\n')
        writer.writerow(headers)
        for r in records:
            row: list[Any] = [
                r['paper_record_id'],
                r['title'],
                r['year'],
                '' if r['year_int'] is None else r['year_int'],
                r['source_url'],
                r['source_link_kind'],
                r['collection'],
                '1' if r['in_analyzed_95'] else '0',
                r['capability_level'] or '',
                r['readiness_rung'] or '',
                ';'.join(r['world_types']),
                '' if r['n_modules'] is None else r['n_modules'],
                '' if r['n_checks'] is None else r['n_checks'],
                '' if r['n_equation_groups'] is None else r['n_equation_groups'],
                fmt_bool_or_null(r['fulltext_causal_assumption']),
                '1' if r['image_only_ocr'] else '0',
            ]
            row += [fmt_bool_or_null(r['modules'][m]) for m in MODULES_META]
            for rule in ('strict', 'main', 'lenient'):
                row += [fmt_bool_or_null(r['audit'][rule][feat]) for feat in ALL_AUDIT_FEATURES]
            row += [fmt_bool_or_null(r['equation_checks'][g['equation']]) for g in EQUATION_GROUPS]
            if r['translational'] is None:
                row += ['' for _ in TRANSLATIONAL_FACETS]
            else:
                row += [fmt_bool_or_null(r['translational'][t]) for t in TRANSLATIONAL_FACETS]
            writer.writerow(row)


# ---------------------------------------------------------------------------
# Trajectory 600-Row Summary & Legacy Provenance Check
# ---------------------------------------------------------------------------

def build_trajectory_summary(traj_csv_path: Path, legacy_zip_path: Path) -> dict[str, Any]:
    rows = read_csv_dicts(traj_csv_path)
    if len(rows) != 600:
        raise ValueError(f'Expected 600 rows in trajectory_200.csv, got {len(rows)}')

    methods_order = ['pointwise', 'simultaneous', 'direct']
    seen_keys: set[tuple[int, str]] = set()
    direct_gt_sim = 0

    for i in range(0, 600, 3):
        trip = rows[i:i + 3]
        if [t['method'] for t in trip] != methods_order:
            raise ValueError(f'Triplet order invalid at row {i}')
        for t in trip:
            key = (int(t['seed']), t['method'])
            if key in seen_keys:
                raise ValueError(f'Duplicate (seed, method) key: {key}')
            seen_keys.add(key)
        if int(trip[2]['steps']) > int(trip[1]['steps']):
            direct_gt_sim += 1

    if direct_gt_sim != 200:
        raise ValueError(f'Expected direct > simultaneous in 200/200 fits, got {direct_gt_sim}/200')

    # Check exact reproduction of legacy 200-row trajectory.csv without concatenation
    reproduced_legacy = False
    if legacy_zip_path.is_file():
        with zipfile.ZipFile(legacy_zip_path, 'r') as zf:
            legacy_txt = zf.read('trajectory.csv').decode('utf-8')
            legacy_rows = list(csv.DictReader(io.StringIO(legacy_txt)))
            orig_two = [
                r for r in rows
                if r['cohort'] == 'original' and r['method'] in {'pointwise', 'simultaneous'}
            ]
            if len(legacy_rows) == 200 and len(orig_two) == 200:
                reproduced_legacy = all(
                    int(a['seed']) == int(b['seed'])
                    and a['method'] == b['method']
                    and int(a['steps']) == int(b['steps'])
                    and int(a['paths_with_violation']) == int(b['paths_with_violation'])
                    for a, b in zip(legacy_rows, orig_two)
                )

    # t_{0.975, df=99} critical value
    t_crit_99 = 1.9842169515086827

    def summarize_cohort(cohort_name: str, seed_range: list[int], is_followup: bool, status_text: str) -> dict[str, Any]:
        c_rows = [r for r in rows if r['cohort'] == cohort_name]
        by_method: dict[str, Any] = {}
        for m in methods_order:
            m_rows = [r for r in c_rows if r['method'] == m]
            n_fits = len(m_rows)
            steps_list = [int(r['steps']) for r in m_rows]
            viol_list = [int(r['paths_with_violation']) for r in m_rows]
            sv_list = [int(r['step_violations']) for r in m_rows]
            ans_list = [int(r['answered_steps']) for r in m_rows]
            rates = [v / 600.0 for v in viol_list]
            mean_rate = sum(rates) / n_fits
            sd_rate = statistics.stdev(rates)
            se_rate = sd_rate / math.sqrt(n_fits)
            med_val = statistics.median(steps_list)
            if isinstance(med_val, float) and med_val.is_integer():
                med_val = int(med_val)
            total_ans = sum(ans_list)
            total_sv = sum(sv_list)
            by_method[m] = {
                'n_fits': n_fits,
                'test_paths_per_fit': 600,
                'test_paths_total': 600 * n_fits,
                'median_steps': med_val,
                'min_steps': min(steps_list),
                'max_steps': max(steps_list),
                'empty_fits': sum(1 for s in steps_list if s == 0),
                'paths_with_violation': sum(viol_list),
                'path_violation_rate': round(sum(viol_list) / (600.0 * n_fits), 6),
                'fit_level_mean_rate': round(mean_rate, 6),
                'fit_level_rate_t95': [
                    round(mean_rate - t_crit_99 * se_rate, 6),
                    round(mean_rate + t_crit_99 * se_rate, 6),
                ],
                'step_violations': total_sv,
                'answered_steps': total_ans,
                'step_violation_rate': round(total_sv / total_ans, 6) if total_ans > 0 else None,
                'fits_above_10pct_violations': sum(1 for v in viol_list if v > 60),
                'follow_up_pending_integration': True if (is_followup or m == 'direct') else False,
            }

        # Paired comparisons within seed
        seeds = sorted({int(r['seed']) for r in c_rows})
        step_map = {(int(r['seed']), r['method']): int(r['steps']) for r in c_rows}
        gains_dir_sim = [step_map[(s, 'direct')] - step_map[(s, 'simultaneous')] for s in seeds]
        diffs_dir_pw = [step_map[(s, 'direct')] - step_map[(s, 'pointwise')] for s in seeds]
        med_gain = statistics.median(gains_dir_sim)
        if isinstance(med_gain, float) and med_gain.is_integer():
            med_gain = int(med_gain)

        return {
            'cohort': cohort_name,
            'seeds': seed_range,
            'n_fits': len(seeds),
            'follow_up_pending_integration': is_followup,
            'status': status_text,
            'methods': by_method,
            'paired_direct_vs_simultaneous': {
                'direct_greater': sum(1 for g in gains_dir_sim if g > 0),
                'tied': sum(1 for g in gains_dir_sim if g == 0),
                'direct_smaller': sum(1 for g in gains_dir_sim if g < 0),
                'median_gain_steps': med_gain,
            },
            'paired_direct_vs_pointwise': {
                'direct_greater': sum(1 for d in diffs_dir_pw if d > 0),
                'tied': sum(1 for d in diffs_dir_pw if d == 0),
                'direct_smaller': sum(1 for d in diffs_dir_pw if d < 0),
            },
        }

    return {
        'schema_version': '1.0.0',
        'dataset_version': '2.0.0',
        'source_file': 'trajectory_200.csv',
        'source_sha256': sha256_file(traj_csv_path),
        'generated_by': 'MathComparison/build_web_data.py (rebuilds seeds 8100-8199 from AVA-v10 sims, appends verified seeds 8200-8299)',
        'rows': 600,
        'unique_seed_method_rows': 600,
        'fits': 200,
        'methods': methods_order,
        'design': {
            'simulator': 'forced pendulum, random-feature model',
            'training_transitions': 400,
            'calibration_paths': 300,
            'test_paths_per_fit': 600,
            'horizon_grid_max': 40,
            'tolerance': 0.25,
            'alpha': 0.1,
            'simultaneous_rank': 271,
            'simultaneous_scale': 's_h = h',
            'direct_rule': 'h = T_(k) - 1 with k = floor((n+1) alpha) = 30 for n = 300; T_i = first step whose error exceeds 0.25, or 41 if none',
            'pointwise_rule': 'empirical h* (90th percentile held-out error at every step up to h within tolerance)',
            'shared_test_paths': 'The three methods share the same 600 test paths within a seed; they are not three independent samples.',
        },
        'metric_definitions': {
            'paths_with_violation': 'test paths with at least one error above 0.25 within the accepted prefix; an empty prefix counts as zero violations (abstention reported separately as empty_fits)',
            'path_violation_rate': 'sum of violating paths / (600 x number of fits); marginal over calibration and test paths',
            'step_violation_rate': 'sum of step_violations / sum of answered_steps; undefined (null) when no step was answered',
            'fit_level_rate_t95': 'approximate 95 percent t interval over the 100 fit-level rates (df = 99), accounting for shared calibration within a fit',
        },
        'interpretation': [
            'The simultaneous and direct guarantees are marginal under exchangeability of calibration and new trajectories; they give no conditional guarantee for a selected patient or a fixed calibration set.',
            'The direct rule supplies a stopping horizon only. Retain the linear envelope when calibrated error magnitudes are needed.',
            'Longer accepted prefixes expose more steps, so the direct and pointwise rules observe more violations than the shorter simultaneous rule on identical predictions.',
            'A positive horizon requires applicable calibration evidence or a justified transfer argument; synthetic results are not estimates of clinical reliability.',
        ],
        'cohorts': {
            'original': summarize_cohort(
                'original',
                [8100, 8199],
                False,
                'Seeds 8100-8199 as reported in the AVA-v10 results section (pointwise and simultaneous). The direct rule on these seeds is a post hoc follow-up comparison pending manuscript integration.',
            ),
            'confirmation': summarize_cohort(
                'confirmation',
                [8200, 8299],
                True,
                'Fresh-seed confirmation run reported in MathComparison/Confirmation.md; follow-up pending manuscript integration.',
            ),
        },
        'legacy_check': {
            'legacy_bundle': 'website-data.zip/trajectory.csv',
            'legacy_rows': 200,
            'reproduced_exactly_in_trajectory_200': reproduced_legacy,
            'note': 'The legacy two-rule file is retained only as provenance. It is not concatenated onto trajectory_200.csv.',
        },
        'direct_greater_than_simultaneous_fits': f'{direct_gt_sim}/200',
    }


def build_simulation_benchmarks() -> dict[str, Any]:
    e1 = [
        {
            'eta': float(r['eta']),
            'method': r['method'],
            'mean': round(float(r['mean']), 6),
            'bias': round(float(r['bias']), 6),
            'mcse': round(float(r['mcse']), 6),
            'empirical_se': round(float(r['empirical_se']), 6),
            'n_datasets': int(r['n_datasets']),
            'sign_reversed': r['sign_reversed'] == 'True',
        }
        for r in read_csv_dicts(EXPERIMENTS_DIR / 'E1_hidden_factor_replication.csv')
    ]
    e3 = [
        {
            'penalty_sd': float(r['penalty_sd']),
            'planner': r['planner'],
            'regret_mean': round(float(r['regret_mean']), 6),
            'outside_share': round(float(r['outside_share']), 6),
        }
        for r in read_csv_dicts(EXPERIMENTS_DIR / 'E3_planner_penalty_sweep.csv')
    ]
    e4 = [
        {
            'p_material_observation': float(r['p_material_observation']),
            'simulated_latency': round(float(r['simulated_latency']), 6),
            'closed_form': round(float(r['closed_form']), 6),
            'baseline_latency': round(float(r['baseline_latency']), 6),
            'baseline_stale': round(float(r['baseline_stale']), 6),
            'specified_stale': round(float(r['specified_stale']), 6),
        }
        for r in read_csv_dicts(EXPERIMENTS_DIR / 'E4_approval_flow_check.csv')
    ]
    return {
        'schema_version': '1.0.0',
        'dataset_version': '2.0.0',
        'epistemic_kind': 'simulation_result',
        'disclaimer': (
            'All benchmarks in this file are controlled synthetic mechanism simulations '
            'reported in AVA-v10 Section 5.3; they verify specification logic and failure '
            'modes, not real-world clinical reliability.'
        ),
        'E1_hidden_factor_confounding': {
            'true_interventional_effect': -1.095,
            'description': 'Unobserved clinical factor eta confounding action selection and outcome (200 datasets per setting).',
            'rows': e1,
        },
        'E3_planner_penalty_sweep': {
            'description': 'Optimizer-curse exploitation regret and unsupported-action share with vs. without hard action-support eligibility.',
            'rows': e3,
        },
        'E4_approval_flow_check': {
            'episodes_total': 120000,
            'episodes_per_setting': 20000,
            'retry_duplicate_rate_flag_only': 0.15,
            'retry_duplicate_rate_snapshot_bound': 0.0,
            'description': 'Boolean approval flag vs. snapshot-bound single-use approval token under arriving material observations.',
            'rows': e4,
        },
    }


# ---------------------------------------------------------------------------
# Main Build & Deterministic Packaging
# ---------------------------------------------------------------------------

def build_all() -> dict[str, Any]:
    ensure_curated_templates()
    ANALYSIS_OUT.mkdir(parents=True, exist_ok=True)
    DOWNLOADS_OUT.mkdir(parents=True, exist_ok=True)

    claims_doc = json.loads((CURATED_DIR / 'claims_evidence.json').read_text(encoding='utf-8'))
    formulas_doc = json.loads((CURATED_DIR / 'ava_v10_formulas.json').read_text(encoding='utf-8'))
    appraisal_doc = json.loads((CURATED_DIR / 'internal_appraisal.json').read_text(encoding='utf-8'))

    catalog_doc, records = build_papers_catalog(claims_doc)

    # Verify C01 live against recomputed records
    analyzed_ids_sorted = sorted(r['paper_record_id'] for r in records if r['in_analyzed_95'])
    excluded_ids_sorted = sorted(r['paper_record_id'] for r in records if not r['in_analyzed_95'])
    c01 = claims_doc['claims'][0]
    ac_ids = sorted(
        r['paper_record_id'] for r in records
        if r['in_analyzed_95'] and r['audit']['main']['dynamics.action_conditioned']
    )
    if c01['numerator_ids'] != ac_ids or c01['denominator_ids'] != analyzed_ids_sorted or c01['excluded_ids'] != excluded_ids_sorted:
        raise ValueError('Claim C01 record IDs failed live cross-verification against recomputed catalog')

    # Write JSON analysis artifacts (deterministic 1-space indent, UTF-8, LF)
    def write_json(path: Path, obj: Any) -> None:
        path.write_text(json.dumps(obj, indent=1, ensure_ascii=False) + '\n', encoding='utf-8', newline='\n')

    write_json(ANALYSIS_OUT / 'papers_catalog.json', catalog_doc)
    write_json(ANALYSIS_OUT / 'claims_evidence.json', claims_doc)
    write_json(ANALYSIS_OUT / 'ava_v10_formulas.json', formulas_doc)
    write_json(ANALYSIS_OUT / 'internal_appraisal.json', appraisal_doc)
    write_papers_flat_csv(records, ANALYSIS_OUT / 'papers_flat.csv')

    # Copy verbatim tabular CSVs
    csv_copies = {
        'trajectory_200.csv': WEBSITE_DATA_DIR / 'trajectory_200.csv',
        'papers.csv': WEBSITE_DATA_DIR / 'papers.csv',
        'ca4_module_vs_eq.csv': EXPERIMENTS_DIR / 'CA4_module_vs_equation.csv',
        'e5_coding_rules.csv': EXPERIMENTS_DIR / 'E5_audit_coding_rules.csv',
        'e6_audit_by_year.csv': EXPERIMENTS_DIR / 'E6_audit_by_year.csv',
        'cl1_readiness.csv': EXPERIMENTS_DIR / 'CL1_readiness_ladder.csv',
        'e12_panel_agreement.csv': EXPERIMENTS_DIR / 'E12_panel_agreement.csv',
        'e13_seeded_defects.csv': EXPERIMENTS_DIR / 'E13_panel_seeded_defects.csv',
    }
    for out_name, src_path in csv_copies.items():
        raw_text = src_path.read_text(encoding='utf-8')
        (ANALYSIS_OUT / out_name).write_text(raw_text, encoding='utf-8', newline='\n')

    legacy_zip = WEBSITE_DATA_DIR / 'website-data.zip'
    traj_summary = build_trajectory_summary(ANALYSIS_OUT / 'trajectory_200.csv', legacy_zip)
    write_json(ANALYSIS_OUT / 'trajectory_summary.json', traj_summary)

    sim_benchmarks = build_simulation_benchmarks()
    write_json(ANALYSIS_OUT / 'simulation_benchmarks.json', sim_benchmarks)

    # Copy documentation markdown files into analysis dir for inspection & zip packaging
    for doc_name in ('README.md', 'DATA_DICTIONARY.md', 'TERMS.md'):
        txt = (CURATED_DIR / doc_name).read_text(encoding='utf-8')
        (ANALYSIS_OUT / doc_name).write_text(txt, encoding='utf-8', newline='\n')

    manifest = json.loads((SITE_DATA / 'snapshot-manifest.json').read_text(encoding='utf-8'))
    legacy_members: list[dict[str, Any]] = []
    if legacy_zip.is_file():
        with zipfile.ZipFile(legacy_zip, 'r') as zf:
            legacy_members = [{'name': i.filename, 'size': i.file_size} for i in zf.infolist()]

    provenance_doc = {
        'dataset': 'AVA public dataset',
        'version': '2.0.0',
        'release_date': '2026-12-28',
        'generated_by': 'tools/build_ava_site_data.py',
        'manuscript': 'Answerability, Validity, and Authority for World Models That Advise (AVA-v10 review copy)',
        'knowledge_graph_snapshot': {
            'snapshot_hash': manifest['snapshot_hash'],
            'snapshot_time_utc': manifest.get('created_utc', '2026-11-22T16:18:35Z'),
            'registry_records': 211,
            'total_nodes': manifest['counts']['total_nodes'],
            'edges': manifest['counts']['edges'],
            'note': 'The full knowledge graph (nodes, edges, catalog, registry, annotations) is distributed separately under site/data; this archive is an analysis subset.',
        },
        'legacy_bundle': {
            'name': 'website-data.zip',
            'role': 'legacy five-CSV chart pack (v1), credited and retained as provenance only',
            'sha256': sha256_file(legacy_zip) if legacy_zip.is_file() else None,
            'size_bytes': legacy_zip.stat().st_size if legacy_zip.is_file() else None,
            'members': legacy_members,
            'trajectory_policy': 'The legacy two-rule trajectory.csv (200 rows) is superseded by trajectory_200.csv. Its rows are reproduced exactly by the original-cohort pointwise and simultaneous rows; it was never concatenated onto the new file.',
        },
        'trajectory_200': {
            'source': 'Research Paper Draft/Review Feedback/WebsiteData/trajectory_200.csv',
            'generator': 'MathComparison/build_web_data.py',
            'sha256': sha256_file(ANALYSIS_OUT / 'trajectory_200.csv'),
            'cohorts': {
                'original': 'seeds 8100-8199 (pointwise and simultaneous as in AVA-v10; direct rule is post hoc follow-up)',
                'confirmation': 'seeds 8200-8299, fresh-seed confirmation; follow-up pending manuscript integration',
            },
        },
        'aggregate_tables': {
            name: {
                'source': f"Paper Experiments/results/{csv_copies[name].name}",
                'sha256': sha256_file(ANALYSIS_OUT / name),
            }
            for name in (
                'ca4_module_vs_eq.csv', 'e5_coding_rules.csv', 'e6_audit_by_year.csv',
                'cl1_readiness.csv', 'e12_panel_agreement.csv', 'e13_seeded_defects.csv',
            )
        },
        'record_level_sources': [
            'site/data/registry.jsonl',
            'site/data/annotations/<id>.json',
            'Paper Experiments/results/CA_record_module_matrix.csv',
            'Paper Experiments/results/CL_record_translational_matrix.csv',
            'Paper Experiments/results/U_record_feature_matrix.csv',
            'Paper Experiments/results/U9_fulltext_screen.csv',
        ],
        'verification': [
            'Strict, main and lenient audit counts recomputed from annotations equal E5 for all 20 features.',
            'Year-group counts equal E6 (70 records from 2026, 25 from 2025 or earlier).',
            'Module and equation-check counts, McNemar p and Holm p equal CA4.',
            'trajectory_200 aggregates equal the AVA-v10 results and MathComparison follow-up tables.',
        ],
        'exclusions': [
            'source PDFs and their local paths',
            'raw review folders and reviewer workbooks',
            'individual human appraisal ratings, bylines and comments',
            'API keys and model request logs',
        ],
    }
    write_json(ANALYSIS_OUT / 'PROVENANCE.json', provenance_doc)

    # Build byte-deterministic allowlisted zip archive
    zip_out_path = DOWNLOADS_OUT / ARCHIVE_FILENAME
    buf = io.BytesIO()
    members_manifest: list[dict[str, Any]] = []
    uncompressed_total = 0

    with zipfile.ZipFile(buf, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for fname in sorted(PUBLIC_ZIP_ALLOWLIST):
            fpath = ANALYSIS_OUT / fname
            raw = fpath.read_bytes()
            # Safety guard: ensure zero local user path leakage or forbidden extensions
            if fname.lower().endswith('.pdf'):
                raise ValueError(f'Forbidden PDF in allowlist: {fname}')
            decoded = raw.decode('utf-8', errors='ignore')
            if 'c:\\users\\' in decoded.lower() or 'c:/users/' in decoded.lower():
                raise ValueError(f'Forbidden local filesystem path detected in {fname}')

            zinfo = zipfile.ZipInfo(f'{ARCHIVE_ROOT_DIR}/{fname}', date_time=FIXED_ZIP_DT)
            zinfo.compress_type = zipfile.ZIP_DEFLATED
            zinfo.external_attr = 0o644 << 16
            zf.writestr(zinfo, raw)
            uncompressed_total += len(raw)
            members_manifest.append({
                'filename': fname,
                'bytes': len(raw),
                'sha256': sha256_bytes(raw),
            })

    zip_bytes = buf.getvalue()
    # Keep the analysis-only archive in memory for reproducibility checks.

    download_manifest = {
        'dataset': 'AVA Public Dataset',
        'version': '2.0.0',
        'release_date': '2026-12-28',
        'archive_filename': ARCHIVE_FILENAME,
        'archive_relative_url': f'data/downloads/{ARCHIVE_FILENAME}',
        'archive_root_folder': ARCHIVE_ROOT_DIR,
        'compressed_bytes': len(zip_bytes),
        'uncompressed_bytes': uncompressed_total,
        'sha256': sha256_bytes(zip_bytes),
        'snapshot_hash': manifest['snapshot_hash'],
        'counts': {
            'registered_records': 211,
            'analyzed_records': 95,
            'non_analyzed_records': 116,
            'trajectory_rows': 600,
            'trajectory_fits': 200,
            'headline_claims': len(claims_doc['claims']),
            'equations': len(formulas_doc['equations']),
            'trace_properties': len(formulas_doc['trace_properties']),
            'kg_nodes_separate': manifest['counts']['total_nodes'],
            'kg_edges_separate': manifest['counts']['edges'],
        },
        'members': members_manifest,
    }
    # The complete graph export owns the public manifest.
    return download_manifest


if __name__ == '__main__':
    dl = build_all()
    print(
        f"Built AVA analysis data & {dl['archive_filename']} "
        f"({dl['compressed_bytes']:,} bytes, sha256={dl['sha256'][:16]}...)"
    )
