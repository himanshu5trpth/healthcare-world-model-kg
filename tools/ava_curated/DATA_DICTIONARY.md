# Data dictionary - AVA public dataset v2.0.0

Identifiers are strings. Keep leading zeros (`001`, `091`) and prefixes (`A20`, `B080`).
Blank CSV cells and JSON `null` mean *not analyzed or not assigned*. They never mean zero.
A count of zero means *no qualifying record in this corpus under the stated rule*.

## Denominators

| Set | Records | Meaning |
|---|---:|---|
| Registered | 211 | All paper records in the knowledge-graph registry |
| Analyzed | 95 | Records with a canonical capability assessment L0-L4; denominator of every corpus count |
| Not analyzed | 116 | Registered but not capability-graded; module, check and facet fields are null |

## Coding rules (audit features)

| Rule | Definition |
|---|---|
| strict | assessment_state = present AND evidence_stage = evaluation |
| main | assessment_state = present AND evidence_stage in {implementation, evaluation, replication} (used for headline counts) |
| lenient | assessment_state in {present, partial} AND evidence_stage in {claim, specification, implementation, evaluation, replication} |

A record counts once per feature when any assertion for that exact feature meets the rule.
The 20 audit features are 2 context features (`dynamics.action_conditioned`, `rollout.multistep`) and 18 equation checks grouped into 8 equations.
An equation group is satisfied when at least one mapped check feature is present, which is an upper bound on compliance.

## papers_catalog.json (`records[]`)

| Field | Type | Meaning |
|---|---|---|
| paper_record_id | string | Registry id |
| title, year, year_int | string, string, int or null | Registry title and year (year text kept verbatim) |
| paper_version_id | string | Graph node id of the pinned PDF version |
| source_url, source_link_kind | string | DOI or source link; `title_search` marks a labelled title search |
| in_analyzed_95, analysis_status | bool, string | Membership of the 95-record analysis subset |
| capability_level | L0-L4 or null | Highest canonical capability level |
| capability_assessments | list | All capability labels in the annotation (may include not_world_model, unknown) |
| readiness_rung, readiness_label | R0-R8 or null | Highest translational-ladder rung (independent of capability) |
| kg_readiness_facets | list | Readiness facets on the knowledge-graph scale (different from the ladder) |
| world_types, blueprint_profiles | list | Ontology world types and blueprint profiles |
| modules.M1..M10 | bool or null | Module documented (component feature present under the main rule) |
| audit.strict/main/lenient.<feature> | bool or null | Audit feature under each coding rule |
| audit_counts.<rule> | int or null | Number of the 18 equation checks present |
| equation_checks.<group> | bool or null | Equation group satisfied (main rule) |
| fulltext_causal_assumption | bool or null | Full-text screen found consistency, sequential exchangeability and positivity stated (A12, A13, B075, B080) |
| translational.<facet> | bool or null | Translational facets (real-world data, external validation, utility outcome, ...) |
| image_only_ocr | bool | Source has no selectable text; quotes are visual paraphrases |
| quotes[] | list | Page-pinned evidence: evidence_id, assertion_id, feature_id, page (null when the locator has none), quote, quote_kind |
| claim_ids | list | Claims in claims_evidence.json whose numerator includes this record |

## trajectory_200.csv

| Column | Meaning |
|---|---|
| seed | Fit seed (8100-8299) |
| method | pointwise (empirical h*), simultaneous (linear-scale conformal envelope), direct (first-exceedance order statistic) |
| steps | Accepted horizon h on the 40-step grid (0 = abstain) |
| paths_with_violation | Test paths (of 600) with at least one error above 0.25 within the accepted prefix |
| step_violations | Steps above tolerance within the accepted prefix, summed over test paths |
| answered_steps | 600 x steps |
| cohort | original (8100-8199) or confirmation (8200-8299, follow-up pending integration) |

Rates divide summed numerators by summed denominators. The three methods share test paths within a seed.

## claims_evidence.json (`claims[]`)

claim_id, headline, statement, epistemic_kind (observed_finding, simulation_result, follow_up_result, author_synthesis, proposed_requirement),
instrument, numerator, denominator, estimate, wilson_95ci, numerator_ids, denominator_ids, excluded_ids, excluded_reason, coding_rule,
calculation, manuscript (section label, title, figures), graph_targets (knowledge-graph node ids), representative_quotes, caveats, verification.

## Aggregate tables

`ca4_module_vs_eq.csv`, `e5_coding_rules.csv`, `e6_audit_by_year.csv`, `cl1_readiness.csv`, `e12_panel_agreement.csv`, `e13_seeded_defects.csv`
are verbatim copies of the paper's result tables. Do not join aggregate totals onto paper rows.
Wilson intervals use z = 1.96. Model panel tests treat the model, not the response, as the unit.
