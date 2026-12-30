import {drawGroups} from './more-charts.js';
/**
 * Discover Destination Tools (`site/js/tools-discover.js`):
 *   - Tool 4: Research Gap Explorer (cross-filter capability, world type/modality, readiness,
 *             identification & 18 checks; explicit "0 — No qualifying records in this corpus" labels)
 *   - Tool 10: Sensitivity Analysis (live toggles for strict/main/lenient rules, year, collection,
 *              readiness, and clearly marked hypothetical full-text causal recoding + Wilson CIs)
 *   - Custom Chart Builder (data-family-first selector,
 *              12 chart modes incl. interactive rotatable 3D scatter + accessible table, presets,
 *              click-mark provenance, SVG/PNG/CSV/JSON export, and source data)
 */

import { AVADataStore } from './data-store.js';
import { wilson95, recalculateCorpusSensitivity } from './math-engine.js';
import {
  h,
  clearChildren,
  tweenNumber,
  copyWithMorph,
  triggerDownload,
  createEpistemicBadge,
  createLocateInGraphButton,
  showToast,
} from './ui-utils.js';

const CHART_PRESETS = [
  {
    id: 'ca4_modules_vs_equations',
    label: 'Modules vs. Enforcing Equations (CA4)',
    family: 'ca4_module_vs_equation',
    mode: 'grouped_bar',
    xField: 'module',
    yField: 'module_k',
    y2Field: 'equation_k',
  },
  {
    id: 'trajectory_horizon_by_rule',
    label: '600-Row Stopping Horizon by Rule & Cohort',
    family: 'trajectory_600_paired',
    mode: 'bar_counts',
    xField: 'rule_cohort',
    yField: 'steps',
    groupField: 'cohort',
    agg: 'median',
  },
  {
    id: 'cap_vs_readiness_heatmap',
    label: 'Capability L0–L4 × Readiness R0–R8 Heatmap',
    family: 'papers_analyzed_95',
    mode: 'heatmap',
    xField: 'readiness_rung',
    yField: 'capability_level',
    agg: 'count',
  },
  {
    id: 'scatter_3d_modules_checks_readiness',
    label: '3D Scatter: Modules × Equation Checks × Readiness',
    family: 'papers_analyzed_95',
    mode: 'scatter_3d',
    xField: 'n_modules',
    yField: 'n_checks',
    zField: 'readiness_num',
    groupField: 'capability_level',
  },
  {
    id: 'e5_coding_rules_comparison',
    label: 'Main and lenient counts for 20 features',
    family: 'e5_coding_rules',
    mode: 'grouped_bar',
    y2Field:'lenient_k',
    xField: 'feature',
    yField: 'main_k',
  },
  {
    id: 'e13_panel_seeded_defects',
    label: '24-Model Panel Seeded-Defect Detection (E13)',
    family: 'e13_seeded_defects',
    mode: 'bar_counts',
    xField: 'variant',
    yField: 'target_rate',
  },
];

function chartXml(svg){
  const copy=svg.cloneNode(true);
  const theme=getComputedStyle(svg);
  copy.style.color=theme.getPropertyValue('--obs-ink').trim();
  copy.style.setProperty('--obs-accent',theme.getPropertyValue('--obs-accent').trim());
  return new XMLSerializer().serializeToString(copy);
}

export class DiscoverToolsView {
  constructor({ onLocateInGraph, onAnnounce }) {
    this.onLocateInGraph = onLocateInGraph;
    this.onAnnounce = onAnnounce;

    // Tool 4: Research Gap Explorer state
    this.gapRowAxis = 'capability_level'; // 'capability_level' | 'readiness_rung' | 'world_type'
    this.gapColMode = 'equation_groups'; // 'equation_groups' | 'checks_18' | 'modules_10'
    this.gapCodingRule = 'main';
    this.gapOnlyActionConditioned = false;
    this.gapYearFilter = 'all';
    this.selectedGapCell = null;

    // Tool 10: Sensitivity Analysis state
    this.sensOpts = {
      codingRule: 'main',
      yearFilter: 'all',
      collections: ['numbered', 'A_series', 'B_series'],
      minReadiness: 0,
      hypotheticalFulltextCausal: false,
    };

    // Custom Chart Builder state
    this.chartConfig = {
      family: 'papers_analyzed_95',
      mode: 'scatter_3d', // 'bar_counts' | 'bar_proportions' | 'grouped_bar' | 'line' | 'histogram' | 'scatter_2d' | 'scatter_3d' | 'heatmap'
      xField: 'n_modules',
      yField: 'n_checks',
      y2Field: 'equation_k',
      zField: 'readiness_num',
      groupField: 'capability_level',
      agg: 'count', // 'count' | 'mean' | 'median' | 'sum'
      filterRule: 'all',
      showTable: false,
    };
    this.selectedMarkProvenance = null;
    this.rot3d = { yaw: -0.62, pitch: 0.38 };
  }

  // =========================================================================
  // TOOL 4: Research Gap Explorer
  // =========================================================================

  async renderGapExplorer(container) {
    clearChildren(container);
    const [catalog, formulas] = await Promise.all([
      AVADataStore.getPapersCatalog(),
      AVADataStore.getFormulas(),
    ]);

    const checkMetaMap = new Map((formulas.check_features || []).map((c) => [c.id, c]));
    const analyzedAll = catalog.records.filter((r) => r.in_analyzed_95);
    const nonAnalyzedCount = catalog.records.length - analyzedAll.length;

    const filtered = analyzedAll.filter((r) => {
      if (this.gapOnlyActionConditioned && !r.audit?.[this.gapCodingRule]?.['dynamics.action_conditioned']) {
        return false;
      }
      if (this.gapYearFilter === '2026' && r.year_int !== 2026) return false;
      if (this.gapYearFilter === '2025_or_earlier' && (r.year_int === null || r.year_int > 2025)) return false;
      return true;
    });

    const unassignedReadinessCount = filtered.filter((r) => !r.readiness_rung).length;

    // Determine row buckets
    let rowBuckets = [];
    if (this.gapRowAxis === 'capability_level') {
      rowBuckets = ['L0', 'L1', 'L2', 'L3', 'L4'].map((lv) => ({
        key: lv,
        label: `${lv}`,
        recs: filtered.filter((r) => r.capability_level === lv),
      }));
    } else if (this.gapRowAxis === 'readiness_rung') {
      rowBuckets = ['R0', 'R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8'].map((rg) => ({
        key: rg,
        label: `${rg} · ${catalog.readiness_labels?.[rg] || ''}`,
        recs: filtered.filter((r) => r.readiness_rung === rg),
      }));
      if (unassignedReadinessCount > 0) {
        rowBuckets.push({
          key: 'null_readiness',
          label: 'null (Not assigned on ladder)',
          recs: filtered.filter((r) => !r.readiness_rung),
        });
      }
    } else {
      const wtSet = new Set();
      filtered.forEach((r) => (r.world_types || []).forEach((w) => wtSet.add(w)));
      rowBuckets = [...wtSet].sort().map((wt) => ({
        key: wt,
        label: wt.replace(/^WT_/, ''),
        recs: filtered.filter((r) => (r.world_types || []).includes(wt)),
      }));
      const untagged = filtered.filter((r) => !(r.world_types || []).length);
      if (untagged.length > 0) {
        rowBuckets.push({ key: 'untagged_wt', label: 'No World Type Tagged', recs: untagged });
      }
    }

    // Determine columns
    let columns = [];
    if (this.gapColMode === 'equation_groups') {
      columns = (catalog.equation_groups || []).map((g) => ({
        id: g.equation,
        label: `${g.module}: ${g.equation}`,
        checkFeatures: g.check_features,
        matchFn: (rec) => g.check_features.some((f) => Boolean(rec.audit?.[this.gapCodingRule]?.[f])),
      }));
    } else if (this.gapColMode === 'modules_10') {
      columns = Object.entries(catalog.modules || {}).map(([mId, mLbl]) => ({
        id: mId,
        label: mId,
        fullLabel: `${mId} · ${mLbl}`,
        checkFeatures: [],
        matchFn: (rec) => Boolean((rec.modules_by_rule?.[this.gapCodingRule] || rec.modules)?.[mId]),
      }));
    } else {
      columns = (catalog.audit_features?.checks || []).map((fId) => ({
        id: fId,
        label: fId.split('.')[1] || fId,
        fullLabel: fId,
        checkFeatures: [fId],
        matchFn: (rec) => Boolean(rec.audit?.[this.gapCodingRule]?.[fId]),
      }));
    }

    const wrap = h('div', { class: 'ava-container' });
    wrap.appendChild(
      h('div', { class: 'ava-sec-header' }, [
        h('div', {}, [
          h('div', { class: 'ava-sec-kicker' }, 'Cross-Filtered Corpus Gap Matrix'),
          h('h2', { class: 'ava-sec-title' }, 'Research Gap Explorer: Where Published World Models Stop Short of Safe Advice'),
          h(
            'p',
            { class: 'ava-sec-lead' },
            `Active denominator: ${filtered.length} of 95 capability-graded records (${nonAnalyzedCount} non-analyzed registry records remain excluded and are never recoded as zero). Dashed zero cells indicate no qualifying records in this corpus under the selected coding rule.`
          ),
        ]),
        createEpistemicBadge('observed_finding'),
      ])
    );

    // Filter Controls Bar
    wrap.appendChild(
      h('div', { class: 'ava-card', style: 'margin-bottom:16px;display:flex;gap:14px;flex-wrap:wrap;align-items:flex-end;' }, [
        h('div', { class: 'ava-field', style: 'margin:0;min-width:170px;' }, [
          h('label', { for: 'gap-row-axis' }, 'Row Dimension'),
          h(
            'select',
            {
              id: 'gap-row-axis',
              class: 'ava-select',
              onChange: (e) => {
                this.gapRowAxis = e.target.value;
                this.selectedGapCell = null;
                this.renderGapExplorer(container);
              },
            },
            [
              h('option', { value: 'capability_level', selected: this.gapRowAxis === 'capability_level' }, 'Capability Level (L0–L4)'),
              h('option', { value: 'readiness_rung', selected: this.gapRowAxis === 'readiness_rung' }, 'Translational Readiness (R0–R8)'),
              h('option', { value: 'world_type', selected: this.gapRowAxis === 'world_type' }, 'World Type / Domain'),
            ]
          ),
        ]),
        h('div', { class: 'ava-field', style: 'margin:0;min-width:200px;' }, [
          h('label', { for: 'gap-col-axis' }, 'Column Check Family'),
          h(
            'select',
            {
              id: 'gap-col-axis',
              class: 'ava-select',
              onChange: (e) => {
                this.gapColMode = e.target.value;
                this.selectedGapCell = null;
                this.renderGapExplorer(container);
              },
            },
            [
              h('option', { value: 'equation_groups', selected: this.gapColMode === 'equation_groups' }, '8 Enforcing Equation Groups'),
              h('option', { value: 'checks_18', selected: this.gapColMode === 'checks_18' }, 'All 18 Individual Equation Checks'),
              h('option', { value: 'modules_10', selected: this.gapColMode === 'modules_10' }, '10 Architectural Module Slots (M1–M10)'),
            ]
          ),
        ]),
        h('div', { class: 'ava-field', style: 'margin:0;min-width:140px;' }, [
          h('label', { for: 'gap-rule' }, 'Coding Rule'),
          h(
            'select',
            {
              id: 'gap-rule',
              class: 'ava-select',
              onChange: (e) => {
                this.gapCodingRule = e.target.value;
                this.renderGapExplorer(container);
              },
            },
            ['strict', 'main', 'lenient'].map((r) =>
              h('option', { value: r, selected: this.gapCodingRule === r }, r.toUpperCase())
            )
          ),
        ]),
        h('div', { class: 'ava-field', style: 'margin:0;min-width:150px;' }, [
          h('label', { for: 'gap-year' }, 'Publication Year'),
          h(
            'select',
            {
              id: 'gap-year',
              class: 'ava-select',
              onChange: (e) => {
                this.gapYearFilter = e.target.value;
                this.renderGapExplorer(container);
              },
            },
            [
              h('option', { value: 'all', selected: this.gapYearFilter === 'all' }, 'All Years (n = 95)'),
              h('option', { value: '2026', selected: this.gapYearFilter === '2026' }, '2026 Only (n = 70)'),
              h('option', { value: '2025_or_earlier', selected: this.gapYearFilter === '2025_or_earlier' }, '2025 or Earlier (n = 25)'),
            ]
          ),
        ]),
        h('label', { style: 'display:flex;align-items:center;gap:6px;font-size:12px;padding-bottom:8px;cursor:pointer;' }, [
          h('input', {
            type: 'checkbox',
            checked: this.gapOnlyActionConditioned,
            onChange: (e) => {
              this.gapOnlyActionConditioned = e.target.checked;
              this.renderGapExplorer(container);
            },
          }),
          'Action-conditioned only',
        ]),
      ])
    );

    const moduleNames=['Data adapters','Encode and fuse','Current state','Candidate actions','Next state','Roll out futures','Score outcomes','Planner','Safety checks','Show and approve'];
    // Heatmap Matrix Table
    const table = h('table', { class: 'ava-table tabular-num' }, [
      h('thead', {}, [
        h('tr', {}, [
          h('th', { style: 'min-width:165px;' }, 'Row Stratum (n)'),
          ...columns.map((c) => h('th', { title: c.fullLabel || c.label, style:'white-space:normal;min-width:102px' }, this.gapColMode==='modules_10' ? [c.label,h('div',{style:'font-weight:400;font-size:12px;line-height:1.3'},moduleNames[Number(c.id.slice(1))-1])] : c.label)),
        ]),
      ]),
      h(
        'tbody',
        {},
        rowBuckets.map((rb) =>
          h('tr', {}, [
            h('td', { style: 'font-weight:700;white-space:nowrap;' }, `${rb.label} (n=${rb.recs.length})`),
            ...columns.map((col) => {
              const matching = rb.recs.filter((rec) => col.matchFn(rec));
              const count = matching.length;
              const denom = rb.recs.length;
              const intensity = denom > 0 ? count / denom : 0;
              const isSelected =
                this.selectedGapCell?.rowKey === rb.key && this.selectedGapCell?.colId === col.id;

              const bgStyle =
                count === 0
                  ? ''
                  : `background: color-mix(in srgb, var(--obs-accent) ${Math.round(14 + intensity * 55)}%, var(--obs-surface-2));`;

              return h('td', { style: 'padding:5px;' }, [
                h(
                  'button',
                  {
                    type: 'button',
                    class: `heat-cell-btn ${count === 0 ? 'heat-cell-zero' : ''}`,
                    style: `${bgStyle}${isSelected ? 'outline:2px solid var(--obs-signal);' : ''}`,
                    title:
                      count === 0
                        ? `0 of ${denom} — No qualifying records in this corpus under ${this.gapCodingRule} rule`
                        : `${count} of ${denom} qualifying records (${((count / denom) * 100).toFixed(0)}%)`,
                    onClick: () => {
                      this.selectedGapCell = {
                        rowKey: rb.key,
                        rowLabel: rb.label,
                        rowDenom: denom,
                        colId: col.id,
                        colLabel: col.fullLabel || col.label,
                        checkFeatures: col.checkFeatures,
                        records: matching,
                      };
                      this.renderGapExplorer(container);
                    },
                  },
                  count === 0 ? '0' : `${count}/${denom}`
                ),
              ]);
            }),
          ])
        )
      ),
    ]);

    wrap.appendChild(h('div', { class: 'ava-table-wrap', style: 'margin-bottom:16px;' }, [table]));

    // Drill-Down Cell Dossier (Always renders explicit explanation for 0 or list of qualifying papers)
    const sel = this.selectedGapCell;
    if (sel) {
      const critCards = (sel.checkFeatures || [])
        .map((fid) => checkMetaMap.get(fid))
        .filter(Boolean);

      wrap.appendChild(
        h('section', { class: 'ava-card', style: 'border-color:var(--obs-accent);' }, [
          h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;' }, [
            h('h3', { style: 'margin:0;font-family:var(--font-display);font-size:17px;' },
              `Cell Drill-Down: ${sel.rowLabel} × ${sel.colLabel} (${this.gapCodingRule.toUpperCase()} rule)`
            ),
            h('span', { class: 'ep-badge ep-badge-observed' },
              sel.records.length === 0
                ? `0 / ${sel.rowDenom} — No qualifying records in this corpus`
                : `${sel.records.length} / ${sel.rowDenom} qualifying records`
            ),
          ]),
          sel.records.length === 0
            ? h('div', { class: 'ava-callout ava-callout-warn' },
                `0 — No qualifying records in this corpus slice (denominator = ${sel.rowDenom} analyzed records in "${sel.rowLabel}"; ${nonAnalyzedCount} non-analyzed registry records excluded). Zero reflects empirical absence under "${catalog.coding_rules?.[this.gapCodingRule]}", not missing coding.`
              )
            : h(
                'div',
                { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:10px;margin-bottom:12px;' },
                sel.records.map((r) =>
                  h('div', { class: 'ava-card', style: 'padding:10px;background:var(--obs-surface-1);' }, [
                    h('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;' }, [
                      h('code', {}, `[${r.paper_record_id}] · ${r.year} · ${r.capability_level}`),
                      createLocateInGraphButton({
                        targetId: `paper:${r.paper_record_id}`,
                        label: 'Graph',
                        reason: `Qualifies in Gap Explorer cell ${sel.rowLabel} x ${sel.colLabel}`,
                        onLocate: this.onLocateInGraph,
                        compact: true,
                      }),
                    ]),
                    h('div', { style: 'font-weight:600;font-size:12.5px;' }, r.title),
                  ])
                )
              ),
          critCards.length > 0
            ? h('div', {}, [
                h('strong', { style: 'display:block;font-size:12px;margin-bottom:6px;' }, 'Operational Coding Criteria & What Is Not Sufficient:'),
                ...critCards.map((c) =>
                  h('div', { class: 'ava-callout', style: 'font-size:12px;margin-bottom:6px;' }, [
                    h('div', {}, [h('strong', {}, `${c.id} (${c.label}) — Present when: `), c.present_when]),
                    h('div', { style: 'color:var(--obs-err);margin-top:3px;' }, [h('strong', {}, 'Not sufficient: '), c.not_sufficient]),
                  ])
                ),
              ])
            : null,
        ])
      );
    }

    container.appendChild(wrap);
  }

  // =========================================================================
  // TOOL 10: Sensitivity Analysis
  // =========================================================================

  async renderSensitivityAnalysis(container) {
    const catalog = await AVADataStore.getPapersCatalog();
    const res = recalculateCorpusSensitivity(catalog, this.sensOpts);

    // Check if any R8 records exist to disable unsupported readiness rung cleanly with explanation
    const hasR7Plus = catalog.records.some(
      (r) => r.in_analyzed_95 && r.readiness_rung && Number(r.readiness_rung.slice(1)) >= 7
    );

    clearChildren(container);
    const wrap = h('div', { class: 'ava-container' });

    wrap.appendChild(
      h('div', { class: 'ava-sec-header' }, [
        h('div', {}, [
          h('div', { class: 'ava-sec-kicker' }, 'Dynamic Denominator & Coding-Rule Robustness'),
          h('h2', { class: 'ava-sec-title' }, 'Sensitivity Analysis: Recompute Corpus Claims Live from Eligible Rows'),
          h(
            'p',
            { class: 'ava-sec-lead' },
            'Test whether AVA’s headline findings depend on strict versus lenient evidence thresholds, publication year (2026 surge vs. <=2025), collection source, translational readiness floor, or hypothetical full-text causal assumption credit.'
          ),
        ]),
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-sm btn-ghost',
            onClick: () => {
              this.sensOpts = {
                codingRule: 'main',
                yearFilter: 'all',
                collections: ['numbered', 'A_series', 'B_series'],
                minReadiness: 0,
                hypotheticalFulltextCausal: false,
              };
              this.renderSensitivityAnalysis(container);
            },
          },
          '↺ Reset to Manuscript Baseline (Main, n = 95)'
        ),
      ])
    );

    // Controls Strip
    const controlsCard = h('div', { class: 'ava-card', style: 'margin-bottom:16px;' }, [
      h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px;' }, [
        h('div', { class: 'ava-field', style: 'margin:0;' }, [
          h('label', {}, '1. Coding Rule Threshold'),
          h('div', { style: 'display:flex;gap:4px;' }, ['strict', 'main', 'lenient'].map((rule) =>
            h(
              'button',
              {
                type: 'button',
                class: `btn btn-xs ${this.sensOpts.codingRule === rule ? 'btn-accent' : 'btn-ghost'}`,
                onClick: () => {
                  this.sensOpts.codingRule = rule;
                  this.renderSensitivityAnalysis(container);
                },
              },
              rule === 'main' ? 'Main (Baseline)' : rule.charAt(0).toUpperCase() + rule.slice(1)
            )
          )),
        ]),
        h('div', { class: 'ava-field', style: 'margin:0;' }, [
          h('label', { for: 'sens-year' }, '2. Publication Year Slice'),
          h(
            'select',
            {
              id: 'sens-year',
              class: 'ava-select',
              onChange: (e) => {
                this.sensOpts.yearFilter = e.target.value;
                this.renderSensitivityAnalysis(container);
              },
            },
            [
              h('option', { value: 'all', selected: this.sensOpts.yearFilter === 'all' }, 'All Analyzed Years (95)'),
              h('option', { value: '2026', selected: this.sensOpts.yearFilter === '2026' }, '2026 Only (70)'),
              h('option', { value: '2025_or_earlier', selected: this.sensOpts.yearFilter === '2025_or_earlier' }, '2025 or Earlier (25)'),
            ]
          ),
        ]),
        h('div', { class: 'ava-field', style: 'margin:0;' }, [
          h('label', { for: 'sens-readiness' }, '3. Minimum Translational Readiness'),
          h(
            'select',
            {
              id: 'sens-readiness',
              class: 'ava-select',
              onChange: (e) => {
                this.sensOpts.minReadiness = Number(e.target.value);
                this.renderSensitivityAnalysis(container);
              },
            },
            [
              h('option', { value: '0', selected: this.sensOpts.minReadiness === 0 }, 'All Analyzed (incl. unassigned)'),
              h('option', { value: '2', selected: this.sensOpts.minReadiness === 2 }, 'R2+ Retrospective Internal or Higher'),
              h('option', { value: '3', selected: this.sensOpts.minReadiness === 3 }, 'R3+ External Validation or Higher'),
              h('option', { value: '4', selected: this.sensOpts.minReadiness === 4 }, 'R4+ Clinician / Reader or Higher'),
              h('option', { value: '5', selected: this.sensOpts.minReadiness === 5 }, 'R5+ Prospective Silent or Higher'),
              h('option', { value: '8', disabled: !hasR7Plus }, 'R8 Regulated Deployment (Disabled: 0 records in corpus)'),
            ]
          ),
        ]),
        h('div', { class: 'ava-field', style: 'margin:0;' }, [
          h('label', {}, '4. Source Collections'),
          h('div', { style: 'display:flex;gap:10px;flex-wrap:wrap;padding-top:4px;' }, [
            ['numbered', '001–099'],
            ['A_series', 'A-Series'],
            ['B_series', 'B-Series'],
          ].map(([colKey, lbl]) =>
            h('label', { style: 'display:flex;gap:5px;align-items:center;font-size:12px;cursor:pointer;' }, [
              h('input', {
                type: 'checkbox',
                checked: this.sensOpts.collections.includes(colKey),
                onChange: (e) => {
                  const s = new Set(this.sensOpts.collections);
                  if (e.target.checked) s.add(colKey);
                  else if (s.size > 1) s.delete(colKey); // Prevent disabling all 3 collections simultaneously
                  else {
                    e.target.checked = true;
                    showToast('At least one collection must remain active.', 'info');
                    return;
                  }
                  this.sensOpts.collections = [...s];
                  this.renderSensitivityAnalysis(container);
                },
              }),
              lbl,
            ])
          )),
        ]),
      ]),
      h('div', { style: 'margin-top:12px;padding-top:10px;border-top:1px solid var(--obs-border);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;' }, [
        h('label', { style: 'display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:600;cursor:pointer;' }, [
          h('input', {
            type: 'checkbox',
            checked: this.sensOpts.hypotheticalFulltextCausal,
            onChange: (e) => {
              this.sensOpts.hypotheticalFulltextCausal = e.target.checked;
              this.renderSensitivityAnalysis(container);
            },
          }),
          'Hypothetical Sensitivity Toggle: Credit full-text causal assumption screen (A12, A13, B075, B080) toward causal.assumptions',
        ]),
        h('span', { class: 'hint-note' }, 'Note: Never credits causal.identification (stating assumptions ≠ identification strategy).'),
      ]),
    ]);
    wrap.appendChild(controlsCard);

    if (res.hypotheticalBanner) {
      wrap.appendChild(h('div', { class: 'ava-callout ava-callout-warn' }, res.hypotheticalBanner));
    }

    // Live Tweened Summary Metrics
    const denomValEl = h('div', { class: 'ava-stat-value' });
    const acValEl = h('div', { class: 'ava-stat-value' });
    const idValEl = h('div', { class: 'ava-stat-value' });

    const acRow = res.features.find((f) => f.feature === 'dynamics.action_conditioned');
    const idRow = res.features.find((f) => f.feature === 'causal.identification');
    const caRow = res.features.find((f) => f.feature === 'causal.assumptions');

    wrap.appendChild(
      h('div', { class: 'ava-stat-row' }, [
        h('div', { class: 'ava-stat-box' }, [
          h('div', { class: 'ava-stat-label' }, 'Active Eligible Denominator'),
          denomValEl,
          h('div', { class: 'ava-stat-note' }, `Baseline: 95 analyzed (${res.filteredOutFromAnalyzed} filtered out; 116 unanalyzed excluded)`),
        ]),
        h('div', { class: 'ava-stat-box' }, [
          h('div', { class: 'ava-stat-label' }, 'Action-Conditioned Transitions'),
          acValEl,
          h('div', { class: 'ava-stat-note tabular-num' },
            acRow?.current
              ? `${acRow.current.k}/${res.denominator} · 95% CI [${(acRow.current.low * 100).toFixed(1)}%, ${(acRow.current.high * 100).toFixed(1)}%]`
              : 'Undefined (n = 0)'
          ),
        ]),
        h('div', { class: 'ava-stat-box' }, [
          h('div', { class: 'ava-stat-label' }, 'Causal Assumptions vs. Identification'),
          idValEl,
          h('div', { class: 'ava-stat-note tabular-num' },
            caRow?.current && idRow?.current
              ? `Assumptions: ${caRow.current.k}/${res.denominator} · Strategy Id(q): ${idRow.current.k}/${res.denominator}`
              : 'Undefined (n = 0)'
          ),
        ]),
      ])
    );

    tweenNumber(denomValEl, res.denominator, { suffix: ' / 95' });
    if (acRow?.current) tweenNumber(acValEl, acRow.current.estimate * 100, { decimals: 1, suffix: '%' });
    else acValEl.textContent = '—';
    if (idRow?.current) tweenNumber(idValEl, idRow.current.estimate * 100, { decimals: 1, suffix: '% ID' });
    else idValEl.textContent = '—';

    if (res.emptySelectionReason) {
      wrap.appendChild(h('div', { class: 'ava-callout ava-callout-err' }, res.emptySelectionReason));
      container.appendChild(wrap);
      return;
    }

    // Baseline vs. Active Comparison Table across All 20 Audit Features
    const table = h('table', { class: 'ava-table tabular-num' }, [
      h('thead', {}, [
        h('tr', {}, [
          h('th', {}, 'Audit Feature'),
          h('th', {}, 'Baseline (Main, n = 95)'),
          h('th', {}, `Active (${res.codingRule}, n = ${res.denominator})`),
          h('th', {}, '95% Wilson CI'),
          h('th', {}, 'Δ vs. Baseline'),
          h('th', { style: 'min-width:190px;' }, 'Visual Proportion & CI'),
        ]),
      ]),
      h('tbody', {}, res.features.map((f) => {
        const b = f.baseline;
        const c = f.current;
        const d = f.deltaPctPoints || 0;
        const deltaTxt = Math.abs(d) < 0.05 ? '0.0 pp' : `${d > 0 ? '+' : ''}${d.toFixed(1)} pp`;
        return h('tr', {}, [
          h('td', {}, h('code', {}, f.feature)),
          h('td', {}, `${b.k}/95 (${(b.estimate * 100).toFixed(1)}%)`),
          h('td', { style: 'font-weight:700;' }, `${c.k}/${c.n} (${(c.estimate * 100).toFixed(1)}%)`),
          h('td', {}, `[${(c.low * 100).toFixed(1)}%, ${(c.high * 100).toFixed(1)}%]`),
          h('td', { style: d > 0.05 ? 'color:var(--obs-ok);font-weight:700;' : d < -0.05 ? 'color:var(--obs-err);font-weight:700;' : 'color:var(--obs-ink-muted);' }, deltaTxt),
          h('td', {}, [
            h('div', { style: 'position:relative;height:14px;background:var(--obs-surface-3);border-radius:3px;overflow:hidden;' }, [
              h('div', {
                title: `Baseline ${(b.estimate * 100).toFixed(1)}%`,
                style: `position:absolute;top:0;bottom:0;left:${(b.estimate * 100).toFixed(1)}%;width:2px;background:var(--obs-ink);z-index:2;`,
              }),
              h('div', {
                style: `height:100%;width:${(c.estimate * 100).toFixed(1)}%;background:var(--obs-accent);`,
              }),
            ]),
          ]),
        ]);
      })),
    ]);

    wrap.appendChild(h('div', { class: 'ava-table-wrap' }, [table]));
    container.appendChild(wrap);
  }

  // =========================================================================
  // CUSTOM CHART BUILDER
  // =========================================================================

  async renderChartBuilder(container) {
    clearChildren(container);
    const sentinel=document.createComment('chart');
    container.append(sentinel);
    const dataset = await this.loadChartFamilyDataset(this.chartConfig.family);
    if(sentinel.parentElement!==container)return;
    sentinel.remove();
    const cfg = this.chartConfig;
    const scatter=cfg.mode.startsWith('scatter');
    const numeric=dataset.numericFields.map(key=>dataset.fields.find(f=>f.key===key)||{key,label:key.replaceAll('_',' ')});
    for(const f of numeric)if(!dataset.fields.includes(f))dataset.fields.push(f);
    if(scatter&&!dataset.numericFields.includes(cfg.xField))cfg.xField=numeric[0].key;
    if(!dataset.numericFields.includes(cfg.yField)&&cfg.mode!=='heatmap')cfg.yField=scatter?(numeric[1]||numeric[0]).key:dataset.defaultY;

    if(!dataset.fields.some(f=>f.key===cfg.zField)&&numeric.length)cfg.zField=numeric.at(-1).key;

    // Ensure valid axis field defaults when switching data families
    if (!dataset.fields.some((f) => f.key === cfg.xField)) cfg.xField = dataset.defaultX;
    if (!dataset.fields.some((f) => f.key === cfg.yField)) cfg.yField = dataset.defaultY;
    if (dataset.defaultY2 && !dataset.fields.some((f) => f.key === cfg.y2Field)) cfg.y2Field = dataset.defaultY2;
    if (dataset.numericFields.length > 0 && !dataset.numericFields.includes(cfg.zField)) {
      cfg.zField = dataset.numericFields[dataset.numericFields.length - 1];
    }

    const wrap = h('div', { class: 'ava-container' });
    wrap.appendChild(
      h('div', { class: 'ava-sec-header' }, [
        h('div', {}, [
          h('div', { class: 'ava-sec-kicker' }, 'Live chart builder'),
          h('h2', { class: 'ava-sec-title' }, 'Explore the data in 2D and 3D'),
          h(
            'p',
            { class: 'ava-sec-lead' },
            'Change an axis to redraw the chart. Drag the 3D plot to rotate it. Select a point to see its source. Missing measurements are excluded from numeric plots.'
          ),
        ]),
        h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;' }, [
          h(
            'button',
            {
              type: 'button',
              class: `btn btn-sm ${cfg.showTable ? 'btn-accent' : 'btn-ghost'}`,
              onClick: () => {
                cfg.showTable = !cfg.showTable;
                this.renderChartBuilder(container);
              },
            },
            cfg.showTable ? 'Hide Accessible Data Table' : 'Accessible Data Table'
          ),
        ]),
      ])
    );

    // Presets Strip
    wrap.appendChild(
      h('div', { class: 'ava-card', style: 'margin-bottom:14px;' }, [
        h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;align-items:center;' }, [
          h('strong', { style: 'font-size:12px;' }, '1-Click Research Presets:'),
          ...CHART_PRESETS.map((pr) =>
            h(
              'button',
              {
                type: 'button',
                class: 'btn btn-xs btn-ghost',
                onClick: () => {
                  Object.assign(this.chartConfig, {
                    family: pr.family,
                    mode: pr.mode,
                    xField: pr.xField,
                    yField: pr.yField,
                    y2Field: pr.y2Field || '',
                    zField: pr.zField || this.chartConfig.zField,
                    groupField: pr.groupField || '',
                    agg: pr.agg || (['bar_counts','grouped_bar'].includes(pr.mode)?'mean':'count'),
                  });
                  this.selectedMarkProvenance = null;
                  this.renderChartBuilder(container);
                },
              },
              pr.label
            )
          ),
        ]),
      ])
    );

    const layout = h('div', { class: 'ava-sidebar-layout' });

    // Left Configurator Rail
    const ctrlCard = h('aside', { class: 'ava-card' }, [
      h('div', { class: 'ava-field' }, [
        h('label', { for: 'cb-family' }, '1. Data Family (Chosen First)'),
        h(
          'select',
          {
            id: 'cb-family',
            class: 'ava-select',
            onChange: (e) => {
              cfg.family = e.target.value;
              cfg.agg=['papers_analyzed_95','papers_all_211'].includes(cfg.family)&&cfg.mode!=='grouped_bar'?'count':'mean';
              cfg.xField=cfg.yField=cfg.zField='';
              this.selectedMarkProvenance = null;
              this.renderChartBuilder(container);
            },
          },
          [
            ['papers_analyzed_95', '95 Analyzed Papers (Record-Level)'],
            ['papers_all_211', '211 Registered Papers (Preserves Nulls)'],
            ['trajectory_600_paired', '600 Paired Horizon Runs (trajectory_200.csv)'],
            ['ca4_module_vs_equation', 'CA4 Module vs. Equation Table'],
            ['e5_coding_rules', 'E5 Strict / Main / Lenient Audit Table'],
            ['e13_seeded_defects', 'E13 24-Model Panel Seeded Defects'],
            ['simulation_e1', 'E1 Hidden-Factor Confounding Sweep'],
          ].map(([k, lbl]) => h('option', { value: k, selected: cfg.family === k }, lbl))
        ),
      ]),
      h('div', { class: 'ava-field' }, [
        h('label', { for: 'cb-mode' }, '2. Chart Type'),
        h(
          'select',
          {
            id: 'cb-mode',
            class: 'ava-select',
            onChange: (e) => {
              cfg.mode = e.target.value;
              if(cfg.mode==='grouped_bar'&&cfg.agg==='count')cfg.agg='mean';
              this.renderChartBuilder(container);
            },
          },
          [
            ['bar_counts', 'Bar Chart (Counts / Values)'],
            ['bar_proportions', 'Share of rows by X · 95% Wilson interval'],
            ['grouped_bar', 'Grouped / Paired Bar Chart'],
            ['line', 'Line Chart'],
            ['histogram', 'Histogram (Numeric Distribution)'],
            ['area','Area · ordered groups'],['lollipop','Lollipop · group comparison'],['box','Box plot · distribution by group'],['donut','Donut · share of total'],
            ['scatter_2d', '2D Scatter Plot'],
            ['scatter_3d', 'Interactive 3D Scatter (Orbit Drag)'],
            ['heatmap', '2D Cross-Tab Heatmap'],
          ].map(([k, lbl]) => h('option', { value: k, selected: cfg.mode === k }, lbl))
        ),
      ]),
      h('div', { class: 'ava-field' }, [
        h('label', { for: 'cb-x' }, '3. X Axis'),
        h(
          'select',
          {
            id: 'cb-x',
            class: 'ava-select',
            onChange: (e) => { cfg.xField = e.target.value; this.renderChartBuilder(container); },
          },
          (scatter?numeric:dataset.fields).map((f) => h('option', { value: f.key, selected: cfg.xField === f.key }, f.label))
        ),
      ]),
      h('div', { class: 'ava-field' }, [
        h('label', { for: 'cb-y' }, '4. Y Axis / Metric'),
        h(
          'select',
          {
            id: 'cb-y',
            class: 'ava-select',
            onChange: (e) => { cfg.yField = e.target.value; this.renderChartBuilder(container); },
          },
          (cfg.mode==='heatmap'?dataset.fields:numeric).map((f) => h('option', { value: f.key, selected: cfg.yField === f.key }, f.label))
        ),
      ]),
      cfg.mode === 'scatter_3d'
        ? h('div', { class: 'ava-field' }, [
            h('label', { for: 'cb-z' }, '5. Z Axis (3D Depth)'),
            h(
              'select',
              {
                id: 'cb-z',
                class: 'ava-select',
                onChange: (e) => { cfg.zField = e.target.value; this.renderChartBuilder(container); },
              },
              (numeric).map((f) => h('option', { value: f.key, selected: cfg.zField === f.key }, f.label))
            ),
          ])
        : null,
      h('div', { class: 'ava-field' }, [
        h('label', { for: 'cb-agg' }, 'Aggregation'),
        h(
          'select',
          {
            id: 'cb-agg',
            class: 'ava-select',
            onChange: (e) => { cfg.agg = e.target.value; this.renderChartBuilder(container); },
          },
          [
            ['count', 'Count of Rows'],
            ['mean', 'Mean of Y'],
            ['median', 'Median of Y'],
            ['sum', 'Sum of Y'],
          ].map(([k, lbl]) => h('option', { value: k, selected: cfg.agg === k }, lbl))
        ),
      ]),
    ]);
    if(cfg.mode==='grouped_bar'){
      if(!dataset.numericFields.includes(cfg.y2Field)||cfg.y2Field===cfg.yField)cfg.y2Field=numeric.find(f=>f.key!==cfg.yField)?.key;
      ctrlCard.append(h('div',{class:'ava-field'},[h('label',{for:'cb-other'},'Second series'),h('select',{class:'ava-select',id:'cb-other',onChange:e=>{cfg.y2Field=e.target.value;this.renderChartBuilder(container)}},numeric.filter(f=>f.key!==cfg.yField).map(f=>h('option',{value:f.key,selected:f.key===cfg.y2Field},f.label)))]))
    }
    layout.appendChild(ctrlCard);

    // Right Chart Stage + Exports + Provenance + Optional AI Bundle
    const stageCard = h('div', { class: 'ava-card' });
    const chartBuild = this.computeChartSeries(dataset, cfg);

    // Export Buttons Toolbar
    stageCard.appendChild(
      h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;' }, [
        h('div', {}, [
          h('strong', { style: 'font-size:14px;' }, dataset.title),
          h('div', { style: 'font-size:11.5px;color:var(--obs-ink-muted);' }, dataset.note),
        ]),
        h('div', { style: 'display:flex;gap:5px;flex-wrap:wrap;' }, [
          h('button', {
            type: 'button',
            class: 'btn btn-xs btn-ghost',
            onClick: () => {
              const svgEl = stageCard.querySelector('svg.ava-exportable-chart');
              if (!svgEl) {
                showToast('Switch to a 2D SVG chart mode or use PNG export for 3D canvas.', 'info');
                return;
              }
              const xml = chartXml(svgEl);
              triggerDownload(xml, `ava-chart-${cfg.family}-${cfg.mode}.svg`, 'image/svg+xml;charset=utf-8');
            },
          }, 'Export SVG'),
          h('button', {
            type: 'button',
            class: 'btn btn-xs btn-ghost',
            onClick: () => this.exportChartAsPng(stageCard, `ava-chart-${cfg.family}-${cfg.mode}.png`),
          }, 'Export PNG'),
          h('button', {
            type: 'button',
            class: 'btn btn-xs btn-ghost',
            onClick: () => triggerDownload(this.rowsToCsv(chartBuild.tableRows), `ava-chart-data-${cfg.family}.csv`, 'text/csv;charset=utf-8'),
          }, 'Export CSV'),
          h('button', {
            type: 'button',
            class: 'btn btn-xs btn-ghost',
            onClick: () => triggerDownload(JSON.stringify({ recipe: cfg, familyMeta: dataset.title, summaryRows: chartBuild.tableRows }, null, 2), `ava-chart-recipe-${cfg.family}.json`),
          }, 'Export JSON Recipe'),
        ]),
      ])
    );

    const exportButtons=stageCard.querySelectorAll('button');
    this.lastChart={title:dataset.title+' · '+cfg.mode,formats:Object.fromEntries(Array.from(exportButtons).filter(b=>cfg.mode!=='scatter_3d'||!b.textContent.includes('SVG')).map(b=>[b.textContent,()=>b.click()]))};
    if(cfg.mode==='scatter_3d')exportButtons[0].remove();
    if(cfg.mode==='grouped_bar')ctrlCard.querySelector('#cb-agg option[value=count]').remove();
    if(scatter || ['box','heatmap','histogram','bar_proportions'].includes(cfg.mode))ctrlCard.querySelector('#cb-agg').closest('.ava-field').remove();
    if(cfg.mode==='grouped_bar')stageCard.append(h('p',{class:'hint-note'},'Left · '+cfg.yField+'   /   Right · '+cfg.y2Field));
    if(scatter)stageCard.append(h('p',{class:'hint-note'},chartBuild.points.length+' points from '+dataset.rows.length+' rows. Overlapping points can represent several records.'));
    ctrlCard.addEventListener('change',()=>{this.selectedMarkProvenance=null},true);
    // Render visual chart
    const chartFrame=h('div',{class:'plot-split'});
    const plot=h('div',{class:'plot-scroll'});
    this.pointFrame=chartFrame;
    plot.append(this.renderVisualChart(chartBuild, dataset, cfg, container));
    chartFrame.append(plot);
    stageCard.append(chartFrame);

    stageCard.appendChild(h('p',{class:'hint-note'},'Select a point to see its value and contributing rows.'));
    // Accessible Data Table
    if (cfg.showTable) {
      stageCard.appendChild(this.buildAccessibleDataTable(chartBuild.tableRows));
    }


    layout.appendChild(stageCard);
    wrap.insertBefore(layout,wrap.children[1]||null);
    container.appendChild(wrap);
  }

  async loadChartFamilyDataset(family) {
    if (family === 'papers_analyzed_95' || family === 'papers_all_211') {
      const cat = await AVADataStore.getPapersCatalog();
      const src = family === 'papers_analyzed_95' ? cat.records.filter((r) => r.in_analyzed_95) : cat.records;
      const rows = src.map((r) => ({
        paper_record_id: r.paper_record_id,
        title: r.title,
        year: r.year || 'Unknown',
        collection: r.collection,
        capability_level: r.capability_level ?? 'Not analyzed (null)',
        readiness_rung: r.readiness_rung ?? 'Not assigned (null)',
        readiness_num: r.readiness_rung ? Number(r.readiness_rung.slice(1)) : null,
        n_modules: r.n_modules,
        n_checks: r.n_checks,
        action_conditioned: r.in_analyzed_95 ? (r.audit.main['dynamics.action_conditioned'] ? 1 : 0) : null,
      }));
      return {
        title: family === 'papers_analyzed_95' ? '95 Capability-Graded Analyzed Records' : 'All 211 Registered KG Records',
        note: family === 'papers_analyzed_95'
          ? 'Denominator = 95 analyzed records. Zero means no qualifying record under main rule.'
          : 'Includes 116 non-analyzed registry records explicitly labeled "Not analyzed (null)".',
        defaultX: 'capability_level',
        defaultY: 'n_modules',
        numericFields: ['n_modules', 'n_checks', 'readiness_num'],
        fields: [
          { key: 'capability_level', label: 'Capability Level' },
          { key: 'readiness_rung', label: 'Readiness Rung' },
          { key: 'collection', label: 'Collection' },
          { key: 'year', label: 'Publication Year' },
          { key: 'n_modules', label: 'Module Count (0–10)' },
          { key: 'n_checks', label: 'Equation Checks Count (0–18)' },
          { key: 'readiness_num', label: 'Readiness Rung Numeric (0–8)' },
        ],
        rows,
      };
    }

    if (family === 'trajectory_600_paired') {
      const raw = await AVADataStore.getTrajectoryRows();
      const rows = raw.map((r) => ({
        seed: Number(r.seed),
        rule_cohort:r.method+" / "+r.cohort,
        method: r.method,
        cohort: r.cohort,
        steps: Number(r.steps),
        paths_with_violation: Number(r.paths_with_violation),
        step_violations: Number(r.step_violations),
      }));
      return {
        title: 'Paired Horizon Benchmark (trajectory_200.csv · 600 Rows)',
        note: '200 seeds × 3 stopping rules sharing 600 test paths per seed. The first 100 fits use seeds 8100–8199. The next 100 use seeds 8200–8299.',
        defaultX: 'method',
        defaultY: 'steps',
        numericFields: ['steps', 'paths_with_violation', 'step_violations', 'seed'],
        fields: [
          { key:'rule_cohort',label:'Rule and cohort' },
          { key: 'method', label: 'Stopping Rule (pointwise / simultaneous / direct)' },
          { key: 'cohort', label: 'Cohort (original / confirmation)' },
          { key: 'steps', label: 'Accepted Stopping Horizon (steps)' },
          { key: 'paths_with_violation', label: 'Violating Test Paths (of 600)' },
          { key: 'step_violations', label: 'Step Violations' },
          { key: 'seed', label: 'Fit Seed (8100–8299)' },
        ],
        rows,
      };
    }

    if (family === 'ca4_module_vs_equation') {
      const raw = await AVADataStore.getAggregateTable('ca4_module_vs_eq.csv');
      const rows = raw.map((r) => ({
        module: r.module,
        equation: r.equation,
        module_k: Number(r.module_records),
        equation_k: Number(r.equation_records),
        holm_p: Number(r.p_holm),
      }));
      return {
        title: 'CA4 Module Precedent vs. Enforcing Equation Compliance (n = 95)',
        note: 'Compares component documentation against enforcing equation-group checks across the 95 analyzed records.',
        defaultX: 'module',
        defaultY: 'module_k',
        defaultY2: 'equation_k',
        numericFields: ['module_k', 'equation_k', 'holm_p'],
        fields: [
          { key: 'module', label: 'Module Slot' },
          { key: 'equation', label: 'Equation Group' },
          { key: 'module_k', label: 'Papers Documenting Module (of 95)' },
          { key: 'equation_k', label: 'Papers Satisfying Equation Group (of 95)' },
        ],
        rows,
      };
    }

    if (family === 'e5_coding_rules') {
      const raw = await AVADataStore.getAggregateTable('e5_coding_rules.csv');
      const rows = raw.map((r) => ({
        feature: r.feature.split('.')[1] || r.feature,
        full_feature: r.feature,
        group: r.group,
        strict_k: Number(r.strict_k),
        main_k: Number(r.main_k),
        lenient_k: Number(r.lenient_k),
      }));
      return {
        title: 'E5 Audit Feature Counts Across Coding Rules (n = 95)',
        note: '20 audit features (2 context + 18 equation checks) under strict, main, and lenient coding rules.',
        defaultX: 'feature',
        defaultY: 'main_k',
        defaultY2: 'lenient_k',
        numericFields: ['strict_k', 'main_k', 'lenient_k'],
        fields: [
          { key: 'feature', label: 'Feature Short Name' },
          { key: 'group', label: 'AVA Pillar Group' },
          { key: 'main_k', label: 'Main Rule Count (of 95)' },
          { key: 'strict_k', label: 'Strict Rule Count (of 95)' },
          { key: 'lenient_k', label: 'Lenient Rule Count (of 95)' },
        ],
        rows,
      };
    }

    if (family === 'e13_seeded_defects') {
      const raw = await AVADataStore.getAggregateTable('e13_seeded_defects.csv');
      const keys = Object.keys(raw[0] || {});
      const varKey = keys[0] || 'variant';
      const rateKey = 'rate';
      const rows = raw.map((r) => ({
        variant: r[varKey],
        target_rate: Number(r[rateKey]), flagged:Number(r.flagged), n:Number(r.n),
        raw: JSON.stringify(r),
      }));
      return {
        title: 'E13 24-Model Panel Seeded-Defect Detection',
        note: 'Model panel unit of inference is the model (24 models, 72 responses/variant), never pooled with human appraisal.',
        defaultX: 'variant',
        defaultY: 'target_rate',
        numericFields: ['target_rate','flagged','n'],
        fields: [
          { key: 'variant', label: 'Seeded Architecture Variant' },
          { key: 'target_rate', label: `Detection Metric (${rateKey})` },
        ],
        rows,
      };
    }

    // simulation_e1
    const sim = await AVADataStore.getSimulationBenchmarks();
    const rows = sim.E1_hidden_factor_confounding.rows.map((r) => ({
      eta_method: `η=${r.eta} · ${r.method.split(',')[0]}`,
      eta: r.eta,
      method: r.method,
      mean_estimate: r.mean,
      bias: r.bias,
    }));
    return {
      title: 'E1 Hidden-Factor Confounding Replication (Synthetic Benchmark)',
      note: 'True interventional effect is -1.095; associational contrast reverses sign for all η >= 0.',
      defaultX: 'eta_method',
      defaultY: 'mean_estimate',
      numericFields: ['eta', 'mean_estimate', 'bias'],
      fields: [
        { key: 'eta_method', label: 'Confounding η & Estimator' },
        { key: 'mean_estimate', label: 'Estimated Effect (True = -1.095)' },
        { key: 'bias', label: 'Estimation Bias' },
      ],
      rows,
    };
  }

  computeChartSeries(dataset, cfg) {
    const valid=v=>v!=null&&v!==''&&Number.isFinite(Number(v));
    const axes=cfg.mode==='grouped_bar'?[cfg.yField,cfg.y2Field]:cfg.mode==='scatter_3d'?[cfg.xField,cfg.yField,cfg.zField]:cfg.mode==='scatter_2d'?[cfg.xField,cfg.yField]:cfg.mode==='heatmap'||(cfg.agg==='count'&& !['box','histogram'].includes(cfg.mode))?[]:[cfg.yField];
    const rows=dataset.rows.filter(r=>axes.every(k=>valid(r[k])));

    if (cfg.mode === 'scatter_2d' || cfg.mode === 'scatter_3d') {
      const pts = rows.map((r, idx) => ({
        x: Number(r[cfg.xField]),
        y: Number(r[cfg.yField]) || 0,
        z: Number(r[cfg.zField]) || 0,
        label: r.paper_record_id ? `[${r.paper_record_id}] ${r.title?.slice(0, 42)}` : `${r[cfg.xField]}`,
        paperIds: r.paper_record_id ? [r.paper_record_id] : [],
        raw: r,
      }));
      return { kind: cfg.mode, points: pts, tableRows: rows };
    }

    if (cfg.mode === 'heatmap') {
      const xVals = [...new Set(rows.map((r) => String(r[cfg.xField])))].sort();
      const yVals = [...new Set(rows.map((r) => String(r[cfg.yField])))].sort();
      const cells = [];
      let maxV = 1;
      const tableRows = [];
      for (const yv of yVals) {
        for (const xv of xVals) {
          const matching = rows.filter((r) => String(r[cfg.xField]) === xv && String(r[cfg.yField]) === yv);
          const v = matching.length;
          if (v > maxV) maxV = v;
          cells.push({
            x: xv,
            y: yv,
            value: v,
            records: matching, paperIds: matching.map((m) => m.paper_record_id).filter(Boolean),
          });
          tableRows.push({ [cfg.yField]: yv, [cfg.xField]: xv, count: v });
        }
      }
      return { kind: 'heatmap', xVals, yVals, cells, maxV, tableRows };
    }

    if (cfg.mode === 'histogram') {
      const nums = rows.map((r) => Number(r[cfg.yField])).filter((n) => Number.isFinite(n));
      const minV = Math.min(...nums);
      const maxV = Math.max(...nums,minV+0.0001);
      const bins = 8;
      const span = (maxV - minV || 1) / bins;
      const bars = Array.from({ length: bins }, (_, b) => {
        const lo = minV + b * span;
        const hi = lo + span;
        const matching = rows.filter((r) => {
          const v = Number(r[cfg.yField]);
          return b === bins - 1 ? v >= lo && v <= hi : v >= lo && v < hi;
        });
        return {
          label: `${lo.toFixed(1)}–${hi.toFixed(1)}`,
          value: matching.length,
          records: matching, paperIds: matching.map((m) => m.paper_record_id).filter(Boolean),
        };
      });
      return {
        kind: 'bars',
        bars,
        tableRows: bars.map((b) => ({ bin: b.label, count: b.value })),
      };
    }

    // Group by X category
    const groups = new Map();
    for (const r of rows) {
      const k = String(r[cfg.xField]);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(r);
    }

    const aggNums = (arr, mode) => {
      if (!arr.length) return 0;
      if (mode === 'sum') return arr.reduce((a, b) => a + b, 0);
      if (mode === 'median') {
        const s = [...arr].sort((a, b) => a - b);
        const mid = Math.floor(s.length / 2);
        return s.length % 2 ? s[mid] : 0.5 * (s[mid - 1] + s[mid]);
      }
      return arr.reduce((a, b) => a + b, 0) / arr.length;
    };

    const bars = [];
    for (const [k, grp] of [...groups].sort(([a],[b])=>a.localeCompare(b,'en',{numeric:true}))) {
      const yNums=grp.map(r=>r[cfg.yField]).filter(valid).map(Number).sort((a,b)=>a-b);
      const stats=[0,.25,.5,.75,1].map(q=>{const i=q*(yNums.length-1),a=Math.floor(i);return yNums[a]+(yNums[Math.ceil(i)]-yNums[a])*(i-a)});
      const useDirectMetric =
        cfg.mode==='grouped_bar' ||
        cfg.agg !== 'count';
      const val = cfg.mode==='bar_proportions'?grp.length:useDirectMetric && yNums.length ? aggNums(yNums, cfg.agg==='count'?'mean':cfg.agg) : grp.length;
      const val2 =
        cfg.mode === 'grouped_bar' && cfg.y2Field && grp[0]?.[cfg.y2Field] !== undefined
          ? aggNums(grp.map(r=>r[cfg.y2Field]).filter(valid).map(Number), cfg.agg==='count'?'mean':cfg.agg)
          : null;

      let ci = null;
      if (cfg.mode === 'bar_proportions') {
        const denom = rows.length;
        ci = wilson95(Math.round(val), denom);
      }

      bars.push({
        label: k,
        value: cfg.mode==="donut"||cfg.mode==="area"||cfg.mode==="lollipop" ? (cfg.agg==="count"?grp.length:val):val, stats,
        value2: val2,
        ci,
        records: grp, paperIds: grp.map((r) => r.paper_record_id).filter(Boolean),
        detail: `${grp.length} row(s) in "${k}"`,
      });
    }

    return {
      kind: cfg.mode,
      bars,
      tableRows: bars.map((b) => ({
        [cfg.xField]: b.label,
        ...(cfg.mode==='box'?Object.fromEntries(['min','q1','median','q3','max'].map((n,i)=>[n,b.stats[i]])):{[cfg.xField===cfg.yField?'value':cfg.yField]:Number(b.value.toFixed(3))}),
        ...(b.value2 !== null ? { [cfg.y2Field]: Number(b.value2.toFixed(3)) } : {}),
        ...(b.ci ? { wilson_95_low: Number(b.ci.low.toFixed(4)), wilson_95_high: Number(b.ci.high.toFixed(4)) } : {}),
      })),
    };
  }

  inspectDatum(cfg) {
    const point=this.selectedMarkProvenance;
    this.selectedMarkProvenance=null;
    const rows=(point.records||[]).filter(Boolean);
    const metric=cfg.agg==='count'?'Count':cfg.agg+' '+cfg.yField;
    const ordered=rows.map(row=>Object.fromEntries([...new Set([cfg.xField,cfg.yField,cfg.zField,'seed','method','paper_record_id',...Object.keys(row)])].filter(k=>k in row).map(k=>[k,row[k]])));
    this.pointFrame.querySelector('.datum')?.remove();
    const dialog=h('aside',{class:'lab point-panel datum','aria-label':'Chart data'},[
      h('div',{class:'row'},[
        h('h2',{},cfg.xField.replaceAll('_',' ')+' · '+point.label),
        h('button',{type:'button',onClick:()=>dialog.remove()},'Close')
      ]),
      h('strong',{},(cfg.mode==='box'?'Min / Q1 / median / Q3 / max':cfg.mode.startsWith('scatter')?'Coordinates':cfg.mode==='heatmap'||cfg.mode==='histogram'?'Count':metric.replaceAll('_',' '))+' · '+point.valueLabel),
      h('p',{},this.lastChart.title),
      h('p',{},rows.length+' contributing rows · '+cfg.xField+' / '+cfg.yField),
      this.buildAccessibleDataTable(ordered,ordered.length)
    ]);
    if(rows.length)dialog.append(h('button',{type:'button',onClick:()=>triggerDownload(this.rowsToCsv(rows),'ava-point.csv','text/csv;charset=utf-8')},'Download these rows'));
    this.pointFrame.append(dialog)
  }

  renderVisualChart(chartBuild, dataset, cfg, container) {
    if(['area','lollipop','box','donut'].includes(cfg.mode))return drawGroups(chartBuild,cfg,(b,value)=>{this.selectedMarkProvenance={label:b.label,valueLabel:String(value),records:b.records,paperIds:b.paperIds};this.inspectDatum(cfg)});
    if (chartBuild.kind === 'scatter_3d') {
      return this.render3DScatterCanvas(chartBuild.points, cfg, container);
    }

    const W = 760;
    const H = 330;
    const padL = 56;
    const padR = 24;
    const padT = 24;
    const padB = 78;

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('class', 'ava-exportable-chart');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', `${dataset.title} (${cfg.mode})`);
    svg.setAttribute('style', 'width:100%;height:auto;border:1px solid var(--obs-border);border-radius:7px;background:var(--obs-surface-1);');

    const svgEl = (name, attrs = {}) => {
      const node = document.createElementNS('http://www.w3.org/2000/svg', name);
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
      return node;
    };

    if (chartBuild.kind === 'heatmap') {
      const { xVals, yVals, cells, maxV } = chartBuild;
      const cw = (W - padL - padR) / Math.max(1, xVals.length);
      const ch = (H - padT - padB) / Math.max(1, yVals.length);
      cells.forEach((cell) => {
        const xi = xVals.indexOf(cell.x);
        const yi = yVals.indexOf(cell.y);
        const x = padL + xi * cw;
        const y = padT + yi * ch;
        const alpha = cell.value === 0 ? 0.04 : 0.12 + 0.4 * (cell.value / maxV);
        const rect = svgEl('rect', {
          x: x + 1,
          y: y + 1,
          width: Math.max(4, cw - 2),
          height: Math.max(4, ch - 2),
          rx: 3,
          fill: 'var(--obs-accent)', 'fill-opacity':alpha.toFixed(2),
          stroke: '#8CA1BF',
          'stroke-width': '0.8',
          style: 'cursor:pointer;',
        });
        rect.addEventListener('click', () => {
          this.selectedMarkProvenance = {
            label: `${cell.y} × ${cell.x}`,
            valueLabel: `${cell.value} record(s)`,
            records:cell.records, paperIds: cell.paperIds,
          };
          this.inspectDatum(cfg);
        });
        svg.appendChild(rect);
        const txt = svgEl('text', {
          x: x + cw / 2,
          y: y + ch / 2 + 4,
          'text-anchor': 'middle',
          'font-size': '10.5',
          fill: 'currentColor',
        });
        txt.style.pointerEvents='none';
        txt.textContent = String(cell.value);
        svg.appendChild(txt);
      });
      xVals.forEach((xv, i) => {
        const t = svgEl('text', { x: padL + (i + 0.5) * cw, y: H - padB + 18, 'text-anchor': 'middle', 'font-size': '10', fill: 'currentColor' });
        t.textContent = xv.slice(0, 12);
        svg.appendChild(t);
      });
      yVals.forEach((yv, i) => {
        const t = svgEl('text', { x: padL - 6, y: padT + (i + 0.5) * ch + 4, 'text-anchor': 'end', 'font-size': '10', fill: 'currentColor' });
        t.textContent = yv.slice(0, 10);
        svg.appendChild(t);
      });
      return svg;
    }

    if (chartBuild.kind === 'scatter_2d') {
      const pts = chartBuild.points;
      const xs = pts.map((p) => p.x);
      const ys = pts.map((p) => p.y);
      const minX = Math.min(...xs, 0);
      const maxX = Math.max(...xs, 1);
      const minY = Math.min(...ys, 0);
      const maxY = Math.max(...ys, 1);
      const xPos = (v) => padL + ((v - minX) / (maxX - minX || 1)) * (W - padL - padR);
      const yPos = (v) => H - padB - ((v - minY) / (maxY - minY || 1)) * (H - padT - padB);

      svg.appendChild(svgEl('line', { x1: padL, y1: H - padB, x2: W - padR, y2: H - padB, stroke: '#8CA1BF' }));
      svg.appendChild(svgEl('line', { x1: padL, y1: padT, x2: padL, y2: H - padB, stroke: '#8CA1BF' }));

      const tickText=(x,y,t,anchor='middle')=>{const label=svgEl('text',{x,y,'font-size':11,fill:'currentColor','text-anchor':anchor});label.textContent=t;svg.appendChild(label)};
      for(let i=0;i<=4;i++){
        const x=minX+(maxX-minX)*i/4,y=minY+(maxY-minY)*i/4;
        tickText(xPos(x),H-padB+18,+x.toPrecision(4));tickText(padL-7,yPos(y)+3,+y.toPrecision(4),'end')
      }
      tickText(W/2,H-20,'X · '+cfg.xField+'   /   Y · '+cfg.yField);
      pts.forEach((pt, idx) => {
        // Gentle deterministic jitter so overlapping integer points stay individually clickable
        const jx = ((idx % 5) - 2) * 1.6;
        const jy = ((Math.floor(idx / 5) % 5) - 2) * 1.6;
        const c = svgEl('circle', {
          cx: xPos(pt.x) + jx,
          cy: yPos(pt.y) + jy,
          r: '4.8',
          fill: 'var(--obs-accent)',
          opacity: '0.78',
          stroke: '#FFFFFF',
          'stroke-width': '1',
          style: 'cursor:pointer;',
        });
        c.addEventListener('click', () => {
          this.selectedMarkProvenance = {
            label: pt.label,
            valueLabel: `${cfg.xField}=${pt.x}, ${cfg.yField}=${pt.y}`,
            records:[pt.raw], paperIds: pt.paperIds,
          };
          this.inspectDatum(cfg);
        });
        svg.appendChild(c);
      });
      return svg;
    }

    // Bars, Proportions + Wilson CI, Grouped Bars, or Line
    const bars = chartBuild.bars || [];
    const vals = bars.flatMap((b) =>
      b.ci ? [b.ci.high * 100] : [b.value, b.value2 ?? 0]
    );
    const minVal = Math.min(0, ...vals);
    const maxVal = Math.max(1, ...vals) * 1.08;
    const yAt = (v) => H - padB - ((v - minVal) / (maxVal - minVal || 1)) * (H - padT - padB);
    const yZero = yAt(0);
    const slotW = (W - padL - padR) / Math.max(1, bars.length);

    svg.appendChild(svgEl('line', { x1: padL, y1: yZero, x2: W - padR, y2: yZero, stroke: '#8CA1BF', 'stroke-width': '1.2' }));

    for(let i=0;i<=4;i++){
      const val=minVal+(maxVal-minVal)*i/4;
      const tick=svgEl('text',{x:padL-6,y:yAt(val)+4,'font-size':11,'text-anchor':'end',fill:'currentColor'});
      tick.textContent=Number(val.toPrecision(3))+(cfg.mode==='bar_proportions'?'%':'');svg.append(tick);
    }
    if (chartBuild.kind === 'line') {
      const ptsStr = bars
        .map((b, i) => `${(padL + (i + 0.5) * slotW).toFixed(1)},${yAt(b.value).toFixed(1)}`)
        .join(' ');
      svg.appendChild(svgEl('polyline', { points: ptsStr, fill: 'none', stroke: 'var(--obs-accent)', 'stroke-width': '2.4' }));
    }

    bars.forEach((b, i) => {
      const cx = padL + (i + 0.5) * slotW;
      const bw = Math.max(6, Math.min(34, slotW * (b.value2 !== null ? 0.36 : 0.62)));
      const plotVal = b.ci ? b.ci.estimate * 100 : b.value;
      const yTop = Math.min(yZero, yAt(plotVal));
      const bh = Math.max(2, Math.abs(yAt(plotVal) - yZero));

      if (chartBuild.kind !== 'line') {
        const r1 = svgEl('rect', {
          x: b.value2 !== null ? cx - bw - 1 : cx - bw / 2,
          y: yTop,
          width: bw,
          height: bh,
          rx: '3',
          fill: 'var(--obs-accent)',
          style: 'cursor:pointer;',
        });
        r1.addEventListener('click', () => {
          this.selectedMarkProvenance = {
            label: b.label,
            valueLabel: b.ci ? `${(b.ci.estimate * 100).toFixed(1)}% (95% CI [${(b.ci.low * 100).toFixed(1)}%, ${(b.ci.high * 100).toFixed(1)}%])` : String(Number(b.value.toFixed(2))),
            records:b.records, paperIds: b.paperIds,
            detail: b.detail,
          };
          this.inspectDatum(cfg);
        });
        svg.appendChild(r1);

        if (b.value2 !== null) {
          const y2Top = Math.min(yZero, yAt(b.value2));
          const bh2 = Math.max(2, Math.abs(yAt(b.value2) - yZero));
          const r2 = svgEl('rect', {
            x: cx + 1,
            y: y2Top,
            width: bw,
            height: bh2,
            rx: '3',
            fill: '#B5411C',
            style: 'cursor:pointer;',
          });
          r2.addEventListener('click', () => {
            this.selectedMarkProvenance = {
              label: `${b.label} (${cfg.y2Field})`,
              valueLabel: String(Number(b.value2.toFixed(2))),
              records:b.records, paperIds: b.paperIds,
              detail: b.detail,
            };
            this.inspectDatum(cfg);
          });
          svg.appendChild(r2);
        }

        // 95% Wilson CI whiskers
        if (b.ci) {
          const yLo = yAt(b.ci.low * 100);
          const yHi = yAt(b.ci.high * 100);
          svg.appendChild(svgEl('line', { x1: cx, y1: yHi, x2: cx, y2: yLo, stroke: '#B5411C', 'stroke-width': '1.8' }));
          svg.appendChild(svgEl('line', { x1: cx - 4, y1: yHi, x2: cx + 4, y2: yHi, stroke: '#B5411C', 'stroke-width': '1.8' }));
          svg.appendChild(svgEl('line', { x1: cx - 4, y1: yLo, x2: cx + 4, y2: yLo, stroke: '#B5411C', 'stroke-width': '1.8' }));
        }
      } else {
        const dot = svgEl('circle', { cx, cy: yAt(plotVal), r: '4.5', fill: '#B5411C', style: 'cursor:pointer;' });
        dot.addEventListener('click', () => {
          this.selectedMarkProvenance = { label: b.label, valueLabel: String(b.value), records:b.records, paperIds: b.paperIds, detail: b.detail };
          this.inspectDatum(cfg);
        });
        svg.appendChild(dot);
      }

      const lbl = svgEl('text', {
        x: cx,
        y: H - padB + 14,
        'text-anchor': bars.length > 10 ? 'end' : 'middle',
        transform: bars.length > 10 ? `rotate(-32 ${cx} ${H - padB + 14})` : '',
        'font-size': '10',
        fill: 'currentColor',
      });
      lbl.textContent = b.label.slice(0, 18);
      svg.appendChild(lbl);
    });

    return svg;
  }

  render3DScatterCanvas(points, cfg, container) {
    const canvas = h('canvas', {
      width: '760',
      height: '360',
      tabindex: '0',
      class: 'ava-exportable-canvas',
      'aria-label': 'Interactive 3D Scatter Plot (drag or use arrow keys to rotate)',
      style: 'width:100%;height:auto;border:1px solid var(--obs-border);border-radius:7px;background:var(--obs-surface-1);cursor:grab;',
    });

    const minMax = arr => {const lo=Math.min(...arr),hi=Math.max(...arr);return arr.length?[lo,hi===lo?lo+1:hi]:[0,1]};
    const [minX, maxX] = minMax(points.map((p) => p.x));
    const [minY, maxY] = minMax(points.map((p) => p.y));
    const [minZ, maxZ] = minMax(points.map((p) => p.z));

    let projected = [];
    const draw = () => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const W = canvas.width;
      const H = canvas.height;
      ctx.clearRect(0, 0, W, H);
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

      const cy = Math.cos(this.rot3d.yaw);
      const sy = Math.sin(this.rot3d.yaw);
      const cp = Math.cos(this.rot3d.pitch);
      const sp = Math.sin(this.rot3d.pitch);

      const project = (nx, ny, nz) => {
        const x1 = nx * cy - nz * sy;
        const z1 = nx * sy + nz * cy;
        const y2 = ny * cp - z1 * sp;
        const z2 = ny * sp + z1 * cp;
        const persp = 2.6 / (3.4 + z2);
        return {
          sx: W * 0.5 + x1 * 164 * persp,
          sy: H * 0.5 - y2 * 98 * persp,
          depth: z2,
        };
      };

      // Draw 3D bounding axes from (-1,-1,-1)
      ctx.strokeStyle = isDark ? '#4B638E' : '#94A3B8';
      ctx.lineWidth = 1.3;
      const origin = project(-1, -1, -1);
      const axX = project(1, -1, -1);
      const axY = project(-1, 1, -1);
      const axZ = project(-1, -1, 1);
      for (const [end, name] of [[axX, `X: ${cfg.xField}`], [axY, `Y: ${cfg.yField}`], [axZ, `Z: ${cfg.zField}`]]) {
        ctx.beginPath();
        ctx.moveTo(origin.sx, origin.sy);
        ctx.lineTo(end.sx, end.sy);
        ctx.stroke();
        ctx.fillStyle = isDark ? '#CBD5E1' : '#334155';
        ctx.font = '11px ui-monospace, monospace';
        ctx.fillText(name, Math.max(6,Math.min(W-ctx.measureText(name).width-8,end.sx+4)),Math.min(H-8,Math.max(16,end.sy+4)));
      }

      ctx.fillText('X '+minX+'…'+maxX+'    Y '+minY+'…'+maxY+'    Z '+minZ+'…'+maxZ,14,16);
      projected = points.map((p) => {
        const nx = ((p.x - minX) / (maxX - minX || 1)) * 2 - 1;
        const ny = ((p.y - minY) / (maxY - minY || 1)) * 2 - 1;
        const nz = ((p.z - minZ) / (maxZ - minZ || 1)) * 2 - 1;
        return { ...p, ...project(nx, ny, nz) };
      });
      projected.sort((a, b) => b.depth - a.depth);

      for (const pt of projected) {
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, 5.2, 0, Math.PI * 2);
        ctx.fillStyle = isDark ? '#74B6FF' : '#1E4D8C';
        ctx.fill();
        ctx.strokeStyle = isDark ? '#0B101B' : '#FFFFFF';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
    };

    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    canvas.addEventListener('pointerdown', (e) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    });
    window.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      this.rot3d.yaw += (e.clientX - lastX) * 0.01;
      this.rot3d.pitch = Math.max(-1.2, Math.min(1.2, this.rot3d.pitch + (e.clientY - lastY) * 0.01));
      lastX = e.clientX;
      lastY = e.clientY;
      draw();
    });
    window.addEventListener('pointerup', () => { dragging = false; });

    canvas.addEventListener('click', (e) => {
      const rect = canvas.getBoundingClientRect();
      const mx = ((e.clientX - rect.left) / rect.width) * canvas.width;
      const my = ((e.clientY - rect.top) / rect.height) * canvas.height;
      let hit = null;
      let best = 14;
      for (const pt of projected) {
        const d = Math.hypot(pt.sx - mx, pt.sy - my);
        if (d < best) {
          best = d;
          hit = pt;
        }
      }
      if (hit) {
        this.selectedMarkProvenance = {
          label: hit.label,
          valueLabel: `${cfg.xField}=${hit.x}, ${cfg.yField}=${hit.y}, ${cfg.zField}=${hit.z}`,
          records:[hit.raw], paperIds: hit.paperIds,
        };
        this.inspectDatum(cfg);
      }
    });

    canvas.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); this.rot3d.yaw -= 0.1; draw(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); this.rot3d.yaw += 0.1; draw(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); this.rot3d.pitch = Math.min(1.2, this.rot3d.pitch + 0.08); draw(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); this.rot3d.pitch = Math.max(-1.2, this.rot3d.pitch - 0.08); draw(); }
    });

    canvas.addEventListener('themechange',draw);
    requestAnimationFrame(draw);
    return canvas;
  }

  exportChartAsPng(stageCard, filename) {
    const canvas3d = stageCard.querySelector('canvas.ava-exportable-canvas');
    if (canvas3d) {
      canvas3d.toBlob((blob) => {
        if (blob) triggerDownload(blob, filename, 'image/png');
      });
      return;
    }
    const svgEl = stageCard.querySelector('svg.ava-exportable-chart');
    if (!svgEl) return;
    const xml = chartXml(svgEl);
    const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = 1520;
      c.height = Math.round(c.width * svgEl.viewBox.baseVal.height / svgEl.viewBox.baseVal.width);
      const ctx = c.getContext('2d');
      ctx.fillStyle = document.documentElement.getAttribute('data-theme') === 'dark' ? '#101827' : '#FCFBF8';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob((blob) => {
        if (blob) triggerDownload(blob, filename, 'image/png');
      });
    };
    img.src = url;
  }

  rowsToCsv(rows) {
    if (!rows || !rows.length) return '';
    const keys = Object.keys(rows[0]);
    const esc = (v) => {
      if (v === null || v === undefined) return '';
      const s = String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    return [keys.join(','), ...rows.map((r) => keys.map((k) => esc(r[k])).join(','))].join('\n');
  }

  buildAccessibleDataTable(rows,limit=100) {
    if (!rows || !rows.length) return h('p', {}, 'No rows.');
    const keys = Object.keys(rows[0]);
    return h('div', { class: 'ava-table-wrap', style: 'margin-top:14px;max-height:280px;' }, [
      h('table', { class: 'ava-table tabular-num' }, [
        h('thead', {}, [h('tr', {}, keys.map((k) => h('th', {}, k)))]),
        h('tbody', {}, rows.slice(0, limit).map((r) => h('tr', {}, keys.map((k) => h('td', {}, r[k] === null ? 'null' : String(r[k])))))),
      ]),
    ]);
  }

}
