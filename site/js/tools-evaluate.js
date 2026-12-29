/**
 * Evaluate & Resources Destination Tools (`site/js/tools-evaluate.js`):
 *   - Tool 2: Build Your Own World Model (M1–M10 pointer + keyboard slot composer, live timing,
 *             unit [mg/dL vs. mmol/L] & semantic contract checks, JSON/SVG export, 1-click transfer to Tool 9)
 *   - Tool 9: Review Your Architecture (14-item diagnostic questionnaire accepting Unknown answers,
 *             rule explanations, exportable AVA diagnostic report — explicitly NOT clinical certification)
 *   - Resources & Dataset v2.0.0 Hub (prominent ZIP download with SHA-256 checksum, filtered public
 *             allowlist exporter, reconciled formula index, and model-panel vs. internal appraisal transparency)
 */

import { AVADataStore } from './data-store.js';
import {
  h,
  clearChildren,
  renderMath,
  copyWithMorph,
  triggerDownload,
  createEpistemicBadge,
  createLocateInGraphButton,
  showToast,
} from './ui-utils.js';

const SLOT_OPTIONS = {
  M1: {
    label: 'M1 · Data Adapters & Provenance',
    choices: [
      { id: 'dual_filtration', name: 'Dual (t_acq, t_av) Released-Filtration Adapter', clock: 't_av_filtered', provenance: true, avaOk: true },
      { id: 'specimen_grid', name: 'Specimen-Time Uniform Grid Resampler (t_acq only)', clock: 't_acq_leaky', provenance: false, avaOk: false },
    ],
  },
  M2: {
    label: 'M2 · Observation Encoders & Fusion',
    choices: [
      { id: 'enc_mmol', name: 'Availability-Aware Multimodal Encoder (outputs mmol/L SI)', outUnit: 'mmol/L', masked: true, avaOk: true },
      { id: 'enc_mgdl', name: 'Legacy Clinical Encoder (outputs mg/dL)', outUnit: 'mg/dL', masked: true, avaOk: true },
    ],
  },
  M3: {
    label: 'M3 · State & Belief-State Service',
    choices: [
      { id: 'checkpoint_filter', name: 'Bayesian Release Filter with Checkpoint Replay', expectsClock: 't_av_filtered', replay: true, avaOk: true },
      { id: 'static_window_rnn', name: 'Fixed-Window Hidden State (no out-of-order replay)', expectsClock: 'any', replay: false, avaOk: false },
    ],
  },
  M4: {
    label: 'M4 · Typed Actions, Schedules & Support',
    choices: [
      { id: 'hoeffding_support', name: 'Typed Action Service + Hoeffding L_x(B) >= ε & History Bridge', supportGate: true, typedUnits: true, avaOk: true },
      { id: 'raw_action_vec', name: 'Untyped Action Vector (global min/max clip only)', supportGate: false, typedUnits: false, avaOk: false },
    ],
  },
  M5: {
    label: 'M5 · Pluggable State Dynamics & Emission',
    choices: [
      { id: 'hybrid_ode_mmol', name: 'Hybrid Mechanistic ODE + Residual Predictor (expects mmol/L)', inUnit: 'mmol/L', kind: 'hybrid_ode', uq: true, avaOk: true },
      { id: 'neural_latent_mmol', name: 'Learned Latent World Model Kernel (expects mmol/L)', inUnit: 'mmol/L', kind: 'neural', uq: true, avaOk: true },
      { id: 'scm_mgdl', name: 'Structural Causal Transition Kernel (expects mg/dL)', inUnit: 'mg/dL', kind: 'scm', uq: true, avaOk: true },
    ],
  },
  M6: {
    label: 'M6 · Rollout & Predictive-Query Service',
    choices: [
      { id: 'conformal_direct', name: 'Conformal Trajectory Horizon Gate (Simultaneous / Direct h_use)', horizonGate: true, abstainsOut: true, avaOk: true },
      { id: 'free_autoregressive', name: 'Unbounded Open-Loop Autoregressive Rollout (fixed 40 steps)', horizonGate: false, abstainsOut: false, avaOk: false },
    ],
  },
  M7: {
    label: 'M7 · Outcome Readouts & Causal Typing',
    choices: [
      { id: 'typed_gformula', name: 'Sequential g-Computation Readout + Id(q) Causal Typing Gate', causalGate: true, mode: 'typed', avaOk: true },
      { id: 'associational_head', name: 'Action-Conditioned Readout Head (no Id(q) gate)', causalGate: false, mode: 'associational', avaOk: false },
    ],
  },
  M8: {
    label: 'M8 · Replaceable Planner or Policy',
    choices: [
      { id: 'eligible_penalized_planner', name: 'Penalized Planner J(g; b_t) Restricted to Eligible Set F', requiresCausalAndSupport: true, active: true, avaOk: true },
      { id: 'unconstrained_rl', name: 'Unconstrained Model-Based RL Policy (ranks all actions)', requiresCausalAndSupport: false, active: true, avaOk: false },
      { id: 'none_forecast_only', name: 'No Planner Installed (Q0–Q3 Forecast/Contrast Only)', requiresCausalAndSupport: false, active: false, avaOk: true },
    ],
  },
  M9: {
    label: 'M9 · Safety, Guardrails & Drift Monitor',
    choices: [
      { id: 'hard_guard_and_drift', name: 'Non-Waivable Hard Guard(g̃) + Matured-Window Drift Monitor D_t', hardGuard: true, driftMonitor: true, avaOk: true },
      { id: 'soft_reward_penalty', name: 'Soft Reward Penalty Only (no hard feasibility set or drift alarm)', hardGuard: false, driftMonitor: false, avaOk: false },
    ],
  },
  M10: {
    label: 'M10 · Clinician Authority & Release Governance',
    choices: [
      { id: 'atomic_snapshot_token', name: 'Snapshot-Bound Single-Use Approval Token + Durable Trace (Alg. 1)', atomicApproval: true, pinnedRelease: true, avaOk: true },
      { id: 'boolean_ui_checkbox', name: 'Boolean "Clinician Approved" Flag (no snapshot/retry binding)', atomicApproval: false, pinnedRelease: false, avaOk: false },
    ],
  },
};

const COMPOSER_PRESETS = {
  ava_reference: {
    label: 'AVA Reference Advisory Blueprint (All Contracts Green)',
    slots: {
      M1: 'dual_filtration', M2: 'enc_mmol', M3: 'checkpoint_filter', M4: 'hoeffding_support',
      M5: 'hybrid_ode_mmol', M6: 'conformal_direct', M7: 'typed_gformula', M8: 'eligible_penalized_planner',
      M9: 'hard_guard_and_drift', M10: 'atomic_snapshot_token',
    },
  },
  typical_published_l4: {
    label: 'Typical Published L4 World Model (60/95 Action-Conditioned, Missing Gates)',
    slots: {
      M1: 'specimen_grid', M2: 'enc_mmol', M3: 'static_window_rnn', M4: 'raw_action_vec',
      M5: 'neural_latent_mmol', M6: 'free_autoregressive', M7: 'associational_head', M8: 'unconstrained_rl',
      M9: 'soft_reward_penalty', M10: 'boolean_ui_checkbox',
    },
  },
  unit_and_clock_bug: {
    label: 'Subtle Interface Bug: mg/dL → mmol/L Unit Mismatch + Clock Leak',
    slots: {
      M1: 'specimen_grid', M2: 'enc_mgdl', M3: 'checkpoint_filter', M4: 'hoeffding_support',
      M5: 'hybrid_ode_mmol', M6: 'conformal_direct', M7: 'typed_gformula', M8: 'eligible_penalized_planner',
      M9: 'hard_guard_and_drift', M10: 'atomic_snapshot_token',
    },
  },
};

const REVIEW_QUESTIONS = [
  { id: 'q_filtration', pillar: 'Validity (M1 · P2)', question: 'Does intake distinguish specimen acquisition time (t_acq) from electronic availability time (t_av) and block t_av > t during both training and inference?', ruleRef: 'Eq. (eq:filtration) & phi_3: prevents temporal look-ahead leakage.' },
  { id: 'q_replay', pillar: 'Validity (M3)', question: 'When delayed observations post out of order, does belief assimilation replay from an earlier state checkpoint without overwriting observed provenance with simulated states?', ruleRef: 'Eq. (belief_update) & phi_2: preserves observed-vs-simulated record boundary.' },
  { id: 'q_units', pillar: 'Contracts (M1–M5)', question: 'Are measurement units (e.g., mg/dL vs. mmol/L, mcg/kg/min), sampling cadences, and missingness processes verified across every encoder-to-dynamics boundary?', ruleRef: 'Eq. (contract_refinement): assume-guarantee interface compatibility.' },
  { id: 'q_estimand', pillar: 'Answerability (M7 · P4)', question: 'If the model answers interventional "what-if" or regime-comparison queries (Q2/Q3), is the target causal estimand explicitly declared?', ruleRef: 'Eq. (eq:q2) & causal.estimand (only 1/95 analyzed papers satisfy under main rule).' },
  { id: 'q_identification', pillar: 'Answerability (M7 · P4)', question: 'Is there a scope-matched causal identification argument (consistency, sequential exchangeability given released history, positivity) with sensitivity checks—or else automatic downgrade to labeled association / abstention?', ruleRef: 'Eq. (eq:typing), Prop. 1 & phi_5: action conditioning never establishes Id(q) = 1.' },
  { id: 'q_support', pillar: 'Validity (M4 · P5)', question: 'Are candidate actions screened by a context-conditioned support lower bound L_x(B) >= ε over independent patients with a documented bridge from stratum x to individual history H_t?', ruleRef: 'Eq. (support_lower_bound) & phi_6: global dose clipping is insufficient.' },
  { id: 'q_horizon', pillar: 'Validity (M6 · P3)', question: 'Is the multi-step forecast stopping horizon h_use calibrated on complete held-out trajectories (rather than 1-step RMSE or a hard-coded length clamp), with explicit abstention beyond h_use?', ruleRef: 'Eqs. (simultaneous_horizon) / follow-up (direct_first_exceedance) & phi_7, phi_8.' },
  { id: 'q_calibration', pillar: 'Validity (M6 · P3)', question: 'Are predictive uncertainty sets / intervals empirically evaluated for coverage and sharpness on held-out patients from separate splits?', ruleRef: 'Audit check evaluation.E5 (10/95 analyzed papers).' },
  { id: 'q_planner', pillar: 'Safe Planning (M8 · P5)', question: 'Does the planner optimize an uncertainty-penalized criterion J(g; b_t) strictly inside eligible regimes, backed by an independent mismatched-dynamics exploitation stress test?', ruleRef: 'Eq. (eq:planning) & Table E3 optimizer-curse benchmark.' },
  { id: 'q_hard_guard', pillar: 'Authority (M9 · P6)', question: 'Are clinical safety constraints and uncertainty caps enforced as non-waivable hard guards (present / revise / abstain) that no reward or penalty weight can override?', ruleRef: 'Eq. (eq:guard) & phi_4.' },
  { id: 'q_snapshot_approval', pillar: 'Authority (M10 · P6)', question: 'Is human clinician approval cryptographically/atomically bound to episode, action, proposal digest, current evidence snapshot, pinned release, expiry, and a single-use idempotent token?', ruleRef: 'Algorithm 1, Listing 2 & phi_1, phi_3, phi_9, phi_11.' },
  { id: 'q_drift_monitor', pillar: 'Lifecycle (M9/M10 · P6)', question: 'Does post-release monitoring report "insufficient evidence" until a prespecified matured outcome window fills, and automatically inhibit dispatch + trigger fallback when D_t crosses a look-adjusted threshold?', ruleRef: 'Eqs. (eq:drift), (drift_trigger) & phi_10.' },
];

export class EvaluateAndResourcesView {
  constructor({ onLocateInGraph, onSwitchEvaluateSubtool, onAnnounce }) {
    this.onLocateInGraph = onLocateInGraph;
    this.onSwitchEvaluateSubtool = onSwitchEvaluateSubtool;
    this.onAnnounce = onAnnounce;

    // Tool 2: Build Your Own World Model state
    this.composedSlots = { ...COMPOSER_PRESETS.ava_reference.slots };

    // Tool 9: Review Your Architecture state (accepts 'yes' | 'partial' | 'no' | 'unknown')
    this.reviewAnswers = Object.fromEntries(REVIEW_QUESTIONS.map((q) => [q.id, 'unknown']));
    this.reviewSystemName = 'Candidate Clinical Advisory World Model';

    // Resources Filtered Exporter state
    this.exportFilter = {
      subset: 'analyzed_95', // 'analyzed_95' | 'all_211'
      capability: 'all',
      actionConditionedOnly: false,
    };
  }

  // =========================================================================
  // TOOL 2: Build Your Own World Model
  // =========================================================================

  evaluateCompositionContracts() {
    const pick = (m) => SLOT_OPTIONS[m].choices.find((c) => c.id === this.composedSlots[m]) || SLOT_OPTIONS[m].choices[0];
    const s = Object.fromEntries(Object.keys(SLOT_OPTIONS).map((m) => [m, pick(m)]));

    const violations = [];
    const warnings = [];

    // 1. Unit contract check between M2 encoder output and M5 dynamics input (mg/dL vs. mmol/L!)
    if (s.M2.outUnit !== s.M5.inUnit) {
      violations.push({
        code: 'UNIT_CONTRACT_MISMATCH',
        pair: 'M2 → M5',
        message: `Encoder M2 emits glucose/labs in ${s.M2.outUnit}, whereas transition dynamics M5 expects ${s.M5.inUnit} (18× scale error; violates assume-guarantee refinement Eq. contract_refinement).`,
      });
    }

    // 2. Clock measurability contract between M1 and M3
    if (s.M1.clock === 't_acq_leaky') {
      violations.push({
        code: 'TEMPORAL_FILTRATION_LEAK',
        pair: 'M1 → M3',
        message: 'M1 indexes records by specimen collection time t_acq without release filtering, violating F^av_t measurability (P2, phi_3).',
      });
    }
    if (!s.M3.replay) {
      warnings.push('M3 lacks checkpoint replay for delayed out-of-order releases (Eq. belief_update).');
    }

    // 3. Horizon calibration contract at M6
    if (!s.M6.horizonGate) {
      violations.push({
        code: 'UNCALIBRATED_ROLLOUT_HORIZON',
        pair: 'M5 → M6',
        message: 'M6 runs unbounded multi-step rollouts without split-conformal stopping horizon h_use or out-of-horizon abstention (violates P3, phi_7, phi_8).',
      });
    }

    // 4. Causal typing & planner coupling (M7 -> M8)
    if (!s.M7.causalGate && s.M8.active) {
      violations.push({
        code: 'UNIDENTIFIED_EFFECT_PLANNING',
        pair: 'M7 → M8',
        message: 'M7 lacks an Id(q) causal typing gate while M8 actively ranks interventions—confounded observational associations will be optimized as treatment effects (violates P4, phi_5).',
      });
    }

    // 5. Action support & hard guard (M4 / M8 / M9)
    if (s.M8.active && !s.M4.supportGate) {
      violations.push({
        code: 'UNSUPPORTED_ACTION_SEARCH',
        pair: 'M4 → M8',
        message: 'M4 lacks conservative support lower bound L_x(B) >= ε, exposing M8 to optimizer-curse extrapolation (violates P5, phi_6).',
      });
    }
    if (!s.M9.hardGuard) {
      violations.push({
        code: 'WAIVABLE_SOFT_PENALTY',
        pair: 'M8 → M9',
        message: 'M9 uses soft reward penalties instead of a non-waivable feasibility guard Guard(g̃) (violates Eq. eq:guard, phi_4).',
      });
    }

    // 6. Human authority & snapshot binding (M10)
    if (s.M8.active && !s.M10.atomicApproval) {
      violations.push({
        code: 'UNBOUND_BOOLEAN_APPROVAL',
        pair: 'M9 → M10',
        message: 'M10 stores approval as an unbound boolean flag, permitting stale dispatches after new labs arrive and duplicate dispatches on retry (violates Algorithm 1, phi_1, phi_3).',
      });
    }

    // Determine highest permitted query lattice level Q0..Q4
    let maxPermittedQuery = 'Blocked (Fix M1/M2/M5 intake & unit errors first)';
    if (!violations.some((v) => v.code === 'UNIT_CONTRACT_MISMATCH' || v.code === 'TEMPORAL_FILTRATION_LEAK')) {
      maxPermittedQuery = 'Q0 (Current Belief Summary b_t)';
      if (s.M6.horizonGate) {
        maxPermittedQuery = 'Q1 & Associational Q2 (Usual-Care & Labeled Associational Forecasts within h_use)';
        if (s.M7.causalGate && s.M4.supportGate) {
          maxPermittedQuery = 'Interventional Q2 & Q3 (Identified Same-Origin Regime Contrasts)';
          if (s.M8.active && s.M8.requiresCausalAndSupport && s.M9.hardGuard && s.M10.atomicApproval) {
            maxPermittedQuery = 'Q4 (Guarded Advisory Proposal with Snapshot-Bound Clinician Approval)';
          }
        }
      }
    }

    return { selections: s, violations, warnings, maxPermittedQuery };
  }

  renderBuildWorldModel(container) {
    clearChildren(container);
    const report = this.evaluateCompositionContracts();

    const wrap = h('div', { class: 'ava-container' });
    wrap.appendChild(
      h('div', { class: 'ava-sec-header' }, [
        h('div', {}, [
          h('div', { class: 'ava-sec-kicker' }, 'Tool 2 · Interactive Ten-Slot Architecture & Contract Composer'),
          h('h2', { class: 'ava-sec-title' }, 'Build Your Own World Model: Verify Timing, Units & Authority Contracts Live'),
          h(
            'p',
            { class: 'ava-sec-lead' },
            'Select concrete implementations for slots M1–M10 using pointer or keyboard controls. AVA’s assume-guarantee contract checker verifies unit compatibility (mg/dL vs. mmol/L), F^av_t measurability, causal typing, support bounds, and atomic approval bindings in real time.'
          ),
        ]),
        h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;' }, [
          ...Object.entries(COMPOSER_PRESETS).map(([, pr]) =>
            h(
              'button',
              {
                type: 'button',
                class: 'btn btn-xs btn-ghost',
                onClick: () => {
                  this.composedSlots = { ...pr.slots };
                  this.renderBuildWorldModel(container);
                },
              },
              pr.label
            )
          ),
        ]),
      ])
    );

    const grid = h('div', { class: 'ava-sidebar-layout', style: 'grid-template-columns: minmax(0, 1.15fr) minmax(340px, 0.85fr);' });

    // Left: 10 Slot Selectors (Keyboard + Pointer Accessible)
    const slotsCol = h('section', { class: 'ava-card' }, [
      h('h3', { style: 'margin:0 0 12px;font-family:var(--font-display);font-size:17px;' }, 'Compose Module Slots M1–M10'),
      ...Object.entries(SLOT_OPTIONS).map(([modId, meta]) =>
        h('div', { class: 'ava-field', style: 'padding-bottom:10px;border-bottom:1px solid var(--obs-border);' }, [
          h('div', { style: 'display:flex;justify-content:space-between;align-items:center;' }, [
            h('label', { for: `slot-${modId}` }, meta.label),
            createLocateInGraphButton({
              targetId: modId,
              label: 'Graph',
              reason: `Inspect published precedents for slot ${modId}`,
              onLocate: this.onLocateInGraph,
              compact: true,
            }),
          ]),
          h(
            'select',
            {
              id: `slot-${modId}`,
              class: 'ava-select',
              onChange: (e) => {
                this.composedSlots[modId] = e.target.value;
                this.renderBuildWorldModel(container);
              },
            },
            meta.choices.map((ch) =>
              h('option', { value: ch.id, selected: this.composedSlots[modId] === ch.id }, ch.name)
            )
          ),
        ])
      ),
    ]);

    // Right: Live Contract Verification Receipt + Export + Handoff to Review Your Architecture
    const auditCol = h('section', { class: 'ava-card' }, [
      h('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:6px;' }, [
        h('h3', { style: 'margin:0;font-family:var(--font-display);font-size:17px;' }, 'Assume-Guarantee Contract Verdict'),
        h(
          'span',
          { class: `ep-badge ${report.violations.length === 0 ? 'ep-badge-observed' : 'ep-badge-proposed'}` },
          report.violations.length === 0
            ? '✓ 0 Contract Violations'
            : `✕ ${report.violations.length} Contract Violation(s)`
        ),
      ]),

      h('div', { class: `ava-callout ${report.violations.length === 0 ? 'ava-callout-ok' : 'ava-callout-info'}` }, [
        h('strong', { style: 'display:block;margin-bottom:3px;' }, 'Highest Permitted Query Class (Q0–Q4 Lattice):'),
        report.maxPermittedQuery,
      ]),

      report.violations.length === 0
        ? h('div', { class: 'ava-callout ava-callout-ok' }, 'Every upstream guarantee satisfies its downstream module assumption across timing, SI units, horizon calibration, causal typing, support bounds, and snapshot-bound single-use approval.')
        : h(
            'div',
            {},
            report.violations.map((v) =>
              h('div', { class: 'ava-callout ava-callout-err' }, [
                h('strong', { style: 'display:block;margin-bottom:3px;' }, `[${v.pair}] ${v.code}`),
                v.message,
              ])
            )
          ),

      ...report.warnings.map((w) => h('div', { class: 'ava-callout ava-callout-warn' }, w)),

      h('div', { style: 'display:flex;flex-direction:column;gap:8px;margin-top:14px;' }, [
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-accent',
            onClick: () => {
              this.prefillReviewFromComposer(report);
              showToast('Transferred composed blueprint into Review Your Architecture.', 'success');
              if (typeof this.onSwitchEvaluateSubtool === 'function') {
                this.onSwitchEvaluateSubtool('review-architecture');
              }
            },
          },
          'Transfer Blueprint to Tool 9: Review Your Architecture →'
        ),
        h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;' }, [
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-sm btn-ghost',
              onClick: () =>
                triggerDownload(
                  JSON.stringify({ composedSlots: this.composedSlots, verdict: report }, null, 2),
                  'ava-composed-world-model.json'
                ),
            },
            'Export Blueprint JSON'
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-sm btn-ghost',
              onClick: () =>
                triggerDownload(
                  this.buildComposedSvgDiagram(report),
                  'ava-composed-world-model.svg',
                  'image/svg+xml;charset=utf-8'
                ),
            },
            'Export Architecture SVG'
          ),
        ]),
      ]),
    ]);

    grid.appendChild(slotsCol);
    grid.appendChild(auditCol);
    wrap.appendChild(grid);
    container.appendChild(wrap);
  }

  prefillReviewFromComposer(report) {
    const s = report.selections;
    this.reviewSystemName = 'Composed M1–M10 Blueprint (Transferred from Builder)';
    this.reviewAnswers = {
      q_filtration: s.M1.clock === 't_av_filtered' ? 'yes' : 'no',
      q_replay: s.M3.replay ? 'yes' : 'no',
      q_units: s.M2.outUnit === s.M5.inUnit ? 'yes' : 'no',
      q_estimand: s.M7.causalGate ? 'yes' : 'unknown',
      q_identification: s.M7.causalGate ? 'partial' : 'no', // Assumptions still require empirical study review!
      q_support: s.M4.supportGate ? 'yes' : 'no',
      q_horizon: s.M6.horizonGate ? 'yes' : 'no',
      q_calibration: s.M6.horizonGate ? 'partial' : 'unknown',
      q_planner: !s.M8.active ? 'yes' : s.M8.requiresCausalAndSupport ? 'yes' : 'no',
      q_hard_guard: s.M9.hardGuard ? 'yes' : 'no',
      q_snapshot_approval: s.M10.atomicApproval ? 'yes' : 'no',
      q_drift_monitor: s.M9.driftMonitor ? 'yes' : 'no',
    };
  }

  buildComposedSvgDiagram(report) {
    const rows = Object.entries(report.selections).map(([m, ch], idx) => {
      const y = 55 + idx * 38;
      const stroke = ch.avaOk ? '#15803D' : '#B91C1C';
      return `<g transform="translate(24,${y})">
        <rect width="752" height="30" rx="5" fill="#FFFFFF" stroke="${stroke}" stroke-width="1.8"/>
        <text x="12" y="20" font-family="monospace" font-size="12" fill="#151C26">${m}: ${ch.name.replace(/&/g, '&amp;')}</text>
      </g>`;
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 455" style="background:#F6F4EE">
      <text x="24" y="32" font-family="Georgia,serif" font-size="17" font-weight="bold" fill="#151C26">AVA Composed World Model — Max Permitted: ${report.maxPermittedQuery.replace(/&/g, '&amp;')}</text>
      ${rows.join('\n')}
    </svg>`;
  }

  // =========================================================================
  // TOOL 9: Review Your Architecture
  // =========================================================================

  renderReviewArchitecture(container) {
    clearChildren(container);
    const diag = this.computeDiagnosticReport();

    const wrap = h('div', { class: 'ava-container' });
    wrap.appendChild(
      h('div', { class: 'ava-sec-header' }, [
        h('div', {}, [
          h('div', { class: 'ava-sec-kicker' }, 'Tool 9 · Structured Epistemic & Governance Diagnostic'),
          h('h2', { class: 'ava-sec-title' }, 'Review Your Architecture Against AVA-v10 Requirements'),
          h(
            'p',
            { class: 'ava-sec-lead' },
            'Answer each architectural and empirical question below—"Unknown / Not yet assessed" is explicitly accepted and preserved separately from confirmed failures. Export a structured diagnostic covering permitted outputs, unresolved assumptions, missing evidence, validation tests, and authority limits.'
          ),
        ]),
        h('span', { class: 'ep-badge ep-badge-proposed' }, 'Engineering Diagnostic · Not Clinical Certification'),
      ])
    );

    const grid = h('div', { class: 'ava-sidebar-layout', style: 'grid-template-columns: minmax(0, 1.15fr) minmax(350px, 0.85fr);' });

    // Questionnaire Column
    const qCol = h('section', { class: 'ava-card' }, [
      h('div', { class: 'ava-field' }, [
        h('label', { for: 'rev-sys-name' }, 'System / Manuscript Under Review'),
        h('input', {
          id: 'rev-sys-name',
          class: 'ava-input',
          type: 'text',
          value: this.reviewSystemName,
          onInput: (e) => { this.reviewSystemName = e.target.value; },
        }),
      ]),
      ...REVIEW_QUESTIONS.map((q, idx) =>
        h('div', { style: 'padding:10px 0;border-bottom:1px solid var(--obs-border);' }, [
          h('div', { style: 'font-family:var(--font-mono);font-size:10.5px;color:var(--obs-signal);font-weight:700;' }, `${idx + 1}. ${q.pillar}`),
          h('div', { style: 'font-weight:600;font-size:13px;margin:3px 0 6px;' }, q.question),
          h('div', { style: 'font-size:11.5px;color:var(--obs-ink-secondary);margin-bottom:8px;' }, `Why AVA checks this: ${q.ruleRef}`),
          h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;', role: 'radiogroup', 'aria-label': q.question }, [
            ['yes', '✓ Yes (Verified)'],
            ['partial', '◐ Partial'],
            ['no', '✕ No (Absent)'],
            ['unknown', '? Unknown / Unassessed'],
          ].map(([val, lbl]) =>
            h(
              'button',
              {
                type: 'button',
                role: 'radio',
                'aria-checked': String(this.reviewAnswers[q.id] === val),
                class: `btn btn-xs ${this.reviewAnswers[q.id] === val ? 'btn-accent' : 'btn-ghost'}`,
                onClick: () => {
                  this.reviewAnswers[q.id] = val;
                  this.renderReviewArchitecture(container);
                },
              },
              lbl
            )
          )),
        ])
      ),
    ]);

    // Live Diagnostic Report Column
    const repCol = h('section', { class: 'ava-card' }, [
      h('h3', { style: 'margin:0 0 8px;font-family:var(--font-display);font-size:18px;' }, 'AVA Diagnostic Report'),
      h('div', { class: 'ava-callout ava-callout-warn', style: 'font-size:11.5px;' },
        'Scope Disclaimer: This diagnostic evaluates specification alignment with AVA-v10. It is NOT regulatory clearance, medical-device certification, or authorization for patient care.'
      ),
      h('div', { class: 'ava-callout ava-callout-info' }, [
        h('strong', { style: 'display:block;margin-bottom:3px;' }, 'Permitted Output Ceiling:'),
        diag.permittedOutputs,
      ]),
      this.renderDiagList('Confirmed Gaps / Blocking Failures', diag.blockingGaps, 'ava-callout-err'),
      this.renderDiagList('Unresolved / Unknown Assumptions to Audit', diag.unresolvedUnknowns, 'ava-callout-warn'),
      this.renderDiagList('Recommended Empirical Validation Tests', diag.validationTests, 'ava-callout'),
      h('div', { class: 'ava-callout' }, [
        h('strong', { style: 'display:block;margin-bottom:3px;' }, 'Operational Authority Limits:'),
        diag.authorityLimit,
      ]),
      h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;' }, [
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-sm btn-accent',
            onClick: () => triggerDownload(diag.markdown, 'ava-architecture-diagnostic-report.md', 'text/markdown;charset=utf-8'),
          },
          'Download Markdown Report (.md)'
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-sm btn-ghost',
            onClick: () => triggerDownload(JSON.stringify({ system: this.reviewSystemName, answers: this.reviewAnswers, diagnostic: diag }, null, 2), 'ava-architecture-diagnostic-report.json'),
          },
          'Download JSON Receipt'
        ),
      ]),
    ]);

    grid.appendChild(qCol);
    grid.appendChild(repCol);
    wrap.appendChild(grid);
    container.appendChild(wrap);
  }

  renderDiagList(title, items, cls) {
    if (!items.length) return null;
    return h('div', { class: `ava-callout ${cls}` }, [
      h('strong', { style: 'display:block;margin-bottom:4px;' }, `${title} (${items.length})`),
      h('ul', { style: 'margin:0;padding-left:18px;font-size:12px;' }, items.map((it) => h('li', {}, it))),
    ]);
  }

  computeDiagnosticReport() {
    const a = this.reviewAnswers;
    const blockingGaps = [];
    const unresolvedUnknowns = [];
    const validationTests = [];

    for (const q of REVIEW_QUESTIONS) {
      const v = a[q.id];
      if (v === 'no') blockingGaps.push(`${q.pillar}: ${q.question}`);
      else if (v === 'unknown' || v === 'partial') unresolvedUnknowns.push(`${q.pillar} (${v}): ${q.question}`);
    }

    if (a.q_filtration !== 'yes') validationTests.push('Run dual-timestamp audit comparing t_acq vs. t_av look-ahead sensitivity.');
    if (a.q_horizon !== 'yes' || a.q_calibration !== 'yes') validationTests.push('Execute split-conformal stopping horizon calibration on held-out patient trajectories.');
    if (a.q_identification !== 'yes') validationTests.push('Document sequential exchangeability & positivity premises + unmeasured-confounding sensitivity sweep (E1).');
    if (a.q_support !== 'yes' || a.q_planner !== 'yes') validationTests.push('Run mismatched-dynamics planner exploitation stress test & Hoeffding stratum support screen (E3).');
    if (a.q_snapshot_approval !== 'yes' || a.q_drift_monitor !== 'yes') validationTests.push('Verify atomic single-use snapshot approval invalidation & matured-window drift inhibition (E4).');

    let permittedOutputs = 'Abstain from clinical forecasting until M1 release-time filtration and unit contracts are verified.';
    if (a.q_filtration === 'yes' && a.q_units === 'yes') {
      permittedOutputs = 'Q0 Current State Summary only (multi-step horizon & calibration not yet verified).';
      if (a.q_horizon === 'yes' && a.q_calibration === 'yes') {
        permittedOutputs = 'Q1 Usual-Care Forecast & Labeled Associational Q2 within h_use (interventional effect labels prohibited until Id(q) = 1).';
        if (a.q_estimand === 'yes' && a.q_identification === 'yes' && a.q_support === 'yes') {
          permittedOutputs = 'Interventional Q2/Q3 Regime Contrasts within supported domain V_kappa.';
          if (a.q_planner === 'yes' && a.q_hard_guard === 'yes' && a.q_snapshot_approval === 'yes' && a.q_drift_monitor === 'yes') {
            permittedOutputs = 'Q4 Guarded Proposal Generation (proposer-only; external clinician authorization still mandatory before actuation).';
          }
        }
      }
    }

    const authorityLimit =
      a.q_snapshot_approval === 'yes' && a.q_hard_guard === 'yes'
        ? 'Proposer-only authority enforced: external clinician approval bound to current snapshot and single-use token required before every order.'
        : 'Advisory proposal dispatch NOT safe: unbound approval or missing hard guard risks stale, duplicate, or constraint-violating hand-offs.';

    const markdown = [
      `# AVA-v10 Architecture Diagnostic Report: ${this.reviewSystemName}`,
      `> **Non-Certification Notice:** Research & engineering diagnostic against AVA-v10 specifications. Not regulatory clearance or clinical deployment approval.`,
      `## Permitted Output Ceiling\n${permittedOutputs}`,
      `## Operational Authority Limit\n${authorityLimit}`,
      `## Confirmed Blocking Gaps (${blockingGaps.length})\n${blockingGaps.map((x) => `- ${x}`).join('\n') || '- None'}`,
      `## Unresolved / Unknown Assumptions (${unresolvedUnknowns.length})\n${unresolvedUnknowns.map((x) => `- ${x}`).join('\n') || '- None'}`,
      `## Recommended Validation Tests (${validationTests.length})\n${validationTests.map((x) => `- ${x}`).join('\n') || '- All primary AVA specification checks marked verified.'}`,
    ].join('\n\n');

    return { permittedOutputs, authorityLimit, blockingGaps, unresolvedUnknowns, validationTests, markdown };
  }

  // =========================================================================
  // RESOURCES DESTINATION & PUBLIC DATASET v2.0.0 HUB
  // =========================================================================

  async renderResourcesHub(container) {
    clearChildren(container);
    const [dlManifest, catalog, formulas, appraisal, e13Rows] = await Promise.all([
      AVADataStore.getDownloadManifest(),
      AVADataStore.getPapersCatalog(),
      AVADataStore.getFormulas(),
      AVADataStore.getInternalAppraisal(),
      AVADataStore.getAggregateTable('e13_seeded_defects.csv'),
    ]);

    const wrap = h('div', { class: 'ava-container' });

    wrap.appendChild(
      h('div', { class: 'ava-sec-header' }, [
        h('div', {}, [
          h('div', { class: 'ava-sec-kicker' }, 'Public Research Archive · Checksums · Reconciled Specifications'),
          h('h2', { class: 'ava-sec-title' }, 'AVA Public Dataset v2.0.0, Filtered Exporter & Governance Reference'),
          h(
            'p',
            { class: 'ava-sec-lead' },
            'Download the byte-deterministic public analysis archive (verified free of copyrighted PDFs, private workbooks, individual human appraisal ratings, local paths, and API keys) or export custom filtered subsets directly in your browser.'
          ),
        ]),
        h(
          'a',
          {
            href: `./${dlManifest.archive_relative_url}`,
            download: dlManifest.archive_filename,
            class: 'btn btn-accent',
          },
          `⬇ Download ${dlManifest.archive_filename} (${(dlManifest.compressed_bytes / 1024).toFixed(1)} KB)`
        ),
      ])
    );

    // Prominent Dataset v2.0.0 Card + Filtered Exporter Grid
    const topGrid = h('div', { class: 'ava-grid-2', style: 'margin-bottom:18px;' });

    topGrid.appendChild(
      h('section', { class: 'ava-card ava-spotlight-card', style: 'border-color:var(--obs-accent);' }, [
        h('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:6px;' }, [
          h('h3', { style: 'margin:0;font-family:var(--font-display);font-size:18px;' }, `${dlManifest.dataset} v${dlManifest.version}`),
          h('span', { class: 'ep-badge ep-badge-observed' }, `Snapshot #${dlManifest.snapshot_hash}`),
        ]),
        h('div', { class: 'ava-stat-row', style: 'margin-bottom:10px;' }, [
          h('div', { class: 'ava-stat-box' }, [
            h('div', { class: 'ava-stat-label' }, 'Paper Registry / Analyzed'),
            h('div', { class: 'ava-stat-value' }, `${dlManifest.counts.registered_records} / ${dlManifest.counts.analyzed_records}`),
            h('div', { class: 'ava-stat-note' }, '116 non-analyzed kept null'),
          ]),
          h('div', { class: 'ava-stat-box' }, [
            h('div', { class: 'ava-stat-label' }, 'Paired Trajectory Runs'),
            h('div', { class: 'ava-stat-value' }, `${dlManifest.counts.trajectory_rows}`),
            h('div', { class: 'ava-stat-note' }, '200 fits × 3 stopping rules'),
          ]),
          h('div', { class: 'ava-stat-box' }, [
            h('div', { class: 'ava-stat-label' }, 'Archive Size'),
            h('div', { class: 'ava-stat-value' }, `${(dlManifest.compressed_bytes / 1024).toFixed(1)} KB`),
            h('div', { class: 'ava-stat-note' }, `${(dlManifest.uncompressed_bytes / 1024).toFixed(0)} KB uncompressed`),
          ]),
        ]),
        h('div', { class: 'ava-callout', style: 'font-family:var(--font-mono);font-size:11px;word-break:break-all;' }, [
          h('strong', {}, 'SHA-256: '),
          dlManifest.sha256,
        ]),
        h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;' }, [
          h(
            'a',
            {
              href: `./${dlManifest.archive_relative_url}`,
              download: dlManifest.archive_filename,
              class: 'btn btn-sm btn-accent',
            },
            '⬇ Download Full v2.0.0 ZIP'
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-sm btn-ghost',
              onClick: (e) =>
                copyWithMorph(dlManifest.sha256, e.currentTarget, {
                  toastMessage: 'Copied archive SHA-256 checksum',
                  onAnnounce: this.onAnnounce,
                }),
            },
            'Copy SHA-256'
          ),
        ]),
        h('p', { class: 'hint-note', style: 'margin:10px 0 0;' },
          'Note: The full 40,324-node / 100,905-edge knowledge graph JSONL files live under site/data/graph/ with checksums in snapshot-manifest.json. Legacy website-data.zip (v1 5-CSV bundle) is credited as provenance only and superseded by trajectory_200.csv.'
        ),
      ])
    );

    // Filtered Public Allowlist Exporter
    const matchingRecs = catalog.records.filter((r) => {
      if (this.exportFilter.subset === 'analyzed_95' && !r.in_analyzed_95) return false;
      if (this.exportFilter.capability !== 'all' && r.capability_level !== this.exportFilter.capability) return false;
      if (this.exportFilter.actionConditionedOnly && !r.audit?.main?.['dynamics.action_conditioned']) return false;
      return true;
    });

    topGrid.appendChild(
      h('section', { class: 'ava-card' }, [
        h('h3', { style: 'margin:0 0 8px;font-family:var(--font-display);font-size:18px;' }, 'Filtered Public Corpus Exporter'),
        h('p', { style: 'margin:0 0 12px;font-size:12.5px;color:var(--obs-ink-secondary);' },
          'Slice the allowlisted paper catalog while preserving string IDs (001, A20, B080) and null semantics.'
        ),
        h('div', { class: 'ava-grid-2' }, [
          h('div', { class: 'ava-field' }, [
            h('label', { for: 'exp-subset' }, 'Denominator Subset'),
            h(
              'select',
              {
                id: 'exp-subset',
                class: 'ava-select',
                onChange: (e) => {
                  this.exportFilter.subset = e.target.value;
                  this.renderResourcesHub(container);
                },
              },
              [
                h('option', { value: 'analyzed_95', selected: this.exportFilter.subset === 'analyzed_95' }, '95 Analyzed Records'),
                h('option', { value: 'all_211', selected: this.exportFilter.subset === 'all_211' }, 'All 211 Registered Records'),
              ]
            ),
          ]),
          h('div', { class: 'ava-field' }, [
            h('label', { for: 'exp-cap' }, 'Capability Filter'),
            h(
              'select',
              {
                id: 'exp-cap',
                class: 'ava-select',
                onChange: (e) => {
                  this.exportFilter.capability = e.target.value;
                  this.renderResourcesHub(container);
                },
              },
              ['all', 'L0', 'L1', 'L2', 'L3', 'L4'].map((c) =>
                h('option', { value: c, selected: this.exportFilter.capability === c }, c === 'all' ? 'All Levels' : c)
              )
            ),
          ]),
        ]),
        h('label', { style: 'display:flex;gap:8px;align-items:center;font-size:12.5px;margin-bottom:14px;cursor:pointer;' }, [
          h('input', {
            type: 'checkbox',
            checked: this.exportFilter.actionConditionedOnly,
            onChange: (e) => {
              this.exportFilter.actionConditionedOnly = e.target.checked;
              this.renderResourcesHub(container);
            },
          }),
          'Action-conditioned transitions only (main rule)',
        ]),
        h('div', { class: 'ava-callout ava-callout-info', style: 'font-family:var(--font-mono);font-size:12px;' },
          `Matching allowlisted records ready to export: ${matchingRecs.length}`
        ),
        h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;' }, [
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-sm btn-accent',
              onClick: () => {
                triggerDownload(JSON.stringify(matchingRecs, null, 2), `ava-filtered-papers-${matchingRecs.length}.json`);
              },
            },
            `Download Filtered JSON (${matchingRecs.length})`
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-sm btn-ghost',
              onClick: () => {
                const header = 'paper_record_id,year,in_analyzed_95,capability_level,readiness_rung,n_modules,n_checks,source_url,title';
                const lines = matchingRecs.map((r) => [
                  r.paper_record_id,
                  r.year,
                  r.in_analyzed_95 ? '1' : '0',
                  r.capability_level ?? '',
                  r.readiness_rung ?? '',
                  r.n_modules ?? '',
                  r.n_checks ?? '',
                  `"${(r.source_url || '').replace(/"/g, '""')}"`,
                  `"${(r.title || '').replace(/"/g, '""')}"`,
                ].join(','));
                triggerDownload([header, ...lines].join('\n'), `ava-filtered-papers-${matchingRecs.length}.csv`, 'text/csv;charset=utf-8');
              },
            },
            `Download Filtered CSV (${matchingRecs.length})`
          ),
        ]),
      ])
    );

    wrap.appendChild(topGrid);

    // Model Panel vs. Internal Design Appraisal Transparency Card (Strictly Separated!)
    wrap.appendChild(
      h('div', { class: 'ava-grid-2', style: 'margin-bottom:18px;' }, [
        h('section', { class: 'ava-card' }, [
          h('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;' }, [
            h('h3', { style: 'margin:0;font-family:var(--font-display);font-size:17px;' }, '24-Model Automated Structured Review Panel'),
            createEpistemicBadge('observed_finding'),
          ]),
          h('p', { style: 'font-size:13px;color:var(--obs-ink-secondary);' },
            '24 distinct frontier and open-weight models evaluated seeded defect variants (72 responses per variant; statistical unit of inference is the model, n = 24, never individual repeated responses). On unseeded baseline V0, 43/44 Stage B flags targeted Understand causal/horizon boundaries.'
          ),
          h('div', { style: 'font-family:var(--font-mono);font-size:11.5px;' }, `Loaded E13 variants: ${e13Rows.length} rows (included in archive as e12_panel_agreement.csv & e13_seeded_defects.csv).`),
        ]),
        h('section', { class: 'ava-card' }, [
          h('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;' }, [
            h('h3', { style: 'margin:0;font-family:var(--font-display);font-size:17px;' }, 'Internal Design Appraisal (Aggregate-Only)'),
            createEpistemicBadge('observed_finding'),
          ]),
          h('p', { style: 'font-size:13px;color:var(--obs-ink-secondary);' },
            `${appraisal.attribution} (${appraisal.n_forms} forms completed; planned ${appraisal.planned_forms}). Mean per-form requirement index: ${appraisal.mean_requirement_index_pct}%. All ${appraisal.forms_identifying_understand_flaw}/3 identified an Understand flaw and all ${appraisal.forms_prioritizing_causal_validity}/3 prioritized causal validity.`
          ),
          h('div', { class: 'ava-callout ava-callout-warn', style: 'margin:0;font-size:11.5px;' },
            `${appraisal.comparison_note} Excluded from publication: ${appraisal.excluded_from_publication.join(', ')}.`
          ),
        ]),
      ])
    );

    // Archive Member Checksum Table & Reconciled Formula Index
    wrap.appendChild(
      h('details', { class: 'ava-card', style: 'margin-bottom:16px;' }, [
        h('summary', { style: 'cursor:pointer;font-weight:700;font-size:14px;' },
          `Inspect All ${dlManifest.members.length} Allowlisted Files & SHA-256 Checksums Inside ${dlManifest.archive_filename}`
        ),
        h('div', { class: 'ava-table-wrap', style: 'margin-top:10px;' }, [
          h('table', { class: 'ava-table tabular-num' }, [
            h('thead', {}, [h('tr', {}, [h('th', {}, 'Filename'), h('th', {}, 'Bytes'), h('th', {}, 'SHA-256')])]),
            h('tbody', {}, dlManifest.members.map((m) =>
              h('tr', {}, [
                h('td', {}, h('code', {}, m.filename)),
                h('td', {}, m.bytes.toLocaleString()),
                h('td', { style: 'font-family:var(--font-mono);font-size:11px;' }, m.sha256),
              ])
            )),
          ]),
        ]),
      ])
    );

    // Reconciled Equations & 11 Trace Properties Reference
    wrap.appendChild(
      h('section', { class: 'ava-card' }, [
        h('h3', { style: 'margin:0 0 10px;font-family:var(--font-display);font-size:18px;' },
          `Complete Reconciled AVA-v10 Equations (${formulas.equations.length}) & Trace Invariants (${formulas.trace_properties.length})`
        ),
        h('div', { class: 'ava-grid-2' }, formulas.equations.map((eq) =>
          h('div', { class: 'ava-card', style: 'padding:10px 12px;background:var(--obs-surface-1);' }, [
            h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;' }, [
              h('strong', { style: 'font-size:12.5px;' }, `${eq.title} (${eq.id})`),
              eq.follow_up_pending_integration ? createEpistemicBadge('follow_up_result') : h('code', {}, (eq.modules || []).join(', ') || 'Global'),
            ]),
            renderMath(eq.latex, { displayMode: true }),
            h('div', { style: 'font-size:12px;color:var(--obs-ink-secondary);' }, eq.plain),
          ])
        )),
      ])
    );

    container.appendChild(wrap);
  }
}
