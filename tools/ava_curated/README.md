# AVA public dataset v2.0.0

Companion data for *Answerability, Validity, and Authority for World Models That Advise (AVA-v10 review copy)* and the AVA knowledge-graph explorer (snapshot `876ed2863418bf25-web1`).

Contents
- `papers_catalog.json`, `papers_flat.csv`, `papers.csv` - 211 registered records, 95 analyzed.
- `claims_evidence.json` - headline claims with record-level numerators, denominators and exclusions.
- `trajectory_200.csv`, `trajectory_summary.json` - 600 paired horizon runs (200 fits x 3 rules).
- Aggregate tables from the paper: `ca4_module_vs_eq.csv`, `e5_coding_rules.csv`, `e6_audit_by_year.csv`, `cl1_readiness.csv`, `e12_panel_agreement.csv`, `e13_seeded_defects.csv`.
- `internal_appraisal.json` - internal design appraisal, aggregate only.
- `ava_v10_formulas.json` - reconciled equations, trace properties and module contracts.
- `DATA_DICTIONARY.md`, `PROVENANCE.json`, `TERMS.md`.

Rebuild with `python tools/build_ava_site_data.py` in the explorer repository; the archive is byte-deterministic.

Reading the numbers
- 211 registered records are distinct from the 95 analyzed records. Blank or null means not analyzed, never zero.
- Action conditioning (60 of 95) is not causal identification (0 of 95 canonical, 4 of 95 in a full-text screen).
- Simulation results are synthetic and are not estimates of clinical reliability. The direct horizon rule and the fresh-seed confirmation are follow-up work pending manuscript integration.
- The model panel and the internal design appraisal are reported separately and never pooled.

This archive is an analysis subset. The full knowledge graph (40,324 nodes, 100,905 edges) is distributed separately with checksums in the explorer's snapshot manifest.
