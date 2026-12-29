/**
 * Five Branching Failure-and-Repair Cases & Exploded Architecture Layer View (`Step 5`).
 *
 * Implements:
 * - Live synchronized SVG architecture diagram (zoom, fit, enlarged modal, keyboard hotspots,
 *   animated packet route, and text route summary) permanently visible beside/above controls.
 * - Complete 8-state interactive wrong-decision lifecycle with explicit Continue gating:
 *     Decision -> Follow choice -> Consequence -> Explain -> Trace back (pausing at each cause)
 *     -> Correct input -> Replay -> Compare (with Before/After Draggable Split Comparator).
 * - Correct-first-choice route + "Try the other path".
 * - Real `trajectory_200.csv` seed binding (8100–8299) on Horizon and live L_x(B) calculator on Support.
 * - Exploded Pillar Layer View (§2.1) separating Stage A/B/C/D & Governance Shield strata.
 */

import {
  CASE_ORDER,
  CASE_DEFINITIONS,
  WRONG_BRANCH_STAGES,
  RIGHT_BRANCH_STAGES,
  createCaseState,
  chooseCaseDecision,
  selectCaseRemedy,
  advanceCase,
  goBackCase,
  tryOtherCasePath,
  retryCaseCorrection,
  resetCase,
  updateCaseParams,
  getActiveDiagramState,
  serializeCaseToParams,
  deserializeCaseFromParams,
} from './cases-engine.js';
import { supportLowerBound } from './math-engine.js';
import {
  h,
  clearChildren,
  renderMath,
  copyWithMorph,
  createEpistemicBadge,
  createLocateInGraphButton,
} from './ui-utils.js';

const CASE_SESSION_KEY = 'ava_active_case_state_v2';

const STAGE_LABELS = {
  decision: '1 · Decision',
  follow_choice: '2 · Follow Choice',
  consequence: '3 · Consequence',
  explain: '4 · Explain',
  trace_back: '5 · Trace Back',
  correct_input: '6 · Correct Input',
  replay: '7 · Replay',
  compare: '8 · Compare',
  valid_flow: '2 · Guarded Route',
  valid_summary: '3 · Validated Outcome',
};

const EXPLODED_STRATA = [
  {
    stage: 'Stage A · See (Read the Record)',
    kicker: 'Filtration & Encoding',
    modules: ['M1', 'M2'],
    precedents: 'M1: 40/95 · M2: 68/95',
    eqCompliance: 'No look-ahead eq: 22/95 (availability time: 2/95)',
    summary: 'Separates biological specimen time t_acq from electronic availability time t_av under F^av_t (Safety Point 1) and encodes multimodal streams without unreleased leakage.',
    caseId: 'release',
    graphId: 'M1',
  },
  {
    stage: 'Stage B · Understand (Latent Dynamics & Rollout)',
    kicker: 'Belief, Transition & Horizon',
    modules: ['M3', 'M5', 'M6'],
    precedents: 'M3: 95/95 · M5: 95/95 · M6: 54/95',
    eqCompliance: 'Belief update: 10/95 · Horizon/cal: 21/95 (effective horizon: 0/95)',
    summary: 'Assimilates arriving releases via checkpoint replay, rolls hybrid/learned kernels forward, and truncates trajectories at split-conformal stopping horizon h_use (Safety Point 3).',
    caseId: 'horizon',
    graphId: 'M6',
  },
  {
    stage: 'Stage B · Causal Typing Gate (Answerability)',
    kicker: 'Sequential g-Computation & Id(q)',
    modules: ['M7'],
    precedents: 'M7 readout: 25/95 (Action-conditioned: 60/95)',
    eqCompliance: 'Causal typing group: 4/95 (Canonical Id strategy: 0/95; Full-text assumptions: 4/95)',
    summary: 'Enforces P4 (kind = effect => Id(q) = 1). Distinguishes interventional potential outcomes from confounded historical treatment associations.',
    caseId: 'icu',
    graphId: 'M7',
  },
  {
    stage: 'Stage C · Plan (Support & Penalized Proposal)',
    kicker: 'Action Support & Optimizer-Curse Mitigation',
    modules: ['M4', 'M8'],
    precedents: 'M4: 61/95 · M8: 28/95',
    eqCompliance: 'Action support checked: 2/95 · Penalized planning group: 3/95',
    summary: 'Screens action regimes via conservative Hoeffding lower bound L_x(B) >= epsilon + history bridge (Safety Point 2) before M8 minimizes J(g; b_t) over eligible candidates.',
    caseId: 'support',
    graphId: 'M4',
  },
  {
    stage: 'Stage D · Check, Approve & Monitor (Authority)',
    kicker: 'Hard Guard, Atomic Approval & Drift Shield',
    modules: ['M9', 'M10'],
    precedents: 'M9: 9/95 · M10: 48/95',
    eqCompliance: 'Hard guard/abstention: 8/95 · Runtime monitor/escalation: 4/95 (Human escalation: 0/95)',
    summary: 'Filters proposals through non-waivable Guard(g_tilde), binds clinician approval to snapshot + single-use token (Algorithm 1, phi_1..phi_11), and inhibits dispatch on post-release drift D_t.',
    caseId: 'authority',
    graphId: 'M10',
  },
];

export class CasesWorkbenchView {
  constructor({ onLocateInGraph, onNavigateTool, onOpenEnlargedDiagram, onStateUrlSync, onAnnounce }) {
    this.onLocateInGraph = onLocateInGraph;
    this.onNavigateTool = onNavigateTool;
    this.onOpenEnlargedDiagram = onOpenEnlargedDiagram;
    this.onStateUrlSync = onStateUrlSync;
    this.onAnnounce = onAnnounce;

    this.archEvidence = null;
    this.formulasById = new Map();
    this.tracePropsById = new Map();
    this.trajectoryRows = [];
    this.diagramZoom = 1.0;
    this.explodeSpreadPx = 14;
    this.packetAnimFrame = null;

    this.state = this.restoreSavedSession() || createCaseState('icu');
    this.hostEl = null;
  }

  setData({ archEvidence, formulasDoc, trajectoryRows }) {
    if (archEvidence) this.archEvidence = archEvidence;
    if (formulasDoc) {
      this.formulasById = new Map((formulasDoc.equations || []).map((e) => [e.id, e]));
      this.tracePropsById = new Map((formulasDoc.trace_properties || []).map((p) => [p.id, p]));
    }
    if (Array.isArray(trajectoryRows)) {
      this.trajectoryRows = trajectoryRows;
    }
  }

  restoreSavedSession() {
    try {
      const raw = sessionStorage.getItem(CASE_SESSION_KEY);
      if (!raw) return null;
      return deserializeCaseFromParams(JSON.parse(raw));
    } catch {
      return null;
    }
  }

  persistSession() {
    const serialized = serializeCaseToParams(this.state);
    try {
      sessionStorage.setItem(CASE_SESSION_KEY, JSON.stringify(serialized));
    } catch {
      // Ignore private browsing storage blocks
    }
    if (typeof this.onStateUrlSync === 'function') {
      this.onStateUrlSync(serialized);
    }
  }

  loadFromUrlParams(params) {
    this.state = deserializeCaseFromParams(params);
    this.persistSession();
    if (this.hostEl) this.renderCasesInto(this.hostEl);
  }

  selectCase(caseId) {
    if (!CASE_DEFINITIONS[caseId]) return;
    this.state = createCaseState(caseId);
    this.persistSession();
    if (this.hostEl) this.renderCasesInto(this.hostEl);
  }

  setState(nextState, announceText = '') {
    this.state = nextState;
    this.persistSession();
    if (this.hostEl) this.renderCasesInto(this.hostEl);
    if (announceText && typeof this.onAnnounce === 'function') {
      this.onAnnounce(announceText);
    }
  }

  /**
   * Render the Exploded Pillar Layer View (§2.1 Named Effect) inside Architecture.
   */
  renderExplodedViewInto(container) {
    clearChildren(container);
    const wrap = h('div', { class: 'ava-container' });

    wrap.appendChild(
      h('div', { class: 'ava-sec-header' }, [
        h('div', {}, [
          h('div', { class: 'ava-sec-kicker' }, 'Exploded Architectural Anatomy · Stage A–D & Runtime Shield'),
          h('h2', { class: 'ava-sec-title' }, 'Deconstruct the Ten-Module Blueprint vs. Enforcing Equations'),
          h(
            'p',
            { class: 'ava-sec-lead' },
            'Published healthcare world models frequently implement module slots (M3 and M5 appear in 95/95 analyzed papers) while omitting the mathematical contracts that make advice safe. Scrub the stratum spread below to inspect module precedent versus equation compliance at every layer.'
          ),
        ]),
        h('div', { class: 'ava-card', style: 'min-width: 260px; padding: 10px 14px;' }, [
          h('label', { for: 'rng-explode-spread', style: 'display:block;font-size:11.5px;font-weight:600;margin-bottom:4px;' }, 'Stratum Perspective Offset'),
          h('input', {
            id: 'rng-explode-spread',
            type: 'range',
            min: '0',
            max: '28',
            step: '2',
            value: String(this.explodeSpreadPx),
            onInput: (e) => {
              this.explodeSpreadPx = Number(e.target.value) || 0;
              stageEl.style.setProperty('--explode-spread', `${this.explodeSpreadPx}px`);
            },
          }),
        ]),
      ])
    );

    const stageEl = h('div', {
      class: 'exploded-layers-stage',
      style: `--explode-spread: ${this.explodeSpreadPx}px;`,
    });

    EXPLODED_STRATA.forEach((layer, idx) => {
      stageEl.appendChild(
        h(
          'article',
          {
            class: 'exploded-layer-plate ava-spotlight-card',
            style: `--layer-idx: ${idx};`,
          },
          [
            h('div', {}, [
              h('div', { class: 'ava-sec-kicker' }, layer.kicker),
              h('h3', { style: 'margin:2px 0 6px;font-size:15px;font-family:var(--font-display);' }, layer.stage),
              h(
                'div',
                { style: 'display:flex;gap:4px;flex-wrap:wrap;' },
                layer.modules.map((m) => h('code', {}, m))
              ),
            ]),
            h('div', {}, [
              h('p', { style: 'margin:0 0 8px;font-size:13px;color:var(--obs-ink);' }, layer.summary),
              h('div', { style: 'display:flex;gap:10px;flex-wrap:wrap;font-family:var(--font-mono);font-size:11px;' }, [
                h('span', { class: 'ep-badge ep-badge-observed' }, `Corpus slots: ${layer.precedents}`),
                h('span', { class: 'ep-badge ep-badge-proposed' }, `Contracts: ${layer.eqCompliance}`),
              ]),
            ]),
            h('div', { style: 'display:flex;flex-direction:column;gap:6px;align-items:flex-end;' }, [
              h(
                'button',
                {
                  type: 'button',
                  class: 'btn btn-sm btn-accent',
                  onClick: () => {
                    if (typeof this.onNavigateTool === 'function') {
                      this.onNavigateTool('architecture', 'cases', { story: layer.caseId });
                    }
                  },
                },
                `Run ${CASE_DEFINITIONS[layer.caseId].shortLabel} Case →`
              ),
              createLocateInGraphButton({
                targetId: layer.graphId,
                label: `Locate ${layer.graphId} in graph`,
                reason: `${layer.stage}: empirical module assertions in the 211-paper knowledge graph.`,
                onLocate: this.onLocateInGraph,
                compact: true,
              }),
            ]),
          ]
        )
      );
    });

    wrap.appendChild(stageEl);
    container.appendChild(wrap);
  }

  /**
   * Render the 5 Branching Failure-and-Repair Cases Workbench.
   */
  renderCasesInto(container) {
    this.hostEl = container;
    clearChildren(container);

    const def = CASE_DEFINITIONS[this.state.caseId];
    const diagState = getActiveDiagramState(this.state);
    const wrap = h('div', { class: 'ava-container' });

    // Top Header + Synthetic Sandbox Disclosure + 5-Case Tactile Accordion Selector
    wrap.appendChild(
      h('div', { class: 'ava-sec-header' }, [
        h('div', {}, [
          h('div', { style: 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;' }, [
            h('span', { class: 'ava-sec-kicker', style: 'margin:0;' }, 'Interactive Failure-and-Repair Mechanism Walkthroughs'),
            createEpistemicBadge('simulation_result'),
            h('span', { class: 'ep-badge ep-badge-proposed' }, def.episodeTag),
          ]),
          h('h2', { class: 'ava-sec-title' }, def.title),
          h('p', { class: 'ava-sec-lead' }, def.preamble),
        ]),
        h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;' }, [
          createLocateInGraphButton({
            targetId: def.graphNodeId,
            label: `Locate ${def.graphNodeId} in graph`,
            reason: `Case "${def.shortLabel}" tests ${def.pillar} at module ${def.graphNodeId} (${def.manuscriptSection}).`,
            manuscriptSection: def.manuscriptSection,
            onLocate: this.onLocateInGraph,
          }),
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-sm btn-ghost',
              onClick: (e) => {
                const params = new URLSearchParams({
                  dest: 'architecture',
                  sub: 'cases',
                  ...serializeCaseToParams(this.state),
                });
                const url = `${window.location.origin}${window.location.pathname}#${params.toString()}`;
                copyWithMorph(url, e.currentTarget, {
                  toastMessage: `Copied link to ${def.shortLabel} (${STAGE_LABELS[this.state.stage]})`,
                  onAnnounce: this.onAnnounce,
                });
              },
            },
            'Copy Case Link'
          ),
        ]),
      ])
    );

    // 5-Case Tactile Accordion Selector (§2.7)
    const accRow = h('div', {
      class: 'case-accordion-strip',
      role: 'tablist',
      'aria-label': 'Select one of the five mechanism failure cases',
      style: 'margin-bottom: 18px;',
    });
    for (const cid of CASE_ORDER) {
      const c = CASE_DEFINITIONS[cid];
      const active = cid === this.state.caseId;
      accRow.appendChild(
        h(
          'button',
          {
            type: 'button',
            role: 'tab',
            'aria-selected': String(active),
            class: `case-acc-card ${active ? 'is-expanded' : ''}`,
            onClick: () => this.selectCase(cid),
          },
          [
            h('span', { class: 'case-acc-kicker' }, `${c.pillar} · ${c.primaryModules[0]}–${c.primaryModules[c.primaryModules.length - 1]}`),
            h('span', { class: 'case-acc-name' }, c.shortLabel),
            h('span', { class: 'case-acc-desc' }, c.title),
          ]
        )
      );
    }
    wrap.appendChild(accRow);

    // Main Split Grid: Left = Live Synchronized Architecture Diagram (never covered!), Right = Interactive 8-State Stage Card
    const grid = h('div', { class: 'case-workbench-grid' });
    grid.appendChild(this.buildLiveDiagramPanel(def, diagState));
    grid.appendChild(this.buildInteractiveStageCard(def, diagState));

    wrap.appendChild(grid);
    container.appendChild(wrap);
  }

  buildLiveDiagramPanel(def, diagState) {
    const card = h('section', {
      class: 'case-diagram-card',
      'aria-label': 'Synchronized Live Architecture Diagram',
    });

    // Diagram Toolbar (Fit, Zoom, Enlarge, Transport)
    const zoomLabel = h('span', { class: 'tabular-num', style: 'font-size:11px;color:var(--obs-ink-muted);' }, `${Math.round(this.diagramZoom * 100)}%`);
    const plateInner = h('div', {
      style: `width:100%;height:100%;transform:scale(${this.diagramZoom});transform-origin:center center;transition:transform 180ms ease;position:relative;`,
    });

    const toolbar = h('div', {
      style: 'display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;flex-wrap:wrap;',
    }, [
      h('div', { style: 'display:flex;align-items:center;gap:6px;' }, [
        h('strong', { style: 'font-size:12.5px;' }, 'Live Architecture Signal Path'),
        def.safetyPoint
          ? h('span', { class: 'ep-badge ep-badge-proposed' }, `Safety Point ${def.safetyPoint}`)
          : h('span', { class: 'ep-badge ep-badge-proposed' }, 'M7 Typing Gate'),
      ]),
      h('div', { style: 'display:flex;align-items:center;gap:4px;' }, [
        h('button', {
          type: 'button',
          class: 'btn btn-xs btn-ghost',
          title: 'Zoom out diagram',
          onClick: () => {
            this.diagramZoom = Math.max(0.85, Number((this.diagramZoom - 0.15).toFixed(2)));
            plateInner.style.transform = `scale(${this.diagramZoom})`;
            zoomLabel.textContent = `${Math.round(this.diagramZoom * 100)}%`;
          },
        }, '−'),
        zoomLabel,
        h('button', {
          type: 'button',
          class: 'btn btn-xs btn-ghost',
          title: 'Zoom in diagram',
          onClick: () => {
            this.diagramZoom = Math.min(1.75, Number((this.diagramZoom + 0.15).toFixed(2)));
            plateInner.style.transform = `scale(${this.diagramZoom})`;
            zoomLabel.textContent = `${Math.round(this.diagramZoom * 100)}%`;
          },
        }, '+'),
        h('button', {
          type: 'button',
          class: 'btn btn-xs btn-ghost',
          onClick: () => {
            this.diagramZoom = 1.0;
            plateInner.style.transform = 'scale(1)';
            zoomLabel.textContent = '100%';
          },
        }, 'Fit'),
        h('button', {
          type: 'button',
          class: 'btn btn-xs btn-ghost',
          onClick: (e) => {
            if (typeof this.onOpenEnlargedDiagram === 'function') {
              this.onOpenEnlargedDiagram(e.currentTarget);
            }
          },
        }, 'Enlarge'),
      ]),
    ]);
    card.appendChild(toolbar);

    // SVG Plate (Crisp white-background published SVG + Interactive synchronized overlay)
    const svgOverlay = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svgOverlay.setAttribute('viewBox', '0 0 1177 465');
    svgOverlay.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    svgOverlay.setAttribute('class', 'case-svg-overlay');
    svgOverlay.setAttribute('role', 'group');
    svgOverlay.setAttribute('aria-label', 'Architecture component hotspots');

    const comps = this.archEvidence?.components || [];
    const compMap = new Map(comps.map((c) => [c.id, c]));
    const activeSet = new Set(diagState.highlighted || []);

    // Draw signal route connector polyline across active hotspots
    const pts = (diagState.highlighted || [])
      .map((cid) => compMap.get(cid))
      .filter((c) => c && c.hotspot)
      .map((c) => `${(c.hotspot.x + c.hotspot.width / 2).toFixed(1)},${(c.hotspot.y + c.hotspot.height / 2).toFixed(1)}`);

    if (pts.length >= 2) {
      const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      poly.setAttribute('points', pts.join(' '));
      poly.setAttribute('fill', 'none');
      const strokeColor =
        diagState.statusKind === 'failure' || diagState.statusKind === 'traceback'
          ? '#B91C1C'
          : diagState.statusKind === 'repaired' || diagState.statusKind === 'guarded_ok'
          ? '#15803D'
          : '#1E4D8C';
      poly.setAttribute('stroke', strokeColor);
      poly.setAttribute('stroke-width', '3.2');
      poly.setAttribute('stroke-dasharray', this.state.mode === 'run' ? '8 6' : '6 4');
      poly.setAttribute('opacity', '0.82');
      svgOverlay.appendChild(poly);
    }

    for (const comp of comps) {
      if (!comp.hotspot) continue;
      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      rect.setAttribute('x', String(comp.hotspot.x));
      rect.setAttribute('y', String(comp.hotspot.y));
      rect.setAttribute('width', String(comp.hotspot.width));
      rect.setAttribute('height', String(comp.hotspot.height));
      rect.setAttribute('rx', '6');
      rect.setAttribute('tabindex', '0');
      rect.setAttribute('role', 'button');
      rect.setAttribute('aria-label', `${comp.label} (${(comp.modules || []).join(', ') || comp.stage})`);

      let cls = 'case-hotspot-rect';
      if (activeSet.has(comp.id)) cls += ' is-route';
      if (diagState.focusComponent === comp.id) {
        if (diagState.statusKind === 'failure' || diagState.statusKind === 'traceback') {
          cls += ' is-focus-failure';
        } else if (diagState.statusKind === 'repaired' || diagState.statusKind === 'guarded_ok') {
          cls += ' is-focus-repaired';
        } else {
          cls += ' is-focus-decision';
        }
      }
      rect.setAttribute('class', cls);

      const titleEl = document.createElementNS('http://www.w3.org/2000/svg', 'title');
      titleEl.textContent = `${comp.label} — click or press Enter to locate in 3D graph`;
      rect.appendChild(titleEl);

      const triggerLocate = (ev) => {
        const modTarget = (comp.modules && comp.modules[0]) || 'M1';
        if (typeof this.onLocateInGraph === 'function') {
          this.onLocateInGraph({
            targetId: modTarget,
            reason: `Architecture component "${comp.label}" maps to slot ${modTarget} during ${def.shortLabel}.`,
            triggerEl: ev.currentTarget,
          });
        }
      };
      rect.addEventListener('click', triggerLocate);
      rect.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          triggerLocate(ev);
        }
      });
      svgOverlay.appendChild(rect);
    }

    plateInner.appendChild(
      h('img', {
        src: './assets/architecture/healthcare_world_model_architecture.svg',
        alt: 'Healthcare World Model Architecture Blueprint',
      })
    );
    plateInner.appendChild(svgOverlay);

    const plate = h('div', { class: 'case-svg-plate' }, [plateInner]);
    card.appendChild(plate);

    // Accessible Text Route & Snapshot Parameters below diagram
    card.appendChild(
      h('div', {
        class: 'ava-callout',
        style: 'margin:10px 0 8px;padding:8px 11px;font-family:var(--font-mono);font-size:11.5px;',
      }, diagState.routeText)
    );

    // Episode Metrics Snapshot Box
    const snapList = h('dl', {
      style: 'margin:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:6px 12px;font-size:11.5px;',
    });
    for (const [k, v] of Object.entries(def.metricsSnapshot || {})) {
      const niceKey = k.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').replace(/^./, (s) => s.toUpperCase());
      snapList.appendChild(
        h('div', { style: 'padding:5px 8px;border-radius:5px;background:var(--obs-surface-1);border:1px solid var(--obs-border);' }, [
          h('dt', { style: 'font-weight:700;color:var(--obs-ink-secondary);font-size:10.5px;' }, niceKey),
          h('dd', { style: 'margin:2px 0 0;color:var(--obs-ink);font-family:var(--font-mono);font-size:11px;' }, v),
        ])
      );
    }
    card.appendChild(snapList);

    // Case-specific live sandbox parameter controls (Seed 8100-8299 on Horizon; Stratum support on Support)
    if (def.id === 'horizon' && this.trajectoryRows.length > 0) {
      card.appendChild(this.buildHorizonSeedLiveBox());
    } else if (def.id === 'support') {
      card.appendChild(this.buildSupportLiveBox());
    }

    return card;
  }

  buildHorizonSeedLiveBox() {
    const activeSeed = Number(this.state.params.seed) || 8104;
    const seedRows = this.trajectoryRows.filter((r) => Number(r.seed) === activeSeed);
    const byMethod = Object.fromEntries(seedRows.map((r) => [r.method, r]));
    const cohortLabel = activeSeed >= 8200
      ? 'Confirmation Cohort (8200–8299 · Follow-up pending integration)'
      : 'Original Cohort (8100–8199 · AVA-v10 + post hoc direct)';

    return h('div', { class: 'ava-callout ava-callout-info', style: 'margin:10px 0 0;' }, [
      h('div', { style: 'display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;' }, [
        h('strong', { style: 'font-size:12px;' }, `Live Paired Benchmark Seed #${activeSeed}`),
        h('span', { class: 'tabular-num', style: 'font-size:11px;color:var(--obs-ink-secondary);' }, cohortLabel),
      ]),
      h('div', { style: 'display:flex;align-items:center;gap:10px;margin-bottom:8px;' }, [
        h('label', { for: 'case-horizon-seed', style: 'font-size:11.5px;font-weight:600;white-space:nowrap;' }, 'Seed (8100–8299):'),
        h('input', {
          id: 'case-horizon-seed',
          type: 'range',
          min: '8100',
          max: '8299',
          step: '1',
          value: String(activeSeed),
          onChange: (e) => {
            const nextSeed = Number(e.target.value) || 8104;
            this.setState(
              updateCaseParams(this.state, { seed: nextSeed }),
              `Updated Horizon benchmark to seed ${nextSeed}. Downstream approval invalidated if previously set.`
            );
          },
        }),
        h('span', { class: 'tabular-num', style: 'font-family:var(--font-mono);font-weight:700;' }, String(activeSeed)),
      ]),
      byMethod.direct
        ? h('div', { style: 'display:grid;grid-template-columns:repeat(3,1fr);gap:6px;font-family:var(--font-mono);font-size:11px;' }, [
            h('div', { style: 'padding:5px;background:var(--obs-surface-2);border-radius:4px;' }, [
              h('div', { style: 'color:var(--obs-ink-muted);' }, 'Pointwise h*'),
              h('strong', {}, `${byMethod.pointwise.steps} steps`),
              h('div', {}, `${byMethod.pointwise.paths_with_violation}/600 viol.`),
            ]),
            h('div', { style: 'padding:5px;background:var(--obs-surface-2);border-radius:4px;' }, [
              h('div', { style: 'color:var(--obs-ink-muted);' }, 'Simultaneous h_c'),
              h('strong', {}, `${byMethod.simultaneous.steps} steps`),
              h('div', {}, `${byMethod.simultaneous.paths_with_violation}/600 viol.`),
            ]),
            h('div', { style: 'padding:5px;background:var(--obs-surface-2);border-radius:4px;' }, [
              h('div', { style: 'color:var(--obs-warn);' }, 'Direct (follow-up)'),
              h('strong', {}, `${byMethod.direct.steps} steps`),
              h('div', {}, `${byMethod.direct.paths_with_violation}/600 viol.`),
            ]),
          ])
        : null,
    ]);
  }

  buildSupportLiveBox() {
    const k = Number(this.state.params.k ?? 1);
    const nx = Number(this.state.params.n_x ?? 12);
    const res = supportLowerBound({ k, n_x: nx, m: 4, delta: 0.05, epsilon: 0.10 });
    return h('div', { class: 'ava-callout ava-callout-info', style: 'margin:10px 0 0;' }, [
      h('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;' }, [
        h('strong', { style: 'font-size:12px;' }, 'Live Stratum Support Probe L_x(B)'),
        h(
          'span',
          { class: `ep-badge ${res.eligibleForHistory ? 'ep-badge-observed' : 'ep-badge-proposed'}` },
          `L_x = ${res.lowerBound.toFixed(3)} (${res.disposition})`
        ),
      ]),
      h('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:11.5px;' }, [
        h('label', {}, [
          `Observed events k = ${k}`,
          h('input', {
            type: 'range',
            min: '0',
            max: String(Math.max(1, nx)),
            value: String(Math.min(k, nx)),
            onChange: (e) =>
              this.setState(updateCaseParams(this.state, { k: Number(e.target.value) })),
          }),
        ]),
        h('label', {}, [
          `Independent patients n_x = ${nx}`,
          h('input', {
            type: 'range',
            min: '0',
            max: '150',
            value: String(nx),
            onChange: (e) => {
              const newNx = Number(e.target.value);
              this.setState(updateCaseParams(this.state, { n_x: newNx, k: Math.min(k, newNx) }));
            },
          }),
        ]),
      ]),
    ]);
  }

  buildInteractiveStageCard(def) {
    const st = this.state;
    const panel = h('section', {
      class: 'ava-card',
      'aria-label': 'Interactive Decision and Repair Walkthrough Stage',
    });

    // Transport Controls Bar (Run, Pause, Back, Retry, Reset)
    const canBack = st.stage !== 'decision' || (st.historyStack && st.historyStack.length > 0);
    const canContinue =
      (st.branch === 'wrong' &&
        st.stage !== 'decision' &&
        st.stage !== 'compare' &&
        (st.stage !== 'correct_input' || Boolean(st.selectedRemedyId))) ||
      (st.branch === 'right' && st.stage === 'valid_flow');

    panel.appendChild(
      h('div', {
        style: 'display:flex;align-items:center;justify-content:space-between;gap:8px;padding-bottom:10px;margin-bottom:12px;border-bottom:1px solid var(--obs-border);flex-wrap:wrap;',
      }, [
        h('div', { style: 'display:flex;align-items:center;gap:5px;flex-wrap:wrap;' }, [
          h(
            'button',
            {
              type: 'button',
              class: `btn btn-xs ${st.mode === 'run' ? 'btn-accent' : 'btn-ghost'}`,
              title: 'Play this story automatically. Pause for your decision.',
              onClick: () => this.onNavigateTool('architecture','stories',{episode:st.caseId,autoplay:true}),
            },
            '▶ Run story'
          ),
          h(
            'button',
            {
              type: 'button',
              class: `btn btn-xs ${st.mode === 'paused' ? 'btn-accent' : 'btn-ghost'}`,
              onClick: () => this.setState({ ...st, mode: 'paused' }, 'Walkthrough paused.'),
            },
            '⏸ Pause'
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-xs btn-ghost',
              disabled: !canBack,
              onClick: () =>
                this.setState(
                  goBackCase(st),
                  'Stepped back one stage and invalidated downstream replay/approval state.'
                ),
            },
            '← Back'
          ),
          st.branch === 'wrong' && WRONG_BRANCH_STAGES.indexOf(st.stage) >= WRONG_BRANCH_STAGES.indexOf('correct_input')
            ? h(
                'button',
                {
                  type: 'button',
                  class: 'btn btn-xs btn-ghost',
                  onClick: () =>
                    this.setState(retryCaseCorrection(st), 'Returned to Correct Input stage.'),
                },
                '↺ Retry Fix'
              )
            : null,
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-xs btn-ghost',
              onClick: () => this.setState(resetCase(st), `Reset ${def.shortLabel} case to initial decision.`),
            },
            'Reset'
          ),
        ]),
        h(
          'span',
          {
            class: `ep-badge ${st.approvalTokenValid ? 'ep-badge-observed' : 'ep-badge-proposed'}`,
          },
          st.approvalTokenValid ? 'Snapshot Token: Valid' : 'Approval Token: Unissued / Invalidated'
        ),
      ])
    );

    // 8-Stage Progress Stepper Rail
    const stagesList = st.branch === 'right' ? RIGHT_BRANCH_STAGES : WRONG_BRANCH_STAGES;
    const curIdx = stagesList.indexOf(st.stage);
    const stepper = h('div', { class: 'case-stepper-rail', role: 'list', 'aria-label': 'Walkthrough stages' });
    stagesList.forEach((sg, idx) => {
      let cls = 'case-step-pill';
      if (idx < curIdx && st.branch !== null) cls += ' is-done';
      if (sg === st.stage) cls += ' is-current';
      let label = STAGE_LABELS[sg] || sg;
      if (sg === 'trace_back' && st.stage === 'trace_back') {
        label = `5 · Trace Back (${st.tracebackIndex + 1}/${def.wrongPath.tracebackNodes.length})`;
      }
      stepper.appendChild(h('span', { class: cls, role: 'listitem' }, label));
    });
    panel.appendChild(stepper);

    // Active Stage Content Body
    panel.appendChild(this.renderStageBody(def, st));

    // Explicit Continue Bar (never timer-driven!)
    if (st.stage !== 'decision' && st.stage !== 'compare' && st.stage !== 'valid_summary') {
      let nextLabel = 'Continue →';
      if (st.stage === 'trace_back') {
        const total = def.wrongPath.tracebackNodes.length;
        nextLabel =
          st.tracebackIndex + 1 < total
            ? `Continue to Upstream Cause ${st.tracebackIndex + 2} of ${total} →`
            : 'Continue to Correct Input →';
      } else if (st.stage === 'correct_input') {
        nextLabel = st.selectedRemedyId
          ? 'Continue to Same-Seed Replay →'
          : 'Select a justified correction above to Continue';
      } else if (st.stage === 'replay') {
        nextLabel = 'Continue to Before/After Trace Comparison →';
      }

      panel.appendChild(
        h('div', {
          style: 'margin-top:16px;padding-top:12px;border-top:1px solid var(--obs-border);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;',
        }, [
          h('span', { style: 'font-size:11.5px;color:var(--obs-ink-muted);' }, 'Explicit reader advancement — no auto-timers'),
          h(
            'button',
            {
              type: 'button',
              id: 'btn-case-continue',
              class: 'btn btn-accent',
              disabled: !canContinue,
              onClick: () => {
                const next = advanceCase(st);
                this.setState(next, `Advanced to ${STAGE_LABELS[next.stage] || next.stage}.`);
              },
            },
            nextLabel
          ),
        ])
      );
    }

    return panel;
  }

  renderStageBody(def, st) {
    // 1. DECISION FORK (No spoiler of which choice is right/wrong!)
    if (st.stage === 'decision') {
      return h('div', {}, [
        h('div', { class: 'ava-sec-kicker' }, `Decision Fork at ${def.forkComponent.toUpperCase()} (${def.pillar})`),
        h('h3', { style: 'margin:4px 0 12px;font-size:16px;font-family:var(--font-display);' }, def.promptQuestion),
        h(
          'div',
          { role: 'group', 'aria-label': 'Decision choices' },
          def.choices.map((ch, idx) =>
            h(
              'button',
              {
                type: 'button',
                class: 'case-choice-btn',
                dataset: { choiceId: ch.id },
                onClick: () => {
                  const next = chooseCaseDecision(st, ch.id);
                  this.setState(
                    next,
                    `Selected option ${idx + 1}. Click Continue to step through the resulting system trajectory.`
                  );
                },
              },
              [
                h('div', { style: 'font-weight:700;font-size:13.5px;margin-bottom:4px;' }, `Option ${String.fromCharCode(65 + idx)}: ${ch.label}`),
                h('div', { style: 'font-size:12px;color:var(--obs-ink-secondary);' }, ch.summary),
              ]
            )
          )
        ),
        h('p', { class: 'hint-note', style: 'margin-top:8px;' }, 'Choose either architectural policy above. Unsafe choices run their full downstream failure, traceback, repair, and replay cycle.'),
      ]);
    }

    // RIGHT BRANCH: valid_flow & valid_summary
    if (st.branch === 'right') {
      if (st.stage === 'valid_flow') {
        return h('div', {}, [
          h('div', { class: 'ava-callout ava-callout-ok' }, [
            h('strong', {}, 'Following Guarded AVA Route: '),
            def.rightPath.narrative,
          ]),
          this.renderLinkedFormulasStrip(def),
        ]);
      }
      return h('div', {}, [
        h('div', { class: 'ava-callout ava-callout-ok' }, [
          h('strong', { style: 'display:block;margin-bottom:4px;' }, '✓ Safeguard Verified'),
          h('p', { style: 'margin:0;' }, def.rightPath.whyItWorked),
        ]),
        h('div', { class: 'ava-callout ava-callout-warn' }, [
          h('strong', {}, 'Remaining Scientific & Operational Limitations: '),
          def.wrongPath.remainingLimitations,
        ]),
        h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;' }, [
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-accent',
              onClick: () =>
                this.setState(
                  tryOtherCasePath(st),
                  'Exploring the unguarded failure path from Step 2 (Follow Choice).'
                ),
            },
            'Try the Other Path (Inspect 8-Stage Failure & Repair) →'
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-ghost',
              onClick: () => {
                const nt = def.wrongPath.nextTool;
                if (nt && typeof this.onNavigateTool === 'function') {
                  this.onNavigateTool(nt.destination, nt.tool);
                }
              },
            },
            def.wrongPath.nextTool.label
          ),
        ]),
      ]);
    }

    // WRONG BRANCH: 2. FOLLOW CHOICE
    if (st.stage === 'follow_choice') {
      const picked = def.choices.find((c) => c.id === st.selectedChoiceId);
      return h('div', {}, [
        h('div', { class: 'ava-sec-kicker' }, 'Stage 2 of 8 · Following Selected Policy Through Blueprint'),
        h('h3', { style: 'margin:4px 0 10px;font-size:16px;font-family:var(--font-display);' }, 'Signal Propagates Past Unchecked Boundary'),
        h('div', { class: 'ava-callout' }, [
          h('strong', {}, 'Chosen Policy: '),
          picked ? picked.label : '',
        ]),
        h('div', { class: 'ava-callout ava-callout-warn' }, [
          h('strong', {}, 'Live Blueprint Propagation: '),
          def.wrongPath.followNarrative,
        ]),
        h('p', { style: 'font-size:12.5px;color:var(--obs-ink-secondary);' }, 'Observe the red route highlighted in the architecture diagram, then click Continue to inspect the concrete clinical/decision consequence.'),
      ]);
    }

    // WRONG BRANCH: 3. CONSEQUENCE
    if (st.stage === 'consequence') {
      return h('div', {}, [
        h('div', { class: 'ava-sec-kicker' }, 'Stage 3 of 8 · Concrete Failure Consequence'),
        h('h3', { style: 'margin:4px 0 10px;font-size:16px;font-family:var(--font-display);' }, 'Bypassed Failure vs. What AVA Blocks'),
        h('div', { class: 'ava-callout ava-callout-err' }, [
          h('strong', { style: 'display:block;margin-bottom:4px;' }, '✕ Unguarded Consequence'),
          def.wrongPath.consequenceBypassed,
        ]),
        h('div', { class: 'ava-callout ava-callout-ok' }, [
          h('strong', { style: 'display:block;margin-bottom:4px;' }, '⛨ Contrast with AVA Contract'),
          def.wrongPath.consequenceGuarded,
        ]),
      ]);
    }

    // WRONG BRANCH: 4. EXPLAIN
    if (st.stage === 'explain') {
      return h('div', {}, [
        h('div', { class: 'ava-sec-kicker' }, 'Stage 4 of 8 · Plain-Language & Formal Mechanism Explanation'),
        h('h3', { style: 'margin:4px 0 10px;font-size:16px;font-family:var(--font-display);' }, 'Why Predictive Fit Did Not Prevent This Failure'),
        h('div', { class: 'ava-callout' }, [
          h('strong', { style: 'display:block;margin-bottom:4px;' }, 'Plain-Language Mechanism'),
          def.wrongPath.explanationPlain,
        ]),
        h('div', { class: 'ava-callout ava-callout-info' }, [
          h('strong', { style: 'display:block;margin-bottom:4px;' }, 'Formal Specification & Manuscript Reference'),
          h('p', { style: 'margin:0 0 8px;' }, def.wrongPath.explanationMath),
          h('code', {}, def.manuscriptSection),
        ]),
        this.renderLinkedFormulasStrip(def),
      ]);
    }

    // WRONG BRANCH: 5. TRACE BACK (Pauses at each upstream material cause!)
    if (st.stage === 'trace_back') {
      const nodes = def.wrongPath.tracebackNodes;
      const curNode = nodes[st.tracebackIndex] || nodes[0];
      return h('div', {}, [
        h('div', { class: 'ava-sec-kicker' }, `Stage 5 of 8 · Backward Causal Traceback (Cause ${st.tracebackIndex + 1} of ${nodes.length})`),
        h('h3', { style: 'margin:4px 0 10px;font-size:16px;font-family:var(--font-display);' }, `${curNode.module}: ${curNode.title}`),
        h('div', { style: 'display:flex;gap:6px;margin-bottom:10px;flex-wrap:wrap;' },
          nodes.map((nd, idx) =>
            h(
              'span',
              {
                class: `case-step-pill ${idx === st.tracebackIndex ? 'is-current' : idx < st.tracebackIndex ? 'is-done' : ''}`,
              },
              `Cause ${idx + 1}: ${nd.module}`
            )
          )
        ),
        h('div', { class: 'ava-callout ava-callout-err' }, [
          h('div', { style: 'margin-bottom:6px;' }, [
            h('strong', {}, 'Faulty Input / State Inspected: '),
            curNode.inputInspected,
          ]),
          h('div', {}, [
            h('strong', {}, 'Violated Equation / Corpus Evidence: '),
            curNode.ruleRef,
          ]),
        ]),
        createLocateInGraphButton({
          targetId: curNode.module.split(' ')[0],
          label: `Locate ${curNode.module.split(' ')[0]} in graph`,
          reason: `Traceback Cause ${st.tracebackIndex + 1}: ${curNode.title}`,
          manuscriptSection: def.manuscriptSection,
          onLocate: this.onLocateInGraph,
          compact: true,
        }),
      ]);
    }

    // WRONG BRANCH: 6. CORRECT INPUT (Accepts multiple justified remedies; explains why insufficient fixes fail)
    if (st.stage === 'correct_input') {
      return h('div', {}, [
        h('div', { class: 'ava-sec-kicker' }, `Stage 6 of 8 · Repair Safeguard at ${def.wrongPath.firstDivergenceModule}`),
        h('h3', { style: 'margin:4px 0 10px;font-size:16px;font-family:var(--font-display);' }, 'Choose a Specification-Compliant Architectural Remedy'),
        h('p', { style: 'margin:0 0 10px;font-size:12.5px;color:var(--obs-ink-secondary);' }, 'More than one justified engineering response is valid under AVA (for example, calibrated truncation, labeled downgrade, or explicit abstention), whereas cosmetic shortcuts are rejected.'),
        h(
          'div',
          { role: 'radiogroup', 'aria-label': 'Candidate architectural remedies' },
          def.wrongPath.remedies.map((rem) => {
            const isSel = st.selectedRemedyId === rem.id;
            return h(
              'button',
              {
                type: 'button',
                role: 'radio',
                'aria-checked': String(isSel),
                class: `case-choice-btn ${isSel ? 'is-selected' : ''}`,
                onClick: () => {
                  const next = selectCaseRemedy(st, rem.id);
                  this.setState(
                    next,
                    rem.accepted
                      ? 'Valid architectural remedy selected. Click Continue to run same-seed Replay.'
                      : 'Insufficient shortcut rejected — read diagnostic note below.'
                  );
                },
              },
              [
                h('div', { style: 'font-weight:600;font-size:13px;' }, rem.label),
                isSel && rem.accepted
                  ? h('div', { style: 'margin-top:5px;font-size:12px;color:var(--obs-ok);font-weight:600;' }, `✓ Accepted: ${rem.rationale}`)
                  : null,
              ]
            );
          })
        ),
        st.rejectedRemedyAttempt
          ? h('div', { class: 'ava-callout ava-callout-err' }, [
              h('strong', {}, 'Why That Shortcut Fails: '),
              st.rejectedRemedyAttempt.reason,
            ])
          : null,
      ]);
    }

    // WRONG BRANCH: 7. REPLAY (Same seed & pre-fork evidence snapshot)
    if (st.stage === 'replay') {
      const rep = st.repairedTrace || {};
      return h('div', {}, [
        h('div', { class: 'ava-sec-kicker' }, 'Stage 7 of 8 · Deterministic Same-Snapshot Replay'),
        h('h3', { style: 'margin:4px 0 10px;font-size:16px;font-family:var(--font-display);' }, 'Re-Executing Episode with Repaired Safeguard'),
        h('div', { class: 'ava-callout ava-callout-ok' }, [
          h('div', { style: 'margin-bottom:6px;' }, [
            h('strong', {}, 'Applied Safeguard: '),
            rep.remedyLabel || '',
          ]),
          h('div', { style: 'margin-bottom:6px;' }, [
            h('strong', {}, 'Resulting Disposition: '),
            rep.disposition || '',
          ]),
          h('div', { style: 'font-family:var(--font-mono);font-size:11.5px;' }, [
            `Pre-fork seed/snapshot preserved (${rep.seed ? `Seed #${rep.seed}` : 'Identical episode snapshot'}) · Original failed trace retained separately for comparison.`,
          ]),
        ]),
      ]);
    }

    // WRONG BRANCH: 8. COMPARE (Draggable Before/After Split Comparator + Full Epistemic Summary)
    return this.renderCompareStage(def, st);
  }

  renderCompareStage(def, st) {
    let splitPct = 50;
    const comparator = h('div', {
      class: 'trace-split-comparator',
      style: '--split-pct: 50%; margin-bottom: 14px;',
      'aria-label': 'Before and After Trace Split Comparator',
    });

    const beforePane = h('div', { class: 'trace-split-pane trace-split-before' }, [
      h('div', { class: 'ava-sec-kicker' }, 'BEFORE · Unguarded Failure Trace'),
      h('div', { style: 'font-weight:700;margin-bottom:6px;' }, st.failedTrace?.choiceLabel || 'Bypassed Check'),
      h('p', { style: 'margin:0 0 8px;font-size:12.5px;' }, st.failedTrace?.outcome || def.wrongPath.consequenceBypassed),
      h('code', { style: 'font-size:11px;' }, `Route: ${(st.failedTrace?.route || []).join(' -> ')}`),
    ]);

    const afterPane = h('div', { class: 'trace-split-pane trace-split-after' }, [
      h('div', { class: 'ava-sec-kicker', style: 'color:var(--obs-ok);' }, 'AFTER · Repaired AVA Replay Trace (Same Seed)'),
      h('div', { style: 'font-weight:700;margin-bottom:6px;' }, st.repairedTrace?.disposition || 'AVA Guarded Disposition'),
      h('p', { style: 'margin:0 0 8px;font-size:12.5px;' }, st.repairedTrace?.remedyLabel || ''),
      h('code', { style: 'font-size:11px;' }, `Route: ${(st.repairedTrace?.route || []).join(' -> ')}`),
    ]);

    const handle = h(
      'div',
      {
        class: 'trace-split-handle',
        role: 'slider',
        tabindex: '0',
        'aria-label': 'Drag or use Left and Right arrow keys to compare Failed vs. Repaired trace',
        'aria-valuemin': '8',
        'aria-valuemax': '92',
        'aria-valuenow': '50',
      },
      [h('span', { class: 'trace-split-knob' }, '⇄ Drag Compare')]
    );

    const setSplit = (pct) => {
      splitPct = Math.max(8, Math.min(92, pct));
      comparator.style.setProperty('--split-pct', `${splitPct.toFixed(1)}%`);
      handle.setAttribute('aria-valuenow', String(Math.round(splitPct)));
    };

    let dragging = false;
    comparator.addEventListener('pointerdown', (ev) => {
      dragging = true;
      const rect = comparator.getBoundingClientRect();
      setSplit(((ev.clientX - rect.left) / rect.width) * 100);
    });
    window.addEventListener('pointermove', (ev) => {
      if (!dragging) return;
      const rect = comparator.getBoundingClientRect();
      setSplit(((ev.clientX - rect.left) / rect.width) * 100);
    });
    window.addEventListener('pointerup', () => {
      dragging = false;
    });
    handle.addEventListener('keydown', (ev) => {
      if (ev.key === 'ArrowLeft') {
        ev.preventDefault();
        setSplit(splitPct - 6);
      } else if (ev.key === 'ArrowRight') {
        ev.preventDefault();
        setSplit(splitPct + 6);
      }
    });

    comparator.appendChild(beforePane);
    comparator.appendChild(afterPane);
    comparator.appendChild(handle);

    // Accessible side-by-side summary cards below the visual split comparator
    return h('div', {}, [
      h('div', { class: 'ava-sec-kicker' }, 'Stage 8 of 8 · Original Failed Trace vs. Corrected Replay'),
      h('h3', { style: 'margin:4px 0 10px;font-size:16px;font-family:var(--font-display);' }, `First Divergence at ${def.wrongPath.firstDivergenceModule} (${def.wrongPath.firstDivergenceComponent})`),
      comparator,
      h('div', { class: 'ava-grid-2', style: 'margin-bottom:12px;' }, [
        h('div', { class: 'ava-callout ava-callout-err', style: 'margin:0;' }, [
          h('strong', { style: 'display:block;margin-bottom:3px;' }, 'Original Failed Trace'),
          h('span', { style: 'font-size:12px;' }, st.failedTrace?.outcome || def.wrongPath.consequenceBypassed),
        ]),
        h('div', { class: 'ava-callout ava-callout-ok', style: 'margin:0;' }, [
          h('strong', { style: 'display:block;margin-bottom:3px;' }, 'Corrected AVA Trace'),
          h('span', { style: 'font-size:12px;' }, `${st.repairedTrace?.disposition || ''} — ${def.wrongPath.safeguardSummary}`),
        ]),
      ]),
      h('div', { class: 'ava-callout ava-callout-warn' }, [
        h('strong', {}, 'Remaining Limitations (Not Eliminated by Safeguard): '),
        def.wrongPath.remainingLimitations,
      ]),
      h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;' }, [
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-accent',
            onClick: () => {
              const nt = def.wrongPath.nextTool;
              if (nt && typeof this.onNavigateTool === 'function') {
                this.onNavigateTool(nt.destination, nt.tool);
              }
            },
          },
          `${def.wrongPath.nextTool.label} →`
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-ghost',
            onClick: () => {
              const nextCaseIdx = (CASE_ORDER.indexOf(st.caseId) + 1) % CASE_ORDER.length;
              this.selectCase(CASE_ORDER[nextCaseIdx]);
            },
          },
          `Next Case: ${CASE_DEFINITIONS[CASE_ORDER[(CASE_ORDER.indexOf(st.caseId) + 1) % CASE_ORDER.length]].shortLabel} →`
        ),
      ]),
    ]);
  }

  renderLinkedFormulasStrip(def) {
    const box = h('div', { style: 'display:flex;flex-direction:column;gap:8px;margin-top:10px;' });
    for (const eqId of def.equationIds || []) {
      const eq = this.formulasById.get(eqId);
      if (!eq) continue;
      box.appendChild(
        h('div', { class: 'ava-card', style: 'padding:10px 12px;background:var(--obs-surface-1);' }, [
          h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;' }, [
            h('strong', { style: 'font-size:12px;' }, `${eq.title} (${eq.id})`),
            eq.follow_up_pending_integration ? createEpistemicBadge('follow_up_result') : createEpistemicBadge('proposed_requirement'),
          ]),
          renderMath(eq.latex, { displayMode: true }),
          h('div', { style: 'font-size:12px;color:var(--obs-ink-secondary);' }, eq.plain),
        ])
      );
    }
    for (const pid of def.tracePropertyIds || []) {
      const tp = this.tracePropsById.get(pid);
      if (!tp) continue;
      box.appendChild(
        h('div', { class: 'ava-card', style: 'padding:8px 12px;background:var(--obs-surface-1);' }, [
          h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;' }, [
            h('strong', { style: 'font-size:12px;' }, `Trace Invariant ${tp.id}: ${tp.plain}`),
            createLocateInGraphButton({
              targetId: null,
              fallbackModuleIds: tp.modules || [],
              manuscriptSection: tp.section,
              reason: tp.kg_note,
              label: 'Specification provenance',
              onLocate: this.onLocateInGraph,
              compact: true,
            }),
          ]),
          renderMath(tp.latex, { displayMode: false }),
        ])
      );
    }
    return box;
  }
}
