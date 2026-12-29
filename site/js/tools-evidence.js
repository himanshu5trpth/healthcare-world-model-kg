/**
 * Evidence Destination Tools (`site/js/tools-evidence.js`):
 *   - Tool 7: Claim-to-Evidence Explorer (starts on live-verified 60/95 split + inverse Paper -> Claims lookup)
 *   - Tool 6: Paper Comparison Matrix (compare 2–5 papers with quotes & preserved unknowns/nulls)
 *   - Tool 5: Bring Your Own Paper (100% local browser PDF extractor + manual quotes + opt-in disclosed DOI/arXiv lookup + isolated provisional workspace)
 */

import {
  AVADataStore,
  loadByopWorkspace,
  saveByopEntry,
  deleteByopEntry,
} from './data-store.js';
import {
  extractPdfLocally,
  buildProvisionalAssessment,
} from './pdf-local-extract.js';
import {
  h,
  clearChildren,
  copyWithMorph,
  triggerDownload,
  createEpistemicBadge,
  createLocateInGraphButton,
  showToast,
} from './ui-utils.js';

const COMPARISON_PRESETS = [
  {
    id: 'fulltext_causal_quartet',
    label: 'Full-Text Causal Assumptions Quartet (A12, A13, B075, B080)',
    ids: ['A12', 'A13', 'B075', 'B080'],
  },
  {
    id: 'l4_planners_vs_readiness',
    label: 'L4 World Model Planners vs. Readiness (A01, A02, A04, B010)',
    ids: ['A01', 'A02', 'A04', 'B010'],
  },
  {
    id: 'edge_cases_provenance',
    label: 'Provenance & Boundary Cases (021, 059, A20 [OCR], 001 [Unanalyzed])',
    ids: ['021', '059', 'A20', '001'],
  },
];

export class EvidenceToolsView {
  constructor({ onLocateInGraph, onOpenPaperModal, onAnnounce }) {
    this.onLocateInGraph = onLocateInGraph;
    this.onOpenPaperModal = onOpenPaperModal;
    this.onAnnounce = onAnnounce;

    // Claim Explorer state (starts on C01: 60/95 action-conditioned transitions)
    this.selectedClaimId = 'C01_action_conditioned';
    this.claimTabMode = 'claim_to_papers'; // 'claim_to_papers' | 'paper_to_claims'
    this.inversePaperId = '059';
    this.inspectedRecordId = null;

    // Paper Comparison state (2–5 papers)
    this.compareIds = ['059', 'A02', 'A12', 'B010'];
    this.compareRule = 'main';

    // Bring Your Own Paper state
    this.activeByopDraft = this.createBlankByopDraft();
    this.networkConsentChecked = false;
  }

  createBlankByopDraft() {
    return {
      localId: `byop-${Date.now().toString(36)}`,
      title: '',
      year: new Date().getFullYear().toString(),
      doiOrArxiv: '',
      capabilityLevel: 'unassessed',
      readinessRung: 'unassessed',
      extractionSummary: null,
      modules: Object.fromEntries(
        ['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7', 'M8', 'M9', 'M10'].map((m) => [m, 'unassessed'])
      ),
      checks: {
        'dynamics.action_conditioned': 'unassessed',
        'rollout.multistep': 'unassessed',
        'data.availability_time': 'unassessed',
        'action.support': 'unassessed',
        'rollout.effective_horizon': 'unassessed',
        'evaluation.E5': 'unassessed',
        'causal.identification': 'unassessed',
        'safety.abstention': 'unassessed',
      },
      manualQuotes: [],
      uncertaintyNotes: '',
    };
  }

  selectClaim(claimId) {
    this.selectedClaimId = claimId;
    this.claimTabMode = 'claim_to_papers';
  }

  // =========================================================================
  // TOOL 7: Claim-to-Evidence Explorer
  // =========================================================================

  async renderClaimExplorer(container) {
    clearChildren(container);
    const loading = h('div', { class: 'ava-card' }, 'Verifying record-level numerators, denominators, and 116 exclusions from papers_catalog.json…');
    container.appendChild(loading);

    const { catalog, verification } = await AVADataStore.getVerifiedClaimsBundle();
    clearChildren(container);

    const recordMap = new Map((catalog.records || []).map((r) => [r.paper_record_id, r]));
    const claims = verification.claims || [];
    const activeClaim = claims.find((c) => c.claim_id === this.selectedClaimId) || claims[0];
    this.selectedClaimId = activeClaim.claim_id;

    const wrap = h('div', { class: 'ava-container' });

    // Header + Live Record Verification Banner
    wrap.appendChild(
      h('div', { class: 'ava-sec-header' }, [
        h('div', {}, [
          h('div', { class: 'ava-sec-kicker' }, 'Tool 7 · Claim-to-Evidence Traceability & Inverse Paper Audit'),
          h('h2', { class: 'ava-sec-title' }, 'Every Headline Claim Traced to Numerators, Denominators & Exclusions'),
          h(
            'p',
            { class: 'ava-sec-lead' },
            'Inspect any empirical finding, synthetic benchmark, post hoc follow-up, author synthesis, or proposed requirement—or flip the direction to inspect every claim a specific paper enters and why.'
          ),
        ]),
        h('div', { style: 'display:flex;flex-direction:column;gap:6px;align-items:flex-end;' }, [
          h(
            'span',
            { class: `ep-badge ${verification.allPassed ? 'ep-badge-observed' : 'ep-badge-proposed'}` },
            verification.allPassed
              ? `✓ Live Record Audit Passed: ${verification.counts.actionConditionedMain}/${verification.counts.analyzed} Action-Conditioned (${verification.counts.excluded} Excluded of ${verification.counts.registered})`
              : 'Record Verification Warning'
          ),
          h('div', { class: 'depth-tier-bar', role: 'tablist', 'aria-label': 'Traceability direction' }, [
            h(
              'button',
              {
                type: 'button',
                role: 'tab',
                'aria-selected': String(this.claimTabMode === 'claim_to_papers'),
                class: `depth-tier-btn ${this.claimTabMode === 'claim_to_papers' ? 'active' : ''}`,
                onClick: () => {
                  this.claimTabMode = 'claim_to_papers';
                  this.renderClaimExplorer(container);
                },
              },
              'Claim → Evidence & IDs'
            ),
            h(
              'button',
              {
                type: 'button',
                role: 'tab',
                'aria-selected': String(this.claimTabMode === 'paper_to_claims'),
                class: `depth-tier-btn ${this.claimTabMode === 'paper_to_claims' ? 'active' : ''}`,
                onClick: () => {
                  this.claimTabMode = 'paper_to_claims';
                  this.renderClaimExplorer(container);
                },
              },
              'Inverse: Paper → Claims'
            ),
          ]),
        ]),
      ])
    );

    if (this.claimTabMode === 'paper_to_claims') {
      wrap.appendChild(this.buildInversePaperClaimsView(catalog, claims, recordMap, container));
      container.appendChild(wrap);
      return;
    }

    const layout = h('div', { class: 'ava-sidebar-layout' });

    // Left: All 16 Claims Selector List
    const listCard = h('aside', { class: 'ava-card', style: 'padding:10px;' }, [
      h('div', { style: 'font-size:11.5px;font-weight:700;color:var(--obs-ink-secondary);padding:4px 6px 8px;' }, `Select Headline Claim (${claims.length})`),
    ]);

    for (const cl of claims) {
      const isAct = cl.claim_id === activeClaim.claim_id;
      const ratioTxt =
        cl.numerator !== null && cl.denominator !== null
          ? `${cl.numerator}/${cl.denominator}`
          : cl.epistemic_kind === 'proposed_requirement'
          ? 'Spec'
          : cl.denominator === 3
          ? 'n=3 forms'
          : 'Panel/Sim';
      listCard.appendChild(
        h(
          'button',
          {
            type: 'button',
            class: 'dock-tool-btn',
            style: `width:100%;margin-bottom:5px;padding:8px 10px;flex-direction:column;align-items:flex-start;${
              isAct ? 'border-color:var(--obs-accent);background:var(--obs-accent-soft);' : ''
            }`,
            onClick: () => {
              this.selectedClaimId = cl.claim_id;
              this.inspectedRecordId = null;
              this.renderClaimExplorer(container);
            },
          },
          [
            h('div', { style: 'display:flex;justify-content:space-between;width:100%;gap:6px;align-items:center;' }, [
              h('span', { class: 'dock-tool-num' }, `#${cl.order} · ${ratioTxt}`),
              h('span', { style: 'font-family:var(--font-mono);font-size:10px;color:var(--obs-ink-muted);' }, cl.epistemic_kind.replace(/_/g, ' ')),
            ]),
            h('span', { style: 'font-size:12px;font-weight:600;line-height:1.35;margin-top:2px;' }, cl.headline),
          ]
        )
      );
    }
    layout.appendChild(listCard);

    // Right: Selected Claim Evidence Dossier
    const detail = h('div', { class: 'ava-card' });
    detail.appendChild(
      h('div', { style: 'display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;margin-bottom:10px;' }, [
        h('div', { style: 'display:flex;gap:8px;align-items:center;flex-wrap:wrap;' }, [
          createEpistemicBadge(activeClaim.epistemic_kind),
          h('code', {}, activeClaim.claim_id),
          activeClaim.liveVerification?.verifiedFromRecords === true
            ? h('span', { class: 'ep-badge ep-badge-observed' }, '✓ Verified from 211 Record Annotations')
            : null,
        ]),
        h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;' }, [
          (activeClaim.graph_targets || []).length > 0
            ? createLocateInGraphButton({
                targetId: activeClaim.graph_targets[0],
                label: `Locate ${activeClaim.graph_targets[0]} in graph`,
                reason: `Headline claim ${activeClaim.claim_id}: ${activeClaim.headline}`,
                manuscriptSection: activeClaim.manuscript?.section || '',
                onLocate: this.onLocateInGraph,
              })
            : createLocateInGraphButton({
                targetId: null,
                manuscriptSection: activeClaim.manuscript?.section || 'AVA-v10',
                reason: `${activeClaim.headline} (${activeClaim.epistemic_kind.replace(/_/g, ' ')})`,
                label: 'Manuscript provenance',
                onLocate: this.onLocateInGraph,
              }),
        ]),
      ])
    );

    detail.appendChild(h('h3', { style: 'margin:0 0 8px;font-family:var(--font-display);font-size:20px;' }, activeClaim.headline));
    detail.appendChild(h('p', { style: 'margin:0 0 14px;font-size:13.5px;color:var(--obs-ink-secondary);' }, activeClaim.statement));

    // Stat summary boxes
    const statRow = h('div', { class: 'ava-stat-row' });
    statRow.appendChild(
      h('div', { class: 'ava-stat-box' }, [
        h('div', { class: 'ava-stat-label' }, 'Numerator / Denominator'),
        h(
          'div',
          { class: 'ava-stat-value' },
          activeClaim.numerator !== null && activeClaim.denominator !== null
            ? `${activeClaim.numerator} / ${activeClaim.denominator}`
            : activeClaim.denominator
            ? `n = ${activeClaim.denominator}`
            : 'Specification'
        ),
        h(
          'div',
          { class: 'ava-stat-note' },
          activeClaim.numerator === 0 && activeClaim.denominator === 95
            ? '0 = No qualifying records in this corpus'
            : `Instrument: ${activeClaim.instrument}`
        ),
      ])
    );

    if (activeClaim.estimate !== null && activeClaim.estimate !== undefined) {
      const ci = activeClaim.wilson_95ci;
      statRow.appendChild(
        h('div', { class: 'ava-stat-box' }, [
          h('div', { class: 'ava-stat-label' }, 'Point Estimate & 95% Wilson CI'),
          h('div', { class: 'ava-stat-value' }, `${(activeClaim.estimate * 100).toFixed(1)}%`),
          h(
            'div',
            { class: 'ava-stat-note tabular-num' },
            ci ? `95% CI [${(ci[0] * 100).toFixed(1)}%, ${(ci[1] * 100).toFixed(1)}%] (z = 1.96)` : 'Aggregate / simulation metric'
          ),
        ])
      );
    }

    statRow.appendChild(
      h('div', { class: 'ava-stat-box' }, [
        h('div', { class: 'ava-stat-label' }, 'Manuscript Anchor'),
        h('div', { class: 'ava-stat-value', style: 'font-size:14px;' }, activeClaim.manuscript?.section_title || activeClaim.manuscript?.section || 'AVA-v10'),
        h(
          'div',
          { class: 'ava-stat-note' },
          [
            activeClaim.manuscript?.section ? `§ ${activeClaim.manuscript.section}` : '',
            (activeClaim.manuscript?.figures || []).join(', '),
            (activeClaim.manuscript?.tables || []).join(', '),
          ]
            .filter(Boolean)
            .join(' · ')
        ),
      ])
    );
    detail.appendChild(statRow);

    // Coding Rule & Calculation Details
    if (activeClaim.coding_rule || activeClaim.calculation) {
      detail.appendChild(
        h('div', { class: 'ava-callout ava-callout-info' }, [
          activeClaim.coding_rule
            ? h('div', { style: 'margin-bottom:6px;' }, [
                h('strong', {}, 'Operational Coding Rule: '),
                typeof activeClaim.coding_rule === 'string'
                  ? activeClaim.coding_rule
                  : JSON.stringify(activeClaim.coding_rule),
              ])
            : null,
          activeClaim.calculation
            ? h('div', { style: 'font-family:var(--font-mono);font-size:11.5px;' }, [
                h('strong', {}, 'Calculation / Breakdown: '),
                JSON.stringify(activeClaim.calculation),
              ])
            : null,
        ])
      );
    }

    // Representative Page-Pinned Quotes
    if ((activeClaim.representative_quotes || []).length > 0) {
      const qBox = h('div', { style: 'margin-bottom:14px;' }, [
        h('h4', { style: 'margin:0 0 8px;font-size:13px;' }, 'Representative Page-Pinned Primary Evidence'),
      ]);
      for (const q of activeClaim.representative_quotes) {
        qBox.appendChild(
          h('div', { class: 'ava-callout', style: 'margin-bottom:6px;' }, [
            h('div', { style: 'display:flex;justify-content:space-between;gap:8px;font-family:var(--font-mono);font-size:11px;margin-bottom:4px;' }, [
              h('strong', {}, `Paper [${q.paper_record_id}] · ${q.page ? `PDF p. ${q.page}` : 'Page unpinned'}`),
              h(
                'button',
                {
                  type: 'button',
                  class: 'btn-link',
                  onClick: () => {
                    this.inversePaperId = q.paper_record_id;
                    this.claimTabMode = 'paper_to_claims';
                    this.renderClaimExplorer(container);
                  },
                },
                `Inspect [${q.paper_record_id}] claims →`
              ),
            ]),
            h('blockquote', { style: 'margin:0;font-style:italic;color:var(--obs-ink);' }, `"${q.quote || q.text || ''}"`),
          ])
        );
      }
      detail.appendChild(qBox);
    }

    // Caveats
    if ((activeClaim.caveats || []).length > 0) {
      detail.appendChild(
        h('div', { class: 'ava-callout ava-callout-warn' }, [
          h('strong', { style: 'display:block;margin-bottom:4px;' }, 'Methodological Caveats & Boundaries'),
          h(
            'ul',
            { style: 'margin:0;padding-left:18px;' },
            activeClaim.caveats.map((cv) => h('li', {}, cv))
          ),
        ])
      );
    }

    // Record ID Drill-Down Sets: Numerator IDs, Denominator-Not-Numerator IDs, Excluded 116 IDs
    if ((activeClaim.denominator_ids || []).length > 0) {
      const numSet = new Set(activeClaim.numerator_ids || []);
      const inDenNotNum = (activeClaim.denominator_ids || []).filter((id) => !numSet.has(id));

      const renderIdChips = (title, ids, badgeCls) =>
        h('details', { open: ids.length > 0 && ids.length <= 65, style: 'margin-bottom:10px;border:1px solid var(--obs-border);border-radius:6px;padding:8px 10px;' }, [
          h('summary', { style: 'cursor:pointer;font-weight:600;font-size:12.5px;' }, `${title} (${ids.length})`),
          ids.length === 0
            ? h('p', { class: 'hint-note', style: 'margin:6px 0 0;' }, '0 — No qualifying records in this corpus under the stated rule.')
            : h(
                'div',
                { style: 'display:flex;flex-wrap:wrap;gap:5px;margin-top:8px;' },
                ids.map((pid) => {
                  const rec = recordMap.get(pid);
                  return h(
                    'button',
                    {
                      type: 'button',
                      class: `ep-badge ${badgeCls}`,
                      style: 'cursor:pointer;',
                      title: rec ? `${pid}: ${rec.title} (${rec.year})` : pid,
                      onClick: () => {
                        this.inspectedRecordId = pid;
                        this.renderClaimExplorer(container);
                      },
                    },
                    pid
                  );
                })
              ),
        ]);

      detail.appendChild(renderIdChips('Qualifying Numerator Records', activeClaim.numerator_ids || [], 'ep-badge-observed'));
      detail.appendChild(renderIdChips('In 95-Record Analyzed Denominator (Did Not Qualify for Numerator)', inDenNotNum, 'ep-badge-sim'));
      detail.appendChild(
        renderIdChips(
          `Excluded Registered Records (${activeClaim.excluded_reason || 'Outside 95 capability-graded subset'})`,
          activeClaim.excluded_ids || [],
          'ep-badge-proposed'
        )
      );
    }

    // Inline Quick-Dossier when user clicks any paper ID chip
    if (this.inspectedRecordId && recordMap.has(this.inspectedRecordId)) {
      const rec = recordMap.get(this.inspectedRecordId);
      detail.appendChild(this.buildInlinePaperCard(rec, container));
    }

    layout.appendChild(detail);
    wrap.appendChild(layout);
    container.appendChild(wrap);
  }

  buildInlinePaperCard(rec, container) {
    return h('div', { class: 'ava-card', style: 'margin-top:12px;background:var(--obs-surface-1);border-color:var(--obs-accent);' }, [
      h('div', { style: 'display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap;' }, [
        h('div', {}, [
          h('span', { class: 'ava-sec-kicker' }, `Selected Record [${rec.paper_record_id}] · ${rec.year}`),
          h('h4', { style: 'margin:2px 0 6px;font-size:14.5px;font-family:var(--font-display);' }, rec.title),
        ]),
        h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;' }, [
          createLocateInGraphButton({
            targetId: `paper:${rec.paper_record_id}`,
            label: `Locate [${rec.paper_record_id}] in graph`,
            reason: `Paper record ${rec.paper_record_id} (${rec.analysis_status}).`,
            onLocate: this.onLocateInGraph,
            compact: true,
          }),
          rec.source_url
            ? h(
                'a',
                {
                  href: rec.source_url,
                  target: '_blank',
                  rel: 'noopener noreferrer',
                  class: 'btn btn-xs btn-ghost',
                },
                'Open Paper Source ↗'
              )
            : null,
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-xs btn-accent',
              onClick: () => {
                this.inversePaperId = rec.paper_record_id;
                this.claimTabMode = 'paper_to_claims';
                this.renderClaimExplorer(container);
              },
            },
            'All Claims for This Paper →'
          ),
        ]),
      ]),
      h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;font-family:var(--font-mono);font-size:11px;margin-bottom:8px;' }, [
        h('span', { class: 'ep-badge ep-badge-sim' }, rec.in_analyzed_95 ? `Analyzed (95) · ${rec.capability_level}` : 'Registered Only (Excluded 116)'),
        h('span', { class: 'ep-badge ep-badge-synthesis' }, `Readiness: ${rec.readiness_rung ? `${rec.readiness_rung} (${rec.readiness_label})` : 'null (not assigned)'}`),
        rec.in_analyzed_95
          ? h('span', { class: 'ep-badge ep-badge-observed' }, `Modules: ${rec.n_modules}/10 · Checks: ${rec.n_checks}/18`)
          : null,
        rec.image_only_ocr ? h('span', { class: 'ep-badge ep-badge-followup' }, 'Image-Only OCR / Visual Paraphrase') : null,
      ]),
      (rec.quotes || []).slice(0, 2).map((q) =>
        h('div', { style: 'font-size:12px;padding:6px 8px;border-radius:4px;background:var(--obs-surface-2);margin-top:4px;' }, [
          h('strong', { style: 'font-family:var(--font-mono);font-size:10.5px;' }, `[${q.feature_id} · ${q.evidence_stage}${q.page ? ` · p. ${q.page}` : ''}] `),
          `"${q.quote}"`,
        ])
      ),
    ]);
  }

  buildInversePaperClaimsView(catalog, claims, recordMap, container) {
    const rec = recordMap.get(this.inversePaperId) || catalog.records[0];
    this.inversePaperId = rec.paper_record_id;

    const selectEl = h(
      'select',
      {
        id: 'inv-paper-select',
        class: 'ava-select',
        onChange: (e) => {
          this.inversePaperId = e.target.value;
          this.renderClaimExplorer(container);
        },
      },
      catalog.records.map((r) =>
        h(
          'option',
          { value: r.paper_record_id, selected: r.paper_record_id === rec.paper_record_id },
          `[${r.paper_record_id}] (${r.in_analyzed_95 ? r.capability_level : 'Registered-116'}) ${r.title.slice(0, 88)}`
        )
      )
    );

    const rows = claims
      .filter((c) => (c.denominator_ids || []).length > 0 || (c.excluded_ids || []).length > 0)
      .map((c) => {
        const inNum = (c.numerator_ids || []).includes(rec.paper_record_id);
        const inDen = (c.denominator_ids || []).includes(rec.paper_record_id);
        const inExc = (c.excluded_ids || []).includes(rec.paper_record_id);
        let roleBadge = h('span', { class: 'ep-badge' }, 'Not applicable');
        let whyText = '';
        if (inNum) {
          roleBadge = h('span', { class: 'ep-badge ep-badge-observed' }, 'In Numerator & Denominator');
          whyText = `Qualifies under ${c.claim_id} coding criteria and contributes +1 to ${c.numerator}/${c.denominator}.`;
        } else if (inDen) {
          roleBadge = h('span', { class: 'ep-badge ep-badge-sim' }, 'In 95 Denominator (Not Numerator)');
          whyText = `Part of the 95 capability-graded corpus, but does not satisfy the numerator criterion for ${c.claim_id}.`;
        } else if (inExc) {
          roleBadge = h('span', { class: 'ep-badge ep-badge-proposed' }, 'Excluded (116 Non-Analyzed)');
          whyText = c.excluded_reason || 'Registered in the 211-record KG without a canonical L0–L4 capability grade.';
        }
        return h('tr', {}, [
          h('td', {}, [
            h(
              'button',
              {
                type: 'button',
                class: 'btn-link',
                style: 'font-weight:600;text-align:left;',
                onClick: () => {
                  this.selectedClaimId = c.claim_id;
                  this.claimTabMode = 'claim_to_papers';
                  this.renderClaimExplorer(container);
                },
              },
              c.headline
            ),
          ]),
          h('td', {}, roleBadge),
          h('td', { style: 'font-size:12px;color:var(--obs-ink-secondary);' }, whyText),
        ]);
      });

    return h('div', { class: 'ava-card' }, [
      h('div', { class: 'ava-field' }, [
        h('label', { for: 'inv-paper-select' }, 'Choose Any of the 211 Registered Papers to Trace Which Claims It Enters'),
        selectEl,
      ]),
      this.buildInlinePaperCard(rec, container),
      h('div', { class: 'ava-table-wrap', style: 'margin-top:14px;' }, [
        h('table', { class: 'ava-table' }, [
          h('thead', {}, [
            h('tr', {}, [
              h('th', {}, 'Headline Claim'),
              h('th', {}, 'Record Role'),
              h('th', {}, 'Why This Record Enters / Exits'),
            ]),
          ]),
          h('tbody', {}, rows),
        ]),
      ]),
    ]);
  }

  // =========================================================================
  // TOOL 6: Paper Comparison Matrix (2–5 Papers)
  // =========================================================================

  async renderPaperComparison(container) {
    clearChildren(container);
    const catalog = await AVADataStore.getPapersCatalog();
    const recordMap = new Map(catalog.records.map((r) => [r.paper_record_id, r]));

    const wrap = h('div', { class: 'ava-container' });
    wrap.appendChild(
      h('div', { class: 'ava-sec-header' }, [
        h('div', {}, [
          h('div', { class: 'ava-sec-kicker' }, 'Tool 6 · Side-by-Side Evidence & Unknowns Matrix'),
          h('h2', { class: 'ava-sec-title' }, 'Compare 2 to 5 Papers Across Capability, Readiness, Causal Gates & Governance'),
          h(
            'p',
            { class: 'ava-sec-lead' },
            'Directly contrast architectural modules, strict/main/lenient equation checks, translational facets, and verbatim evidence quotes. Unassessed fields remain explicitly marked null—never coerced to zero.'
          ),
        ]),
        h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;align-items:center;' }, [
          h('span', { style: 'font-size:12px;font-weight:600;' }, 'Coding Rule:'),
          ...['strict', 'main', 'lenient'].map((rule) =>
            h(
              'button',
              {
                type: 'button',
                class: `btn btn-xs ${this.compareRule === rule ? 'btn-accent' : 'btn-ghost'}`,
                onClick: () => {
                  this.compareRule = rule;
                  this.renderPaperComparison(container);
                },
              },
              rule.charAt(0).toUpperCase() + rule.slice(1)
            )
          ),
        ]),
      ])
    );

    // Preset & Add/Remove Paper Selector Card
    const selectorCard = h('div', { class: 'ava-card', style: 'margin-bottom:16px;' }, [
      h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px;' }, [
        h('strong', { style: 'font-size:12px;' }, 'Curated Presets:'),
        ...COMPARISON_PRESETS.map((pr) =>
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-xs btn-ghost',
              onClick: () => {
                this.compareIds = [...pr.ids];
                this.renderPaperComparison(container);
              },
            },
            pr.label
          )
        ),
      ]),
      h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;' }, [
        ...this.compareIds.map((pid) =>
          h('span', { class: 'ep-badge ep-badge-sim', style: 'padding:4px 9px;font-size:12px;' }, [
            `[${pid}] `,
            this.compareIds.length > 2
              ? h(
                  'button',
                  {
                    type: 'button',
                    class: 'btn-link',
                    style: 'margin-left:4px;color:inherit;font-weight:700;',
                    'aria-label': `Remove paper ${pid}`,
                    onClick: () => {
                      this.compareIds = this.compareIds.filter((x) => x !== pid);
                      this.renderPaperComparison(container);
                    },
                  },
                  '✕'
                )
              : null,
          ])
        ),
        this.compareIds.length < 5
          ? h(
              'select',
              {
                class: 'ava-select',
                style: 'max-width:340px;',
                'aria-label': 'Add a paper to comparison (up to 5)',
                onChange: (e) => {
                  const val = e.target.value;
                  if (val && !this.compareIds.includes(val) && this.compareIds.length < 5) {
                    this.compareIds.push(val);
                    this.renderPaperComparison(container);
                  }
                },
              },
              [
                h('option', { value: '' }, `+ Add paper (${this.compareIds.length}/5 selected)…`),
                ...catalog.records
                  .filter((r) => !this.compareIds.includes(r.paper_record_id))
                  .map((r) =>
                    h(
                      'option',
                      { value: r.paper_record_id },
                      `[${r.paper_record_id}] (${r.in_analyzed_95 ? r.capability_level : 'Unanalyzed'}) ${r.title.slice(0, 70)}`
                    )
                  ),
              ]
            )
          : h('span', { class: 'hint-note' }, 'Maximum 5 papers reached.'),
      ]),
    ]);
    wrap.appendChild(selectorCard);

    const selectedRecs = this.compareIds.map((id) => recordMap.get(id)).filter(Boolean);

    const fmtCell = (val) => {
      if (val === null || val === undefined) {
        return h('span', { style: 'color:var(--obs-ink-muted);font-style:italic;' }, 'null (not analyzed)');
      }
      if (val === true) return h('span', { class: 'ep-badge ep-badge-observed' }, '✓ Present');
      if (val === false) return h('span', { style: 'color:var(--obs-ink-muted);' }, '— Absent');
      return String(val);
    };

    const matrixRows = [
      { label: 'Analysis Subset', fn: (r) => (r.in_analyzed_95 ? 'In 95 Analyzed Subset' : 'Registered Only (Excluded 116)') },
      { label: 'Publication Year & Source', fn: (r) => `${r.year} (${r.collection})` },
      { label: 'Capability Level (L0–L4)', fn: (r) => fmtCell(r.capability_level) },
      { label: 'Translational Readiness (R0–R8)', fn: (r) => (r.readiness_rung ? `${r.readiness_rung} · ${r.readiness_label}` : fmtCell(null)) },
      { label: 'World Types / Modalities', fn: (r) => (r.world_types || []).join(', ') || 'None tagged' },
      { label: `Documented Modules (${this.compareRule})`, fn: (r) => {
          if (!r.in_analyzed_95) return fmtCell(null);
          const mObj = r.modules_by_rule?.[this.compareRule] || r.modules;
          const active = Object.entries(mObj).filter(([, v]) => v).map(([k]) => k);
          return `${active.length}/10 (${active.join(', ') || 'none'})`;
        }
      },
      { label: 'Action-Conditioned Transition', fn: (r) => fmtCell(r.audit?.[this.compareRule]?.['dynamics.action_conditioned']) },
      { label: 'Multi-Step Free-Running Rollout', fn: (r) => fmtCell(r.audit?.[this.compareRule]?.['rollout.multistep']) },
      { label: 'Availability / Release Time (M1)', fn: (r) => fmtCell(r.audit?.[this.compareRule]?.['data.availability_time']) },
      { label: 'Action Support Checked (M4)', fn: (r) => fmtCell(r.audit?.[this.compareRule]?.['action.support']) },
      { label: 'Error vs. Horizon Drift Test (M6)', fn: (r) => fmtCell(r.audit?.[this.compareRule]?.['rollout.drift_test']) },
      { label: 'Justified Effective Horizon (M6)', fn: (r) => fmtCell(r.audit?.[this.compareRule]?.['rollout.effective_horizon']) },
      { label: 'Calibration Evaluated E5 (M6)', fn: (r) => fmtCell(r.audit?.[this.compareRule]?.['evaluation.E5']) },
      { label: 'Causal Estimand Declared (M7)', fn: (r) => fmtCell(r.audit?.[this.compareRule]?.['causal.estimand']) },
      { label: 'Canonical Identification Strategy (M7)', fn: (r) => fmtCell(r.audit?.[this.compareRule]?.['causal.identification']) },
      { label: 'Full-Text Causal Assumptions Screen', fn: (r) => fmtCell(r.fulltext_causal_assumption) },
      { label: 'Uncertainty Used in Planning (M8)', fn: (r) => fmtCell(r.audit?.[this.compareRule]?.['planning.uncertainty_use']) },
      { label: 'Hard Constraint Guard (M9)', fn: (r) => fmtCell(r.audit?.[this.compareRule]?.['safety.hard_guard']) },
      { label: 'Abstention / Deferral (M9)', fn: (r) => fmtCell(r.audit?.[this.compareRule]?.['safety.abstention']) },
      { label: 'Runtime Monitor / Escalation (M10)', fn: (r) => {
          if (!r.in_analyzed_95) return fmtCell(null);
          const mon = r.audit?.[this.compareRule]?.['safety.runtime_monitor'];
          const esc = r.audit?.[this.compareRule]?.['safety.human_escalation'];
          return `Monitor: ${mon ? 'Yes' : 'No'} · Escalation: ${esc ? 'Yes' : 'No'}`;
        }
      },
      { label: 'Real-World Patient Data / External Val.', fn: (r) => {
          if (!r.translational) return fmtCell(null);
          return `RWD: ${r.translational['Real-world patient data'] ? 'Yes' : 'No'} · Ext: ${r.translational['External validation'] ? 'Yes' : 'No'}`;
        }
      },
      { label: 'Primary Evidence Quote (Page-Pinned)', fn: (r) => {
          const q = (r.quotes || [])[0];
          if (!q) return 'No extracted quote snippet';
          return h('div', { style: 'font-size:11.5px;' }, [
            h('strong', { style: 'font-family:var(--font-mono);' }, `[${q.feature_id}${q.page ? ` p.${q.page}` : ''}] `),
            `"${q.quote.slice(0, 140)}${q.quote.length > 140 ? '…' : ''}"`,
          ]);
        }
      },
      { label: 'Recorded Audit Limitations', fn: (r) => (r.limitations || [])[0] || 'Standard targeted audit limits apply' },
    ];

    const table = h('table', { class: 'ava-table' }, [
      h('thead', {}, [
        h('tr', {}, [
          h('th', { style: 'min-width:190px;' }, 'Dimension'),
          ...selectedRecs.map((r) =>
            h('th', { style: 'min-width:210px;' }, [
              h('div', { style: 'font-family:var(--font-mono);font-size:11px;color:var(--obs-accent);' }, `[${r.paper_record_id}] · ${r.year}`),
              h('div', { style: 'font-size:12.5px;color:var(--obs-ink);margin:3px 0 6px;' }, r.title),
              h('div', { style: 'display:flex;gap:4px;flex-wrap:wrap;' }, [
                createLocateInGraphButton({
                  targetId: `paper:${r.paper_record_id}`,
                  label: 'Locate',
                  reason: `Comparing paper [${r.paper_record_id}]`,
                  onLocate: this.onLocateInGraph,
                  compact: true,
                }),
                r.source_url
                  ? h('a', { href: r.source_url, target: '_blank', rel: 'noopener noreferrer', class: 'btn btn-xs btn-ghost' }, 'Open Paper Source ↗')
                  : null,
              ]),
            ])
          ),
        ]),
      ]),
      h(
        'tbody',
        {},
        matrixRows.map((row) =>
          h('tr', {}, [
            h('td', { style: 'font-weight:600;' }, row.label),
            ...selectedRecs.map((r) => h('td', {}, row.fn(r))),
          ])
        )
      ),
    ]);

    wrap.appendChild(h('div', { class: 'ava-table-wrap' }, [table]));
    container.appendChild(wrap);
  }

  // =========================================================================
  // TOOL 5: Bring Your Own Paper (100% Local PDF + Manual Audit + Isolated Workspace)
  // =========================================================================

  renderBringYourOwnPaper(container) {
    clearChildren(container);
    const savedEntries = loadByopWorkspace();
    const d = this.activeByopDraft;

    const wrap = h('div', { class: 'ava-container' });
    wrap.appendChild(
      h('div', { class: 'ava-sec-header' }, [
        h('div', {}, [
          h('div', { class: 'ava-sec-kicker' }, 'Tool 5 · Local-Only Provisional Paper Audit Workspace'),
          h('h2', { class: 'ava-sec-title' }, 'Bring Your Own Paper (Zero Upload · Isolated from Curated 211 Corpus)'),
          h(
            'p',
            { class: 'ava-sec-lead' },
            'Drop a local PDF for in-browser stream decompression, paste manual page-pinned evidence, or optionally query public Crossref/arXiv metadata with explicit disclosure. Provisional assessments stay strictly in your browser workspace and never alter the 211 curated survey records.'
          ),
        ]),
        h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;' }, [
          h('span', { class: 'ep-badge ep-badge-observed' }, '100% Local PDF Parsing (No Server Upload)'),
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-sm btn-ghost',
              onClick: () => {
                this.activeByopDraft = this.createBlankByopDraft();
                this.renderBringYourOwnPaper(container);
              },
            },
            '+ New Blank Audit'
          ),
        ]),
      ])
    );

    const grid = h('div', { class: 'ava-grid-2' });

    // Left Column: Local PDF Dropzone + Optional Disclosed DOI/arXiv Fetch + Manual Evidence Entry
    const intakeCard = h('section', { class: 'ava-card' }, [
      h('h3', { style: 'margin:0 0 10px;font-family:var(--font-display);font-size:17px;' }, '1. Local PDF Extraction & Metadata Intake'),
      h('div', {
        style: 'border:1.5px dashed var(--obs-border-strong);border-radius:8px;padding:16px;text-align:center;background:var(--obs-surface-1);margin-bottom:14px;',
      }, [
        h('p', { style: 'margin:0 0 8px;font-weight:600;' }, 'Select a local PDF file (parsed 100% in browser memory)'),
        h('input', {
          type: 'file',
          accept: 'application/pdf,.pdf',
          'aria-label': 'Choose local PDF file for client-side text extraction',
          onChange: async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
              const extracted = await extractPdfLocally(file);
              const prov = buildProvisionalAssessment(extracted);
              d.title = d.title || file.name.replace(/\.pdf$/i, '');
              d.extractionSummary = {
                fileName: file.name,
                byteLength: extracted.byteLength,
                estimatedPageCount: extracted.estimatedPageCount,
                exactPageMapping: extracted.exactPageMapping,
                wordCount: extracted.wordCount,
                extractionQuality: extracted.extractionQuality,
                qualityWarning: extracted.qualityWarning,
                cues: prov.cues,
              };
              for (const cue of prov.cues) {
                if (cue.detectedCue && d.checks[cue.featureId] === 'unassessed') {
                  d.checks[cue.featureId] = 'provisional_cue_verify';
                }
              }
              showToast(extracted.qualityWarning || `Extracted ${extracted.wordCount.toLocaleString()} words locally from ${file.name}`, extracted.qualityWarning ? 'info' : 'success');
              this.renderBringYourOwnPaper(container);
            } catch (err) {
              showToast(err?.message || 'Could not parse PDF locally; use manual entry below.', 'info');
            }
          },
        }),
        h('p', { class: 'hint-note', style: 'margin:8px 0 0;' }, 'No file bytes leave your device. Scanned/image-only or CID-encoded PDFs are flagged explicitly rather than fabricating page quotes.'),
      ]),

      d.extractionSummary
        ? h('div', {
            class: `ava-callout ${d.extractionSummary.qualityWarning ? 'ava-callout-warn' : 'ava-callout-ok'}`,
          }, [
            h('strong', { style: 'display:block;margin-bottom:4px;' }, `Local Parse Receipt: ${d.extractionSummary.fileName} (${d.extractionSummary.wordCount.toLocaleString()} words, ${d.extractionSummary.estimatedPageCount || '?'} pages)`),
            d.extractionSummary.qualityWarning
              ? h('p', { style: 'margin:0 0 6px;' }, d.extractionSummary.qualityWarning)
              : h('p', { style: 'margin:0 0 6px;' }, 'Selectable text streams matched PDF page count; verify all provisional cues before marking Present.'),
            h(
              'ul',
              { style: 'margin:0;padding-left:18px;font-size:11.5px;' },
              (d.extractionSummary.cues || [])
                .filter((c) => c.detectedCue)
                .map((c) =>
                  h('li', {}, `${c.label}${c.page ? ` (PDF p. ${c.page})` : ' (page unverified)'}: "${c.snippet}"`)
                )
            ),
          ])
        : null,

      // Metadata fields + Opt-In Disclosed External DOI/arXiv Lookup
      h('div', { class: 'ava-field' }, [
        h('label', { for: 'byop-title' }, 'Paper Title'),
        h('input', {
          id: 'byop-title',
          class: 'ava-input',
          type: 'text',
          value: d.title,
          placeholder: 'Enter manuscript title…',
          onInput: (e) => { d.title = e.target.value; },
        }),
      ]),
      h('div', { class: 'ava-grid-2' }, [
        h('div', { class: 'ava-field' }, [
          h('label', { for: 'byop-year' }, 'Year'),
          h('input', {
            id: 'byop-year',
            class: 'ava-input',
            type: 'text',
            value: d.year,
            onInput: (e) => { d.year = e.target.value; },
          }),
        ]),
        h('div', { class: 'ava-field' }, [
          h('label', { for: 'byop-doi' }, 'DOI or arXiv ID (Optional)'),
          h('input', {
            id: 'byop-doi',
            class: 'ava-input',
            type: 'text',
            value: d.doiOrArxiv,
            placeholder: '10.1038/... or arXiv:2510.20952',
            onInput: (e) => { d.doiOrArxiv = e.target.value; },
          }),
        ]),
      ]),

      // Disclosed Opt-in Metadata Lookup with Offline Fallback
      h('div', { class: 'ava-callout', style: 'margin-bottom:14px;' }, [
        h('label', { style: 'display:flex;align-items:flex-start;gap:8px;font-size:12px;cursor:pointer;' }, [
          h('input', {
            type: 'checkbox',
            checked: this.networkConsentChecked,
            onChange: (e) => {
              this.networkConsentChecked = e.target.checked;
              this.renderBringYourOwnPaper(container);
            },
          }),
          h('span', {}, 'Optional Network Disclosure: Allow a one-time public metadata request to api.crossref.org or export.arxiv.org for the DOI/arXiv ID above (never sends PDF content; works 100% offline when unchecked).'),
        ]),
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-xs btn-ghost',
            style: 'margin-top:8px;',
            disabled: !this.networkConsentChecked,
            onClick: async () => {
              const raw = (d.doiOrArxiv || '').trim();
              if (!raw) {
                showToast('Enter a DOI or arXiv ID first.', 'info');
                return;
              }
              try {
                if (/arxiv/i.test(raw) || /^\d{4}\.\d{4,5}/.test(raw)) {
                  const id = raw.replace(/^arxiv:/i, '').trim();
                  const res = await fetch(`https://export.arxiv.org/api/query?id_list=${encodeURIComponent(id)}`);
                  const xml = await res.text();
                  const tMatch = xml.match(/<entry>[\s\S]*?<title>([\s\S]*?)<\/title>/i);
                  const yMatch = xml.match(/<published>(\d{4})-/);
                  if (tMatch) d.title = tMatch[1].replace(/\s+/g, ' ').trim();
                  if (yMatch) d.year = yMatch[1];
                } else {
                  const cleanDoi = raw.replace(/^https?:\/\/doi\.org\//i, '');
                  const res = await fetch(`https://api.crossref.org/works/${encodeURIComponent(cleanDoi)}`);
                  const js = await res.json();
                  if (js?.message?.title?.[0]) d.title = js.message.title[0];
                  const yr = js?.message?.issued?.['date-parts']?.[0]?.[0];
                  if (yr) d.year = String(yr);
                }
                showToast('Fetched bibliographic title & year.', 'success');
                this.renderBringYourOwnPaper(container);
              } catch {
                showToast('Network lookup unavailable (offline fallback active) — continue editing fields manually.', 'info');
              }
            },
          },
          'Fetch Public Title/Year Metadata'
        ),
      ]),

      // Manual Page-Pinned Quote Adder
      h('h4', { style: 'margin:0 0 8px;font-size:13.5px;' }, 'Add Page-Pinned Evidence Fragment'),
      this.buildManualQuoteForm(d, container),
    ]);

    // Right Column: Editable Provisional AVA Schema Assessment + Saved Isolated Workspace + Export
    const schemaCard = h('section', { class: 'ava-card' }, [
      h('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:6px;' }, [
        h('h3', { style: 'margin:0;font-family:var(--font-display);font-size:17px;' }, '2. Provisional AVA Schema Assessment'),
        h('span', { class: 'ep-badge ep-badge-followup' }, 'Provisional Visitor Workspace'),
      ]),
      h('div', { class: 'ava-grid-2' }, [
        h('div', { class: 'ava-field' }, [
          h('label', { for: 'byop-cap' }, 'Capability Level (L0–L4)'),
          h(
            'select',
            {
              id: 'byop-cap',
              class: 'ava-select',
              onChange: (e) => { d.capabilityLevel = e.target.value; },
            },
            ['unassessed', 'not_world_model', 'L0', 'L1', 'L2', 'L3', 'L4'].map((opt) =>
              h('option', { value: opt, selected: d.capabilityLevel === opt }, opt)
            )
          ),
        ]),
        h('div', { class: 'ava-field' }, [
          h('label', { for: 'byop-readiness' }, 'Translational Readiness (R0–R8)'),
          h(
            'select',
            {
              id: 'byop-readiness',
              class: 'ava-select',
              onChange: (e) => { d.readinessRung = e.target.value; },
            },
            ['unassessed', 'R0', 'R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8'].map((opt) =>
              h('option', { value: opt, selected: d.readinessRung === opt }, opt)
            )
          ),
        ]),
      ]),

      h('div', { style: 'margin-bottom:12px;' }, [
        h('div', { style: 'font-size:12px;font-weight:600;margin-bottom:6px;' }, 'Key AVA Audit Checks (Keep Unverified Cues Distinct from Verified Present)'),
        ...Object.keys(d.checks).map((feat) =>
          h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;padding:5px 0;border-bottom:1px solid var(--obs-border);font-size:12px;' }, [
            h('code', {}, feat),
            h(
              'select',
              {
                class: 'ava-select',
                style: 'max-width:210px;padding:4px 8px;font-size:12px;',
                'aria-label': `Assessment for ${feat}`,
                onChange: (e) => { d.checks[feat] = e.target.value; },
              },
              ['unassessed', 'provisional_cue_verify', 'present_evaluated', 'present_implemented', 'claim_only', 'absent'].map((st) =>
                h('option', { value: st, selected: d.checks[feat] === st }, st.replace(/_/g, ' '))
              )
            ),
          ])
        ),
      ]),

      h('div', { class: 'ava-field' }, [
        h('label', { for: 'byop-notes' }, 'Unresolved Assumptions & Extraction Uncertainty Notes'),
        h('textarea', {
          id: 'byop-notes',
          class: 'ava-textarea',
          placeholder: 'Record missing supplements, unverified causal assumptions, or ambiguous sample sizes…',
          value: d.uncertaintyNotes,
          onInput: (e) => { d.uncertaintyNotes = e.target.value; },
        }),
      ]),

      h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;' }, [
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-sm btn-accent',
            onClick: () => {
              if (!d.title.trim()) d.title = 'Untitled Provisional Paper';
              saveByopEntry(d);
              showToast('Saved provisional audit to local isolated workspace.', 'success');
              this.renderBringYourOwnPaper(container);
            },
          },
          'Save to Local Workspace'
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-sm btn-ghost',
            onClick: () => {
              triggerDownload(
                JSON.stringify({ ...d, workspaceOrigin: 'visitor_local_provisional', curatedCorpusMember: false }, null, 2),
                `ava-provisional-audit-${d.localId}.json`
              );
            },
          },
          'Export Provisional JSON'
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-sm btn-ghost',
            onClick: () => {
              const md = [
                `# Provisional AVA Paper Audit: ${d.title || 'Untitled'} (${d.year})`,
                `- **Workspace Status:** Isolated Visitor Provisional Assessment (NOT part of the 211 curated AVA survey records)`,
                `- **DOI / Source:** ${d.doiOrArxiv || 'Not entered'}`,
                `- **Capability / Readiness:** ${d.capabilityLevel} / ${d.readinessRung}`,
                `## Key Audit Checks`,
                ...Object.entries(d.checks).map(([k, v]) => `- \`${k}\`: ${v}`),
                `## Page-Pinned Evidence Quotes (${d.manualQuotes.length})`,
                ...d.manualQuotes.map((q) => `- [${q.feature} · ${q.page ? `p. ${q.page}` : 'page null'}]: "${q.quote}"`),
                `## Uncertainty & Limitations`,
                d.uncertaintyNotes || 'None recorded.',
              ].join('\n');
              triggerDownload(md, `ava-provisional-audit-${d.localId}.md`, 'text/markdown;charset=utf-8');
            },
          },
          'Export Markdown Report'
        ),
      ]),

      savedEntries.length > 0
        ? h('div', { style: 'margin-top:16px;padding-top:12px;border-top:1px solid var(--obs-border);' }, [
            h('strong', { style: 'display:block;font-size:12.5px;margin-bottom:8px;' }, `Saved Local Provisional Workspace (${savedEntries.length} — Isolated from 211 Corpus)`),
            ...savedEntries.map((ent) =>
              h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px;border-radius:5px;background:var(--obs-surface-1);margin-bottom:5px;font-size:12px;' }, [
                h('span', {}, `${ent.title} (${ent.year}) · ${ent.capabilityLevel}`),
                h('div', { style: 'display:flex;gap:5px;' }, [
                  h('button', {
                    type: 'button',
                    class: 'btn btn-xs btn-ghost',
                    onClick: () => {
                      this.activeByopDraft = JSON.parse(JSON.stringify(ent));
                      this.renderBringYourOwnPaper(container);
                    },
                  }, 'Load'),
                  h('button', {
                    type: 'button',
                    class: 'btn btn-xs btn-ghost',
                    onClick: () => {
                      deleteByopEntry(ent.localId);
                      this.renderBringYourOwnPaper(container);
                    },
                  }, 'Delete'),
                ]),
              ])
            ),
          ])
        : null,
    ]);

    grid.appendChild(intakeCard);
    grid.appendChild(schemaCard);
    wrap.appendChild(grid);
    container.appendChild(wrap);
  }

  buildManualQuoteForm(draft, container) {
    let featVal = 'dynamics.action_conditioned';
    let pageVal = '';
    let quoteVal = '';

    const box = h('div', { style: 'padding:10px;border-radius:6px;background:var(--obs-surface-1);border:1px solid var(--obs-border);' }, [
      h('div', { class: 'ava-grid-2' }, [
        h('div', { class: 'ava-field' }, [
          h('label', { for: 'mq-feat' }, 'Feature'),
          h(
            'select',
            { id: 'mq-feat', class: 'ava-select', onChange: (e) => { featVal = e.target.value; } },
            Object.keys(draft.checks).map((f) => h('option', { value: f }, f))
          ),
        ]),
        h('div', { class: 'ava-field' }, [
          h('label', { for: 'mq-page' }, 'Verified PDF Page (leave blank if unpinned)'),
          h('input', {
            id: 'mq-page',
            class: 'ava-input',
            type: 'number',
            min: '1',
            placeholder: 'e.g. 7 (blank = null)',
            onInput: (e) => { pageVal = e.target.value; },
          }),
        ]),
      ]),
      h('div', { class: 'ava-field' }, [
        h('label', { for: 'mq-text' }, 'Verbatim Quote or Explicitly Marked Visual Paraphrase'),
        h('input', {
          id: 'mq-text',
          class: 'ava-input',
          type: 'text',
          placeholder: 'Paste exact sentence from manuscript…',
          onInput: (e) => { quoteVal = e.target.value; },
        }),
      ]),
      h(
        'button',
        {
          type: 'button',
          class: 'btn btn-xs btn-accent',
          onClick: () => {
            if (!quoteVal.trim()) return;
            draft.manualQuotes.push({
              feature: featVal,
              page: pageVal.trim() ? Number(pageVal) : null,
              quote: quoteVal.trim(),
            });
            this.renderBringYourOwnPaper(container);
          },
        },
        '+ Pin Evidence Quote'
      ),
      draft.manualQuotes.length > 0
        ? h(
            'ul',
            { style: 'margin:8px 0 0;padding-left:18px;font-size:11.5px;' },
            draft.manualQuotes.map((q) =>
              h('li', {}, `[${q.feature} · ${q.page ? `p. ${q.page}` : 'page null'}]: "${q.quote}"`)
            )
          )
        : null,
    ]);
    return box;
  }
}
