/**
 * Experiments Destination Tools (`site/js/tools-experiments.js`):
 *   - Tool 1: Break the Architecture (inject 6 fault classes, dual-circuit Guarded AVA vs. Bypassed comparison)
 *   - Tool 3: Equation Playground (6 formula labs, Beginner/Researcher/Mathematical depth tiers,
 *             token-by-token hover explainer, active-recall study toggle, non-scored causal assumptions)
 *   - Tool 8: Reproducibility Lab (paired 600-row cohort browser strictly separated from genuine
 *             browser Web Worker forced-pendulum RFF ridge + conformal calibration reruns + Python download)
 */

import { AVADataStore } from './data-store.js';
import {
  supportLowerBound,
  confoundingCalculator,
  rolloutLipschitzCurve,
  evaluatePlannerAndGuard,
  evaluateDriftMonitor,
} from './math-engine.js';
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

const FAULT_CATALOG = [
  {
    id: 'leakage',
    label: '1. Temporal Look-Ahead Leakage',
    module: 'M1',
    safetyPoint: 1,
    invariant: 'phi_3',
    equationId: 'eq:filtration',
    caseId: 'release',
    manuscript: 'sec:prob_setting (Eq. eq:filtration)',
    bypassedFailure: 'Admits unreleased lab values (t_acq <= t < t_av) into b_t, inflating offline AUROC and causing live bedside state jumps.',
    avaGuardResponse: 'Safety Point 1 F^av_t filter excludes all tuples with t_av > t and schedules M3 checkpoint replay upon release.',
  },
  {
    id: 'confounding',
    label: '2. Unidentified Confounding Effect Label',
    module: 'M7',
    safetyPoint: null,
    invariant: 'phi_5',
    equationId: 'eq:typing',
    caseId: 'icu',
    manuscript: 'sec:method_answerability (Listing 1 & Prop. 1)',
    bypassedFailure: 'Publishes sign-reversed historical treatment association (+10.6% apparent harm) as an interventional effect.',
    avaGuardResponse: 'M7 causal typing gate verifies Id(q) = 0, blocks kind = effect, withholds M8 effect ranking, and downgrades or abstains.',
  },
  {
    id: 'thin_support',
    label: '3. Thin Action Support / Optimizer Curse',
    module: 'M4 / M8',
    safetyPoint: 2,
    invariant: 'phi_6',
    equationId: 'support_lower_bound',
    caseId: 'support',
    manuscript: 'sec:method_validity & Table E3',
    bypassedFailure: 'Planner exploits noisy optimistic tail in sparse stratum (k = 1, n_x = 12), incurring 16x higher regret (0.259 vs. 0.016).',
    avaGuardResponse: 'Safety Point 2 prunes regimes with L_x(B) < epsilon or missing history bridge before M8 ranking; M9 hard guard refuses waivers.',
  },
  {
    id: 'excess_horizon',
    label: '4. Uncalibrated Multi-Step Rollout Horizon',
    module: 'M6',
    safetyPoint: 3,
    invariant: 'phi_7',
    equationId: 'simultaneous_horizon',
    caseId: 'horizon',
    manuscript: 'sec:method_validity & MathComparison',
    bypassedFailure: 'Streams open-loop predictions out to step 24–40 past compounding tolerance tau = 0.25 without coverage bounds.',
    avaGuardResponse: 'Safety Point 3 truncates output at split-conformal stopping horizon h_use and issues bounded-time refusal disposition (phi_8).',
  },
  {
    id: 'post_release_drift',
    label: '5. Unmonitored Post-Release Distribution Drift',
    module: 'M9 / M10',
    safetyPoint: 6,
    invariant: 'phi_10',
    equationId: 'eq:drift',
    caseId: 'authority',
    manuscript: 'sec:method_authority (Eq. eq:drift)',
    bypassedFailure: 'Continues automated recommendation after hospital protocol shift pushes miscoverage far above 1 - c_nom.',
    avaGuardResponse: 'Safety Point 6 tracks D_t over matured outcomes (reporting insufficient evidence early) and inhibits dispatch on one-sided look alarm.',
  },
  {
    id: 'unbound_approval',
    label: '6. Unbound Boolean Approval & Network Retry',
    module: 'M10',
    safetyPoint: 5,
    invariant: 'phi_1',
    equationId: 'eq:guard',
    caseId: 'authority',
    manuscript: 'sec:app_algorithm (Algorithm 1) & Table E4',
    bypassedFailure: 'Commits stale order after new contraindication posts (up to 49.8% stale in E4) and duplicates order on retry (15.0%).',
    avaGuardResponse: 'Algorithm 1 atomic compare-and-consume verifies snapshot, digest, release, expiry, single-use token, and idempotency key.',
  },
];

const EQUATION_LABS = [
  {
    id: 'lab_confounding',
    title: '1. Causal Typing & Confounding Sign Reversal',
    eqId: 'eq:typing',
    secondaryEqId: 'eq:gformula',
    module: 'M7',
    latex: '\\mathrm{kind}\\big(\\alpha(q)\\big)=\\texttt{effect}\\ \\Rightarrow\\ \\mathrm{Id}(q)=1,\\qquad \\psi_{h_0}(g)=\\int m_K(h_K)\\prod_{k=0}^{K-1}p(dl_{k+1}\\mid h_k,a_k)\\Big|_{a_k=g_k(h_k)}',
    tokens: [
      { sym: 'kind(α(q)) = effect', plain: 'Labeling an output as a causal consequence of intervening rather than a historical correlation.' },
      { sym: 'Id(q) ∈ {0, 1}', plain: 'Boolean identification status. Never a continuous score because unmeasured confounding is untestable from passive fit.' },
      { sym: 'p(dl_{k+1} | h_k, a_k)', plain: 'Action-conditioned covariate kernel estimated on released observable history.' },
      { sym: 'Sequential Exchangeability', plain: 'Untestable structural assumption: no unrecorded common cause affects both treatment assignment and outcome.' },
    ],
    tiers: {
      beginner: 'Sicker ICU patients receive aggressive treatment more often. A model that accurately learns historical trajectories will see higher mortality after treatment unless baseline severity is both observed and adjusted for—so AVA blocks "treatment effect" labels whenever causal identification is unverified.',
      researcher: 'Even with zero 1-step generalization error on P(L_{k+1} | H_k, A_k), action-conditioned rollouts evaluate observational conditionals unless consistency, sequential exchangeability given released H_k, and positivity hold (Proposition 1).',
      mathematical: 'Under SCM M, interventional law P^{do(g)} coincides with the g-computation functional psi_{h_0}(g) iff Y^g _|_ A_k | H_k for all k < K and pi^b(g_k(H_k) | H_k) > 0 a.s. Because exchangeability is non-identifiable from P_{obs} alone, Id(q) is an indicator over declared structural premises, never an empirical metric.',
    },
  },
  {
    id: 'lab_filtration',
    title: '2. Released-Information Filtration (No Look-Ahead)',
    eqId: 'eq:filtration',
    module: 'M1',
    latex: '\\mathcal F^{av}_t=\\sigma\\big(\\{(o_j,t^{acq}_j): t^{av}_j\\le t\\}\\cup\\{a_k: t^{av,exec}_k\\le t\\}\\big)',
    tokens: [
      { sym: 't_j^{acq}', plain: 'Biological acquisition / specimen collection timestamp (e.g., blood drawn at 08:00).' },
      { sym: 't_j^{av}', plain: 'Electronic availability / chart release timestamp (e.g., lab posted at 08:45).' },
      { sym: 't (Query Clock)', plain: 'Decision time at which the world model must produce an answer without peeking into the future.' },
      { sym: 'F_t^{av}', plain: 'Sigma-algebra of information actually readable by clock t; delayed arrivals trigger M3 checkpoint replay at t_j^{av}.' },
    ],
    tiers: {
      beginner: 'A blood test drawn at 08:00 that finishes in the lab at 08:45 does not exist on the screen at 08:30. AVA checks the posting clock (08:45) before letting any measurement enter an 08:30 prediction.',
      researcher: 'Retrospective EHR tables often index events by specimen time t_acq, leaking 15–120 minutes of future lab results into training and evaluation. Only 2/95 analyzed papers model t_av explicitly.',
      mathematical: 'Admissible query functionals alpha(q) at decision epoch t must be F_t^{av}-measurable. When an out-of-order tuple (o_j, t_j^{acq}, t_j^{av}) arrives at t\' = t_j^{av} > t_j^{acq}, belief filter Filt replays state assimilation from stored checkpoint b_{t_j^{acq}^-}.',
    },
  },
  {
    id: 'lab_support',
    title: '3. Conservative Action-Support Lower Bound',
    eqId: 'support_lower_bound',
    module: 'M4',
    latex: 'L_x(B)=\\max\\left\\{0,\\hat p_x(B)-\\sqrt{\\frac{\\log(m/\\delta)}{2n_x}}\\right\\}\\ge\\varepsilon',
    tokens: [
      { sym: 'n_x (patients)', plain: 'Count of independent patients in context stratum x (repeated visits are not independent samples).' },
      { sym: 'p̂_x(B) = k / n_x', plain: 'Empirical frequency of action event or predefined dose interval B in fixed clinical units.' },
      { sym: 'm, δ', plain: 'Union-bound multiplicity m across stratum-event checks at familywise confidence 1 - δ.' },
      { sym: 'History Bridge', plain: 'Justification connecting coarse stratum probability to individual history H_t; without it, query abstains.' },
    ],
    tiers: {
      beginner: 'If a treatment was rarely tried in patients like yours, a model is guessing. This formula subtracts a safety margin for small sample sizes so planners cannot gamble on rare, noisy actions.',
      researcher: 'Point propensity estimates overestimate support in small strata and invite optimizer-curse exploitation (Table E3). L_x(B) enforces simultaneous finite-sample lower bounds across m stratum-action pairs.',
      mathematical: 'By Hoeffdings inequality and Boole union bound over m prespecified pairs, Pr(forall (x,B): pi^b(B | X=x) >= L_x(B)) >= 1 - delta under i.i.d. patient-level Bernoulli sampling. Passing L_x(B) >= epsilon still requires domination/constancy bridge to H_k and does not establish exchangeability.',
    },
  },
  {
    id: 'lab_horizon',
    title: '4. Rollout Compounding & Conformal Stopping Horizons',
    eqId: 'simultaneous_horizon',
    secondaryEqId: 'direct_first_exceedance',
    module: 'M6',
    latex: 'e_h\\le e_0\\Lambda^h+\\epsilon\\sum_{j=0}^{h-1}\\Lambda^{h-1-j},\\qquad T_i=\\min(\\{h:d_{ih}>\\tau\\}\\cup\\{H+1\\}),\\quad h_{\\rm dir}=T_{(\\lfloor(n+1)\\alpha\\rfloor)}-1',
    tokens: [
      { sym: 'Λ (Lipschitz factor)', plain: 'Per-step error amplification factor when open-loop predictions feed back into the next transition.' },
      { sym: 'r = ⌈(n+1)(1−α)⌉', plain: 'Simultaneous conformal rank (271 of 300 at α = 0.10) over linear-scaled trajectory maxima R_i = max_h d_{ih}/h.' },
      { sym: 'k = ⌊(n+1)α⌋', plain: 'Follow-up direct first-exceedance order statistic (30 of 300 at α = 0.10), avoiding linear-scale conservatism.' },
      { sym: 'Marginal Scope', plain: 'Covers exchangeable calibration + future trajectories marginally; gives NO conditional guarantee for a selected individual.' },
    ],
    tiers: {
      beginner: 'Small 1-step errors snowball across a 40-step forecast. Calibrating when to stop forecasting on held-out trajectories tells the world model the exact step where it must stop and abstain.',
      researcher: 'In trajectory_200.csv (600 paired rows), linear-envelope simultaneous calibration collapses median horizon to 1–1.5 steps (abstaining on ~20% of fits), whereas direct first-exceedance calibration (follow-up) achieves median 10 steps while keeping marginal path violations ~9.0–9.2% <= 10%.',
      mathematical: 'Because 1{exists j <= h : d_j > tau} = 1{T <= h}, split conformal order statistics on scalar stopping times T_1..T_n yield Pr(T_{new} <= T_{(k)}) <= k/(n+1) <= alpha without union bounds across steps. Note T_{(k)}-1 certifies stopping prefix only; retain envelope Q*s_h if magnitude intervals are required.',
    },
  },
  {
    id: 'lab_planning',
    title: '5. Penalized Planning & Non-Waivable Hard Guard',
    eqId: 'eq:guard',
    secondaryEqId: 'eq:planning',
    module: 'M8 / M9',
    latex: 'J(g;b_t)=\\mathbb E[C(\\tau,g)]+\\beta_{ep}U^{ep}(b_t,g),\\qquad \\mathrm{Guard}(\\tilde g)\\in\\{\\textsf{present},\\textsf{revise},\\textsf{abstain}\\}',
    tokens: [
      { sym: 'J(g; b_t)', plain: 'Expected clinical cost plus epistemic uncertainty penalty weight β_ep × U^ep, evaluated ONLY inside eligible set F.' },
      { sym: 'Feasible Set F', plain: 'Finite candidate regimes passing causal typing, horizon h <= h_use, support L_x >= ε, hard constraints G_j <= 0, and U^ep <= u_max.' },
      { sym: 'revise / abstain', plain: 'If proposal g̃ fails any gate, M9 selects minimizer of J over remaining F, or abstains when F is empty.' },
    ],
    tiers: {
      beginner: 'Safety rules are walls, not price tags. No matter how promising a treatment looks on average, a failed safety, support, or uncertainty cap cannot be bought off by tuning a penalty weight.',
      researcher: 'Soft RL reward penalties still permit dangerous out-of-distribution proposals when predicted reward spikes are large. Separating hard feasibility F (M9) from penalized ranking J (M8) eliminates out-of-support selections.',
      mathematical: 'Guard: G_decl -> {present, revise, abstain} acts lexicographically prior to J minimization. Revision re-verifies all predicates on current bound snapshot S_t with deterministic tie-breaking.',
    },
  },
  {
    id: 'lab_drift',
    title: '6. Post-Release Miscoverage Monitor & Look Trigger',
    eqId: 'eq:drift',
    secondaryEqId: 'drift_trigger',
    module: 'M9 / M10',
    latex: 'D_t=\\frac{1}{|W_t|}\\sum_{i\\in W_t}\\mathbf 1\\{Y_i^{\\rm obs}\\notin\\Gamma_i(q_i)\\}-(1-c_{\\rm nom})\\ >\\ \\sqrt{\\frac{\\log(1/\\delta_\\ell)}{2|W_t|}}',
    tokens: [
      { sym: '|W_t| (Matured Window)', plain: 'Count of matched forecasts whose clinical outcome window has fully matured under the forecast care regime.' },
      { sym: '1 − c_nom', plain: 'Target nominal miscoverage rate (e.g., 0.10 for 90% prediction sets Γ_i).' },
      { sym: 'δ_ℓ (Look Budget)', plain: 'Per-look false-alarm budget satisfying Σ_ℓ δ_ℓ <= δ across prespecified monitoring checks.' },
      { sym: 'Insufficient Evidence', plain: 'Mandatory pre-maturity state when |W_t| < W_min; never reported as zero drift.' },
    ],
    tiers: {
      beginner: 'Before enough patient outcomes finish, a newly deployed model has "insufficient evidence"—not "zero drift." Once enough outcomes arrive, exceeding the error bound automatically pauses dispatch.',
      researcher: 'Delayed clinical endpoints create silent blind spots right after release. Logging censored/unmatched cases separately and enforcing a prespecified matured-window floor prevents false reassurance.',
      mathematical: 'Under independent Bernoulli miscoverage indicators with mean <= 1 - c_nom across prespecified looks l = 1..L (even with overlapping windows W_t), one-sided Hoeffding + union bound controls familywise false alarm probability <= sum_l delta_l <= delta; alarm triggers phi_10 dispatch inhibition.',
    },
  },
];

export class ExperimentsToolsView {
  constructor({ onLocateInGraph, onNavigateCase, onAnnounce }) {
    this.onLocateInGraph = onLocateInGraph;
    this.onNavigateCase = onNavigateCase;
    this.onAnnounce = onAnnounce;

    // Tool 1 state: Break the Architecture
    this.activeFaults = new Set(['leakage', 'confounding']);

    // Tool 3 state: Equation Playground
    this.selectedLabId = 'lab_confounding';
    this.depthTier = 'researcher'; // 'beginner' | 'researcher' | 'mathematical'
    this.activeTokenIdx = 0;
    this.recallMode = false;
    this.labInputs = {
      // Confounding
      pHigh: 0.50,
      treatHigh: 0.80,
      treatLow: 0.20,
      mortTreatHigh: 0.30,
      mortTreatLow: 0.05,
      mortUntreatHigh: 0.40,
      mortUntreatLow: 0.08,
      consistencyHolds: true,
      exchangeabilityHolds: false,
      positivityHolds: true,
      // Filtration (minutes since 08:00)
      acqMin: 0, // 08:00
      avMin: 45, // 08:45
      queryMin: 30, // 08:30
      // Support
      k: 12,
      n_x: 60,
      m: 4,
      delta: 0.05,
      epsilon: 0.10,
      hasHistoryBridge: true,
      independentPatients: true,
      // Rollout
      e0: 0.0,
      eps: 0.02,
      lambda: 1.10,
      tolerance: 0.25,
      calN: 300,
      alpha: 0.10,
      // Planning
      betaEp: 2.0,
      uMax: 0.35,
      // Drift
      windowSize: 45,
      minMaturedWindow: 25,
      miscoveredCount: 11,
      cNom: 0.90,
      numLooks: 5,
    };

    // Tool 8 state: Reproducibility Lab
    this.reproSubTab = 'published_cohorts'; // 'published_cohorts' | 'live_worker'
    this.selectedCohort = 'original'; // 'original' | 'confirmation'
    this.inspectedSeed = 8104;
    this.workerParams = {
      seed: 8104,
      nTrain: 400,
      nCal: 300,
      nTest: 600,
      tolerance: 0.25,
      alpha: 0.10,
      noiseSd: 0.018,
      ridgeLambda: 0.002,
    };
    this.workerInstance = null;
    this.workerRunning = false;
    this.workerStatus = 'Idle — ready to run genuine browser-side Web Worker calibration.';
    this.workerProgress = 0;
    this.workerHistory = [];
    this.fixtureStatus = null;
  }

  selectEquationById(eqId) {
    const match = EQUATION_LABS.find((l) => l.eqId === eqId || l.secondaryEqId === eqId);
    if (match) this.selectedLabId = match.id;
  }

  // =========================================================================
  // TOOL 1: Break the Architecture
  // =========================================================================

  renderBreakArchitecture(container) {
    clearChildren(container);
    const wrap = h('div', { class: 'ava-container' });

    wrap.appendChild(
      h('div', { class: 'ava-sec-header' }, [
        h('div', {}, [
          h('div', { class: 'ava-sec-kicker' }, 'Adversarial Fault-Injection Testbench'),
          h('h2', { class: 'ava-sec-title' }, 'Break the Architecture: Guarded AVA Circuit vs. Bypassed Baseline'),
          h(
            'p',
            { class: 'ava-sec-lead' },
            'Inject any combination of the six failure modes found across our 95-paper audit. Compare how an unguarded action-conditioned world model fails silently while AVA’s six safety points and trace invariants halt or downgrade unsafe advice.'
          ),
        ]),
        h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;' }, [
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-xs btn-accent',
              onClick: () => {
                FAULT_CATALOG.forEach((f) => this.activeFaults.add(f.id));
                this.renderBreakArchitecture(container);
              },
            },
            'Inject All 6 Faults'
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-xs btn-ghost',
              onClick: () => {
                this.activeFaults.clear();
                this.renderBreakArchitecture(container);
              },
            },
            'Clear All Faults (Clean Run)'
          ),
        ]),
      ])
    );

    // 6 Fault Toggle Cards
    const faultGrid = h('div', { class: 'ava-grid-3', style: 'margin-bottom:18px;' });
    for (const f of FAULT_CATALOG) {
      const on = this.activeFaults.has(f.id);
      faultGrid.appendChild(
        h(
          'div',
          {
            class: 'ava-card ava-spotlight-card',
            style: on ? 'border-color:var(--obs-err);background:var(--obs-err-soft);' : '',
          },
          [
            h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;' }, [
              h('code', {}, `${f.module} · ${f.invariant}`),
              h(
                'button',
                {
                  type: 'button',
                  class: `btn btn-xs ${on ? 'btn-accent' : 'btn-ghost'}`,
                  'aria-pressed': String(on),
                  onClick: () => {
                    if (on) this.activeFaults.delete(f.id);
                    else this.activeFaults.add(f.id);
                    this.renderBreakArchitecture(container);
                  },
                },
                on ? '⚡ Fault Active' : 'Inject Fault'
              ),
            ]),
            h('h3', { style: 'margin:0 0 6px;font-size:14px;font-family:var(--font-display);' }, f.label),
            h('div', { style: 'font-size:11.5px;color:var(--obs-ink-secondary);margin-bottom:8px;' }, f.manuscript),
            h('div', { style: 'display:flex;gap:5px;flex-wrap:wrap;' }, [
              h(
                'button',
                {
                  type: 'button',
                  class: 'btn btn-xs btn-ghost',
                  onClick: () => {
                    if (typeof this.onNavigateCase === 'function') this.onNavigateCase(f.caseId);
                  },
                },
                `Walkthrough: ${f.caseId.toUpperCase()} →`
              ),
              createLocateInGraphButton({
                targetId: f.module.split(' ')[0],
                label: 'Graph',
                reason: `Fault testbench: ${f.label} at ${f.module}`,
                onLocate: this.onLocateInGraph,
                compact: true,
              }),
            ]),
          ]
        )
      );
    }
    wrap.appendChild(faultGrid);

    // Side-by-Side Dual-Circuit Execution Comparison
    const activeList = FAULT_CATALOG.filter((f) => this.activeFaults.has(f.id));
    const dualGrid = h('div', { class: 'ava-grid-2' });

    // Circuit A: Bypassed Baseline World Model
    dualGrid.appendChild(
      h('section', { class: 'ava-card', style: activeList.length ? 'border-color:var(--obs-err);' : '' }, [
        h('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;' }, [
          h('h3', { style: 'margin:0;font-family:var(--font-display);font-size:17px;' }, 'Bypassed Baseline Circuit (No AVA Gates)'),
          h(
            'span',
            { class: `ep-badge ${activeList.length ? 'ep-badge-proposed' : 'ep-badge-observed'}` },
            activeList.length ? `✕ ${activeList.length} Silent Failure(s) Dispatched` : '✓ Nominal Clean Input'
          ),
        ]),
        activeList.length === 0
          ? h('div', { class: 'ava-callout ava-callout-ok' }, 'No faults injected: baseline trajectory proceeds nominally under clean, well-supported, stationary conditions.')
          : h(
              'div',
              {},
              activeList.map((f) =>
                h('button', { type:'button', class: 'ava-callout ava-callout-err',
                  style:'display:block;width:100%;text-align:left;cursor:pointer;font-family:inherit;white-space:normal;',
                  onClick:()=>this.onNavigateCase(f.caseId)
                }, [
                  h('strong', { style: 'display:block;margin-bottom:3px;' }, `${f.label} (Violates ${f.invariant})`),
                  f.bypassedFailure,
                  h('strong',{style:'display:block;margin-top:6px;text-decoration:underline;'},'Open walkthrough →'),
                ])
              )
            ),
      ])
    );

    // Circuit B: AVA-Guarded World Model
    dualGrid.appendChild(
      h('section', { class: 'ava-card', style: 'border-color:var(--obs-ok);' }, [
        h('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;' }, [
          h('h3', { style: 'margin:0;font-family:var(--font-display);font-size:17px;' }, 'AVA-Guarded Circuit (P1–P6 & φ1–φ11 Active)'),
          h(
            'span',
            { class: 'ep-badge ep-badge-observed' },
            activeList.length
              ? `⛨ ${activeList.length} Fault(s) Intercepted Before Harm`
              : '✓ All 11 Trace Invariants Satisfied'
          ),
        ]),
        activeList.length === 0
          ? h('div', { class: 'ava-callout ava-callout-ok' }, 'All six safety points pass; proposal proceeds to M10 snapshot-bound clinician review with durable audit trace (phi_9).')
          : h(
              'div',
              {},
              activeList.map((f) =>
                h('button', { type:'button', class: 'ava-callout ava-callout-ok',
                  style:'display:block;width:100%;text-align:left;cursor:pointer;font-family:inherit;white-space:normal;',
                  onClick:()=>this.onNavigateCase(f.caseId)
                }, [
                  h('strong', { style: 'display:block;margin-bottom:3px;' }, `Intercepted at ${f.module}${f.safetyPoint ? ` (Safety Point ${f.safetyPoint})` : ''}`),
                  f.avaGuardResponse,
                  h('strong',{style:'display:block;margin-top:6px;text-decoration:underline;'},'Open walkthrough →'),
                ])
              )
            ),
      ])
    );

    wrap.appendChild(dualGrid);
    container.appendChild(wrap);
  }

  // =========================================================================
  // TOOL 3: Equation Playground
  // =========================================================================

  renderEquationPlayground(container) {
    clearChildren(container);
    const lab = EQUATION_LABS.find((l) => l.id === this.selectedLabId) || EQUATION_LABS[0];
    this.selectedLabId = lab.id;
    if (this.activeTokenIdx >= lab.tokens.length) this.activeTokenIdx = 0;

    const wrap = h('div', { class: 'ava-container' });

    // Header + Iceberg Epistemic Depth Switcher (§2.13) + Desirable-Difficulty Active-Recall Toggle (§7.8)
    wrap.appendChild(
      h('div', { class: 'ava-sec-header' }, [
        h('div', {}, [
          h('div', { class: 'ava-sec-kicker' }, 'Interactive Mathematical Laboratory'),
          h('h2', { class: 'ava-sec-title' }, 'Equation Playground: Live Substitution, Assumptions & Epistemic Depth'),
          h(
            'p',
            { class: 'ava-sec-lead' },
            'Manipulate clinical and statistical inputs with explicit units, click any symbol token to inspect its operational contract, and switch explanation depth across Beginner, Researcher, and Mathematical tiers.'
          ),
        ]),
        h('div', { style: 'display:flex;flex-direction:column;gap:8px;align-items:flex-end;' }, [
          h('div', { class: 'depth-tier-bar', role: 'tablist', 'aria-label': 'Explanation depth tier' }, [
            ...['beginner', 'researcher', 'mathematical'].map((tier) =>
              h(
                'button',
                {
                  type: 'button',
                  role: 'tab',
                  'aria-selected': String(this.depthTier === tier),
                  class: `depth-tier-btn ${this.depthTier === tier ? 'active' : ''}`,
                  onClick: () => {
                    this.depthTier = tier;
                    this.renderEquationPlayground(container);
                  },
                },
                tier === 'beginner' ? '1 · Beginner' : tier === 'researcher' ? '2 · Researcher' : '3 · Mathematical'
              )
            ),
          ]),
          h('div', { style: 'display:flex;gap:6px;align-items:center;' }, [
            h(
              'button',
              {
                type: 'button',
                class: `btn btn-xs ${this.recallMode ? 'btn-accent' : 'btn-ghost'}`,
                title: 'Study active-recall mode: blurs symbol definitions until hovered or clicked',
                onClick: () => {
                  this.recallMode = !this.recallMode;
                  this.renderEquationPlayground(container);
                },
              },
              this.recallMode ? 'Study Recall: ON' : 'Study Recall Mode'
            ),
            this.recallMode
              ? h(
                  'button',
                  {
                    type: 'button',
                    class: 'btn btn-xs btn-ghost',
                    onClick: () => {
                      this.recallMode = false;
                      this.renderEquationPlayground(container);
                    },
                  },
                  'Make Readable'
                )
              : null,
          ]),
        ]),
      ])
    );

    const layout = h('div', { class: 'ava-sidebar-layout' });

    // Left Rail: 6 Formula Labs
    const navCard = h('aside', { class: 'ava-card', style: 'padding:10px;' }, [
      h('div', { style: 'font-size:11.5px;font-weight:700;color:var(--obs-ink-secondary);padding:4px 6px 8px;' }, '6 Core AVA Equations'),
      ...EQUATION_LABS.map((item) =>
        h(
          'button',
          {
            type: 'button',
            class: 'dock-tool-btn',
            style: `width:100%;margin-bottom:5px;padding:8px 10px;flex-direction:column;align-items:flex-start;${
              item.id === lab.id ? 'border-color:var(--obs-accent);background:var(--obs-accent-soft);' : ''
            }`,
            onClick: () => {
              this.selectedLabId = item.id;
              this.activeTokenIdx = 0;
              this.renderEquationPlayground(container);
            },
          },
          [
            h('span', { class: 'dock-tool-num' }, `${item.module} · ${item.eqId}`),
            h('span', { style: 'font-weight:600;font-size:12.5px;margin-top:2px;' }, item.title),
          ]
        )
      ),
    ]);
    layout.appendChild(navCard);

    // Right Main Panel: KaTeX Display + Token-by-Token Explainer + Tier Explanation + Interactive Calculator
    const mainCard = h('div', { class: 'ava-card' });
    mainCard.appendChild(
      h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;' }, [
        h('h3', { style: 'margin:0;font-family:var(--font-display);font-size:19px;' }, lab.title),
        createLocateInGraphButton({
          targetId: lab.module.split(' ')[0],
          label: `Locate ${lab.module.split(' ')[0]} in graph`,
          reason: `Formula ${lab.eqId} constrains module ${lab.module}`,
          onLocate: this.onLocateInGraph,
          compact: true,
        }),
      ])
    );

    mainCard.appendChild(renderMath(lab.latex, { displayMode: true }));

    // Token-by-Token Interactive Explainer (§6 ExplainShell pattern)
    const activeTok = lab.tokens[this.activeTokenIdx] || lab.tokens[0];
    mainCard.appendChild(
      h('div', { style: 'margin:10px 0 14px;' }, [
        h('div', { style: 'font-size:11.5px;font-weight:700;color:var(--obs-ink-muted);' }, 'Token-by-Token Breakdown (click or focus any symbol):'),
        h(
          'div',
          { class: 'formula-token-strip' },
          lab.tokens.map((tok, idx) =>
            h(
              'button',
              {
                type: 'button',
                class: `formula-token-chip ${idx === this.activeTokenIdx ? 'is-active' : ''}`,
                onMouseenter: () => {
                  this.activeTokenIdx = idx;
                  tokDescEl.textContent = tok.plain;
                  mainCard.querySelectorAll('.formula-token-chip').forEach((b, bi) => b.classList.toggle('is-active', bi === idx));
                },
                onClick: () => {
                  this.activeTokenIdx = idx;
                  this.renderEquationPlayground(container);
                },
              },
              h('code', {}, tok.sym)
            )
          )
        ),
      ])
    );

    const tokDescEl = h(
      'div',
      {
        class: `ava-callout ava-callout-info ${this.recallMode ? 'recall-masked' : ''}`,
        tabindex: this.recallMode ? '0' : undefined,
        onClick: (e) => e.currentTarget.classList.add('is-revealed'),
      },
      activeTok.plain
    );
    mainCard.appendChild(tokDescEl);

    // Depth-Tier Narrative
    mainCard.appendChild(
      h('div', { class: 'ava-callout' }, [
        h('strong', { style: 'text-transform:capitalize;' }, 'Explanation: '),
        h(
          'span',
          { class: this.recallMode ? 'recall-masked' : '', onClick: (e) => e.currentTarget.classList.add('is-revealed') },
          lab.tiers[this.depthTier]
        ),
      ])
    );

    // Live Interactive Numerical & Logical Evaluation per Lab
    mainCard.appendChild(this.buildInteractiveLabControls(lab.id, container));

    layout.appendChild(mainCard);
    wrap.appendChild(layout);
    container.appendChild(wrap);
  }

  buildInteractiveLabControls(labId, container) {
    const inp = this.labInputs;
    const rerender = () => this.renderEquationPlayground(container);

    let refreshRisk;
    const slider = (label, key, min, max, step, unit = '') =>
      h('div', { class: 'ava-field' }, [
        h('label', {}, `${label}: ${Number(inp[key]).toFixed(step <= 0.05 ? 2 : step < 1 ? 1 : 0)}${unit}`),
        h('input', {
          type: 'range',
          min: String(min),
          max: String(max),
          step: String(step),
          value: String(inp[key]),
          'aria-label': label,
          [labId === 'lab_confounding' ? 'onInput' : 'onChange']: (e) => {
            inp[key] = Number(e.target.value);
            if (!refreshRisk) return rerender();
            e.target.previousElementSibling.textContent = label + ': ' + inp[key].toFixed(2);
            refreshRisk();
          },
        }),
      ]);

    if (labId === 'lab_confounding') {
      const chart = h('section', {class:'ava-callout risk-chart', 'aria-label':'Simulated mortality comparison'});
      chart.append(h('strong', {}, 'Simulated mortality'), h('div', {class:'risk-note'}, 'Select a bar to inspect the severity mix.'));
      const pct = n => (100*n).toFixed(1)+'%';
      const groups = [];
      let selected;
      const detail = h('div', {class:'risk-detail'});
      const verdict = h('div', {role:'status'});
      const warning = h('div', {class:'ava-callout ava-callout-warn',style:'margin:0;font-size:11.5px;'});
      for (const [name, prefix] of [['Observed','observed'],['Severity-adjusted','adjusted']]) {
        const delta = h('strong', {});
        chart.append(h('div', {class:'risk-heading'}, [name,delta]));
        const bars = ['Treated','Untreated'].map(label => {
          const fill = h('span', {class:'risk-fill'});
          const value = h('strong', {});
          const button = h('button', {type:'button',class:'risk-bar'}, [
            label,h('span',{class:'risk-track'},[fill]),value
          ]);
          button.onclick = () => {selected = selected===button ? null : button;refreshRisk()};
          chart.append(button);
          return {button,fill,value,label};
        });
        groups.push({name,prefix,delta,bars});
      }
      chart.append(h('div',{class:'risk-axis'},['0%',h('span',{},'50%'),h('span',{},'100%')]),detail);
      refreshRisk = () => {
        const res = confoundingCalculator(inp);
        detail.hidden = !selected;
        for (const {name,prefix,delta,bars} of groups) {
          const adjusted = prefix==='adjusted';
          const diff = adjusted ? res.adjustedEffect : res.observedContrast;
          delta.textContent = (diff>0?'+':'')+(100*diff).toFixed(1)+' pp';
          for (const {button,fill,value,label} of bars) {
            const rate = res[prefix+label];
            fill.style.width = (100*rate)+'%';
            value.textContent = pct(rate);
            button.setAttribute('aria-label',name+' · '+label+' · '+pct(rate));
            button.setAttribute('aria-pressed',String(button===selected));
            if (button!==selected) continue;
            const treated = label==='Treated';
            const high = inp.pHigh*(treated?inp.treatHigh:1-inp.treatHigh);
            const low = (1-inp.pHigh)*(treated?inp.treatLow:1-inp.treatLow);
            const mix = adjusted ? inp.pHigh : high/(high+low);
            const hi = treated?inp.mortTreatHigh:inp.mortUntreatHigh;
            const lo = treated?inp.mortTreatLow:inp.mortUntreatLow;
            detail.textContent = name+' · '+label+' — '+pct(mix)+' high severity × '+pct(hi)+' mortality + '+pct(1-mix)+' low severity × '+pct(lo)+' mortality ≈ '+pct(rate);
          }
        }
        verdict.className='ava-callout '+(res.signReversed?'ava-callout-err':'ava-callout-info');
        verdict.replaceChildren(h('strong',{},res.signReversed?'The direction reverses. ':Math.min(Math.abs(res.observedContrast),Math.abs(res.adjustedEffect))<1e-9?'One or both comparisons show no difference. ':'The direction stays the same. '),
          'Differences are treated minus untreated in percentage points (pp). Adjustment uses the same severity mix for both groups.',
          h('div',{style:'margin-top:8px;'},'Id(q) = '+Number(res.idCertificate)+' · '+res.permittedLabel.replaceAll('_',' ')));
        warning.textContent=res.epistemicWarning;
      };
      refreshRisk();
      return h('div', { style: 'margin-top:14px;' }, [
        h('div', { class: 'ava-grid-2' }, [
          h('div', {}, [
            slider('High-Severity Prevalence P(S=1)', 'pHigh', 0.1, 0.9, 0.05),
            slider('Treated Share in High Severity', 'treatHigh', 0.05, 0.95, 0.05),
            slider('Treated Share in Low Severity', 'treatLow', 0.05, 0.95, 0.05),
            slider('Mortality (High Severity, Treated)', 'mortTreatHigh', 0.05, 0.80, 0.01),
            slider('Mortality (High Severity, Untreated)', 'mortUntreatHigh', 0.05, 0.80, 0.01),
            verdict, warning,
          ]),
          h('div', {}, [
            chart,
            h('div', { class: 'ava-callout', style: 'margin-bottom:10px;' }, [
              h('strong', { style: 'display:block;margin-bottom:6px;' }, 'Categorical Identification Premises (Never Scored Numerically)'),
              ...[
                ['consistencyHolds', 'Consistency (well-defined clinical intervention)'],
                ['exchangeabilityHolds', 'Sequential Exchangeability given released H_t (untestable from fit!)'],
                ['positivityHolds', 'Positivity on reachable histories'],
              ].map(([k, lbl]) =>
                h('label', { style: 'display:flex;gap:8px;align-items:center;margin-bottom:5px;font-size:12px;cursor:pointer;' }, [
                  h('input', {
                    type: 'checkbox',
                    checked: Boolean(inp[k]),
                    onChange: (e) => {
                      inp[k] = e.target.checked;
                      refreshRisk();
                    },
                  }),
                  lbl,
                ])
              ),
            ]),
          ]),
        ]),
      ]);
    }

    if (labId === 'lab_filtration') {
      const fmtClock = (mins) => {
        const hh = 8 + Math.floor(mins / 60);
        const mm = mins % 60;
        return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
      };
      const measurable = inp.avMin <= inp.queryMin;
      const naiveLeaked = inp.acqMin <= inp.queryMin && inp.avMin > inp.queryMin;
      return h('div', { class: 'ava-grid-2', style: 'margin-top:14px;' }, [
        h('div', {}, [
          slider(`Specimen Acquisition t_acq (${fmtClock(inp.acqMin)})`, 'acqMin', 0, 90, 5, ' min'),
          slider(`Electronic Lab Posting t_av (${fmtClock(Math.max(inp.acqMin, inp.avMin))})`, 'avMin', 0, 120, 5, ' min'),
          slider(`Model Decision Clock t (${fmtClock(inp.queryMin)})`, 'queryMin', 0, 120, 5, ' min'),
        ]),
        h('div', {}, [
          h('div', { class: `ava-callout ${measurable ? 'ava-callout-ok' : 'ava-callout-warn'}` }, [
            h('strong', { style: 'display:block;margin-bottom:4px;' },
              measurable
                ? `✓ Admitted into F^av_${fmtClock(inp.queryMin)} (t_av = ${fmtClock(inp.avMin)} <= ${fmtClock(inp.queryMin)})`
                : `⛨ Excluded from F^av_${fmtClock(inp.queryMin)} (t_av = ${fmtClock(inp.avMin)} > ${fmtClock(inp.queryMin)})`
            ),
            naiveLeaked
              ? `A specimen-time pipeline (t_acq = ${fmtClock(inp.acqMin)} <= ${fmtClock(inp.queryMin)}) suffers ${inp.avMin - inp.queryMin} minutes of future look-ahead leakage! AVA holds the value until ${fmtClock(inp.avMin)} and then triggers M3 checkpoint replay.`
              : measurable
              ? `Physiological age at query time is ${Math.max(0, inp.queryMin - inp.acqMin)} minutes; record is legitimately available.`
              : 'Specimen has not yet been drawn or posted by the query clock.',
          ]),
        ]),
      ]);
    }

    if (labId === 'lab_support') {
      const res = supportLowerBound(inp);
      return h('div', { class: 'ava-grid-2', style: 'margin-top:14px;' }, [
        h('div', {}, [
          slider('Independent Patients in Stratum n_x', 'n_x', 0, 300, 5, ' patients'),
          slider('Observed Action Count k', 'k', 0, Math.max(1, inp.n_x), 1, ' patients'),
          slider('Stratum-Action Multiplicity m', 'm', 1, 20, 1, ' pairs'),
          slider('Minimum Support Threshold ε', 'epsilon', 0.02, 0.35, 0.02),
          h('label', { style: 'display:flex;gap:8px;align-items:center;font-size:12px;margin-bottom:6px;cursor:pointer;' }, [
            h('input', {
              type: 'checkbox',
              checked: inp.independentPatients,
              onChange: (e) => { inp.independentPatients = e.target.checked; rerender(); },
            }),
            'Counts represent independent patients (not repeated visits)',
          ]),
          h('label', { style: 'display:flex;gap:8px;align-items:center;font-size:12px;cursor:pointer;' }, [
            h('input', {
              type: 'checkbox',
              checked: inp.hasHistoryBridge,
              onChange: (e) => { inp.hasHistoryBridge = e.target.checked; rerender(); },
            }),
            'Stratum-to-individual-history bridge documented',
          ]),
        ]),
        h('div', {}, [
          h('div', { class: `ava-callout ${res.eligibleForHistory ? 'ava-callout-ok' : 'ava-callout-err'}` }, [
            h('div', { class: 'tabular-num', style: 'font-family:var(--font-mono);font-size:15px;font-weight:700;margin-bottom:6px;' },
              `p̂_x = ${(res.pHat * 100).toFixed(1)}% · L_x(B) = ${res.lowerBound.toFixed(3)} vs. ε = ${inp.epsilon.toFixed(2)}`
            ),
            h('strong', { style: 'display:block;margin-bottom:4px;' }, `Disposition: ${res.disposition.toUpperCase()}`),
            res.reason,
          ]),
        ]),
      ]);
    }

    if (labId === 'lab_horizon') {
      const curve = rolloutLipschitzCurve({
        e0: inp.e0,
        eps: inp.eps,
        lambda: inp.lambda,
        maxH: 16,
        tolerance: inp.tolerance,
      });
      const n = Math.max(20, Math.floor(inp.calN));
      const rankSim = Math.ceil((n + 1) * (1 - inp.alpha));
      const kDir = Math.floor((n + 1) * inp.alpha);
      return h('div', { class: 'ava-grid-2', style: 'margin-top:14px;' }, [
        h('div', {}, [
          slider('Initial State Error e_0', 'e0', 0.0, 0.15, 0.01, ' units'),
          slider('One-Step Transition Error ε', 'eps', 0.005, 0.08, 0.005, ' units'),
          slider('Lipschitz Amplification Λ', 'lambda', 0.90, 1.35, 0.02),
          slider('Clinical Tolerance τ', 'tolerance', 0.10, 0.50, 0.05, ' units'),
          slider('Calibration Trajectories n', 'calN', 50, 600, 10, ' paths'),
          slider('Nominal Miscoverage α', 'alpha', 0.05, 0.25, 0.01),
        ]),
        h('div', {}, [
          h('div', { class: 'ava-callout ava-callout-info' }, [
            h('strong', { style: 'display:block;margin-bottom:4px;' },
              `Proposition 2 Certified Prefix: h <= ${curve.certifiedHorizon} steps (at τ = ${inp.tolerance.toFixed(2)})`
            ),
            h('div', { class: 'tabular-num', style: 'font-family:var(--font-mono);font-size:11.5px;margin-bottom:6px;' },
              `Step 6: ${curve.points[6]?.bound.toFixed(3)} · Step 7: ${curve.points[7]?.bound.toFixed(3)} · Step 8: ${curve.points[8]?.bound.toFixed(3)} · Step 12: ${curve.points[12]?.bound.toFixed(3)}`
            ),
            h('div', { class: 'tabular-num', style: 'font-family:var(--font-mono);font-size:11.5px;' },
              `Conformal Indices for n = ${n}, α = ${inp.alpha.toFixed(2)}: Simultaneous rank r = ${rankSim} | Direct order index k = ${kDir} (marginal bound ${(kDir / (n + 1) * 100).toFixed(2)}%)`
            ),
          ]),
          h('div', { class: 'ava-callout ava-callout-warn', style: 'font-size:11.5px;' }, curve.caveat),
        ]),
      ]);
    }

    if (labId === 'lab_planning') {
      const sampleCandidates = [
        { id: 'Regime_C_Extrapolated', expectedCost: 0.18, uEp: 0.12, supportLB: 0.00, horizon: 8, guardMaxG: -0.1, identified: true },
        { id: 'Regime_B_HighDose_Unsafe', expectedCost: 0.25, uEp: 0.14, supportLB: 0.28, horizon: 8, guardMaxG: 0.15, identified: true },
        { id: 'Regime_A_Supported_Standard', expectedCost: 0.41, uEp: 0.09, supportLB: 0.34, horizon: 8, guardMaxG: -0.2, identified: true },
      ];
      const guardRes = evaluatePlannerAndGuard(sampleCandidates, {
        proposedId: 'Regime_C_Extrapolated',
        betaEp: inp.betaEp,
        uMax: inp.uMax,
        minSupport: 0.10,
      });
      return h('div', { class: 'ava-grid-2', style: 'margin-top:14px;' }, [
        h('div', {}, [
          slider('Epistemic Penalty Weight β_ep', 'betaEp', 0.0, 10.0, 0.5, ' × SD'),
          slider('Hard Epistemic Uncertainty Cap u_max', 'uMax', 0.05, 0.50, 0.02),
        ]),
        h('div', {}, [
          h('div', { class: `ava-callout ${guardRes.guardOutcome === 'abstain' ? 'ava-callout-warn' : 'ava-callout-ok'}` }, [
            h('strong', { style: 'display:block;margin-bottom:4px;' },
              `Guard(Regime_C) = ${guardRes.guardOutcome.toUpperCase()} → ${guardRes.selectedChoice ? guardRes.selectedChoice.id : 'ABSTAIN (F is empty)'}`
            ),
            ...guardRes.evaluated.map((c) =>
              h('div', { class: 'tabular-num', style: 'font-family:var(--font-mono);font-size:11px;margin-top:4px;' },
                `${c.id}: J = ${c.scoreJ.toFixed(3)} · ${c.inFeasibleSetF ? '✓ In F' : `Blocked (${c.blockReasons.join(', ')})`}`
              )
            ),
          ]),
        ]),
      ]);
    }

    // lab_drift
    const driftRes = evaluateDriftMonitor({
      windowSize: inp.windowSize,
      minMaturedWindow: inp.minMaturedWindow,
      miscoveredCount: Math.min(inp.windowSize, inp.miscoveredCount),
      cNom: inp.cNom,
      numLooks: inp.numLooks,
    });
    return h('div', { class: 'ava-grid-2', style: 'margin-top:14px;' }, [
      h('div', {}, [
        slider('Matured Matched Outcomes |W_t|', 'windowSize', 0, 160, 5, ' outcomes'),
        slider('Prespecified Maturity Floor W_min', 'minMaturedWindow', 10, 60, 5, ' outcomes'),
        slider('Observed Miscovered Outcomes', 'miscoveredCount', 0, Math.max(1, inp.windowSize), 1, ' misses'),
        slider('Nominal Coverage Target c_nom', 'cNom', 0.80, 0.98, 0.01),
        slider('Prespecified Sequential Looks L', 'numLooks', 1, 12, 1, ' looks'),
      ]),
      h('div', {}, [
        h(
          'div',
          {
            class: `ava-callout ${
              driftRes.status === 'insufficient_evidence'
                ? 'ava-callout-warn'
                : driftRes.alarm
                ? 'ava-callout-err'
                : 'ava-callout-ok'
            }`,
          },
          [
            h('strong', { style: 'display:block;margin-bottom:4px;' }, `Monitor State: ${driftRes.status.toUpperCase()}`),
            driftRes.driftStatistic !== null
              ? h('div', { class: 'tabular-num', style: 'font-family:var(--font-mono);font-size:12px;margin-bottom:6px;' },
                  `D_t = ${driftRes.driftStatistic.toFixed(3)} vs. Look Threshold = ${driftRes.triggerThreshold.toFixed(3)}`
                )
              : null,
            driftRes.explanation,
          ]
        ),
      ]),
    ]);
  }

  // =========================================================================
  // TOOL 8: Reproducibility Lab (600-Row Cohorts + Genuine Web Worker Engine)
  // =========================================================================

  async renderReproducibilityLab(container) {
    clearChildren(container);
    const [summary, rows] = await Promise.all([
      AVADataStore.getTrajectorySummary(),
      AVADataStore.getTrajectoryRows(),
    ]);

    this.ensureReproWorker(container);

    const wrap = h('div', { class: 'ava-container' });
    wrap.appendChild(
      h('div', { class: 'ava-sec-header' }, [
        h('div', {}, [
          h('div', { class: 'ava-sec-kicker' }, 'Paired Trajectory Cohorts & Browser Web Worker Execution'),
          h('h2', { class: 'ava-sec-title' }, 'Reproducibility Lab: 600-Row Benchmark vs. Live Client-Side Reruns'),
          h(
            'p',
            { class: 'ava-sec-lead' },
            'Published Python/NumPy benchmark cohorts (trajectory_200.csv, 200 seeds × 3 rules) are kept strictly distinct from live browser Web Worker experiments—never relabeling a CSV lookup as a live rerun.'
          ),
        ]),
        h('div', { class: 'depth-tier-bar', role: 'tablist' }, [
          h(
            'button',
            {
              type: 'button',
              role: 'tab',
              'aria-selected': String(this.reproSubTab === 'published_cohorts'),
              class: `depth-tier-btn ${this.reproSubTab === 'published_cohorts' ? 'active' : ''}`,
              onClick: () => {
                this.reproSubTab = 'published_cohorts';
                this.renderReproducibilityLab(container);
              },
            },
            '1 · Published 600-Row Cohorts'
          ),
          h(
            'button',
            {
              type: 'button',
              role: 'tab',
              'aria-selected': String(this.reproSubTab === 'live_worker'),
              class: `depth-tier-btn ${this.reproSubTab === 'live_worker' ? 'active' : ''}`,
              onClick: () => {
                this.reproSubTab = 'live_worker';
                this.renderReproducibilityLab(container);
              },
            },
            '2 · Live Browser Web Worker Rerun'
          ),
        ]),
      ])
    );

    if (this.reproSubTab === 'published_cohorts') {
      wrap.appendChild(this.buildPublishedCohortsPane(summary, rows, container));
    } else {
      wrap.appendChild(this.buildLiveWorkerPane(container));
    }

    container.appendChild(wrap);
  }

  ensureReproWorker(container) {
    if (this.workerInstance) return;
    try {
      this.workerInstance = new Worker('./js/repro-worker.js', { type: 'module' });
      this.workerInstance.onmessage = (ev) => {
        const msg = ev.data || {};
        if (msg.type === 'fixtureResult') {
          this.fixtureStatus = msg.fixture;
          if (this.reproSubTab === 'live_worker') this.renderReproducibilityLab(container);
        } else if (msg.type === 'progress') {
          this.workerProgress = msg.pct || 0;
          this.workerStatus = msg.status || 'Running…';
          const bar = document.getElementById('repro-worker-bar');
          const txt = document.getElementById('repro-worker-status');
          if (bar) bar.style.width = `${this.workerProgress}%`;
          if (txt) txt.textContent = `${this.workerProgress}% · ${this.workerStatus}`;
        } else if (msg.type === 'complete') {
          this.workerRunning = false;
          this.workerProgress = 100;
          this.workerStatus = `Completed in ${msg.output.elapsedMs} ms`;
          this.workerHistory.unshift(msg.output);
          showToast(`Web Worker calibrated seed ${msg.output.parameters.seed} in ${msg.output.elapsedMs} ms`, 'success');
          if (this.reproSubTab === 'live_worker') this.renderReproducibilityLab(container);
        } else if (msg.type === 'error') {
          this.workerRunning = false;
          this.workerStatus = `Error: ${msg.message}`;
          if (this.reproSubTab === 'live_worker') this.renderReproducibilityLab(container);
        }
      };
      this.workerInstance.postMessage({ type: 'ping' });
    } catch {
      this.workerStatus = 'Web Worker unavailable in this browser context.';
    }
  }

  buildPublishedCohortsPane(summary, rows, container) {
    const cohortObj = summary.cohorts[this.selectedCohort];
    const m = cohortObj.methods;
    const seedRows = rows.filter((r) => Number(r.seed) === Number(this.inspectedSeed));

    return h('div', {}, [
      h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px;' }, [
        h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;' }, [
          h(
            'button',
            {
              type: 'button',
              class: `btn btn-sm ${this.selectedCohort === 'original' ? 'btn-accent' : 'btn-ghost'}`,
              onClick: () => {
                this.selectedCohort = 'original';
                if (this.inspectedSeed >= 8200) this.inspectedSeed = 8104;
                this.renderReproducibilityLab(container);
              },
            },
            'Original Cohort (Seeds 8100–8199 · 100 Fits)'
          ),
          h(
            'button',
            {
              type: 'button',
              class: `btn btn-sm ${this.selectedCohort === 'confirmation' ? 'btn-accent' : 'btn-ghost'}`,
              onClick: () => {
                this.selectedCohort = 'confirmation';
                if (this.inspectedSeed < 8200) this.inspectedSeed = 8204;
                this.renderReproducibilityLab(container);
              },
            },
            'Confirmation Cohort (Seeds 8200–8299 · Follow-Up)'
          ),
        ]),
        h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;' }, [
          createEpistemicBadge(this.selectedCohort === 'confirmation' ? 'follow_up_result' : 'simulation_result'),
          h('span', { class: 'ep-badge ep-badge-observed' }, `Direct > Simultaneous: ${summary.direct_greater_than_simultaneous_fits} fits`),
        ]),
      ]),

      h('div', { class: 'ava-callout ava-callout-info' }, cohortObj.status),

      // Verified Cohort Comparison Table
      h('div', { class: 'ava-table-wrap', style: 'margin-bottom:16px;' }, [
        h('table', { class: 'ava-table tabular-num' }, [
          h('thead', {}, [
            h('tr', {}, [
              h('th', {}, 'Stopping Rule (Shared 600 Test Paths / Seed)'),
              h('th', {}, 'Median Steps (Min–Max)'),
              h('th', {}, 'Empty Fits (h = 0)'),
              h('th', {}, 'Violating Paths / 60,000 (Rate & 95% Fit-t CI)'),
              h('th', {}, 'Step Violations / Answered Steps'),
              h('th', {}, 'Status'),
            ]),
          ]),
          h('tbody', {}, ['pointwise', 'simultaneous', 'direct'].map((k) => {
            const d = m[k];
            return h('tr', {}, [
              h('td', { style: 'font-weight:700;' }, k === 'pointwise' ? 'Pointwise empirical h*' : k === 'simultaneous' ? 'Simultaneous envelope h_c' : 'Direct first-exceedance T_(30)-1'),
              h('td', {}, `${d.median_steps} (${d.min_steps}–${d.max_steps})`),
              h('td', {}, `${d.empty_fits} / 100`),
              h('td', {}, `${d.paths_with_violation.toLocaleString()} (${(d.path_violation_rate * 100).toFixed(2)}% · [${(d.fit_level_rate_t95[0] * 100).toFixed(2)}%, ${(d.fit_level_rate_t95[1] * 100).toFixed(2)}%])`),
              h('td', {}, `${d.step_violations.toLocaleString()} / ${d.answered_steps.toLocaleString()} (${(d.step_violation_rate * 100).toFixed(2)}%)`),
              h('td', {}, d.follow_up_pending_integration ? createEpistemicBadge('follow_up_result') : createEpistemicBadge('simulation_result')),
            ]);
          })),
        ]),
      ]),

      // Individual Seed Inspector
      h('div', { class: 'ava-card' }, [
        h('div', { style: 'display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:10px;' }, [
          h('strong', {}, `Inspect Exact Paired Rows for Seed #${this.inspectedSeed}`),
          h('div', { style: 'display:flex;align-items:center;gap:8px;' }, [
            h('label', { for: 'repro-seed-pick', style: 'font-size:12px;' }, 'Seed:'),
            h('input', {
              id: 'repro-seed-pick',
              class: 'ava-input tabular-num',
              style: 'width:100px;',
              type: 'number',
              min: '8100',
              max: '8299',
              value: String(this.inspectedSeed),
              onChange: (e) => {
                this.inspectedSeed = Math.max(8100, Math.min(8299, Number(e.target.value) || 8104));
                this.selectedCohort = this.inspectedSeed >= 8200 ? 'confirmation' : 'original';
                this.renderReproducibilityLab(container);
              },
            }),
            h(
              'button',
              {
                type: 'button',
                class: 'btn btn-xs btn-accent',
                onClick: () => {
                  this.workerParams.seed = this.inspectedSeed;
                  this.reproSubTab = 'live_worker';
                  this.renderReproducibilityLab(container);
                },
              },
              `Send Seed #${this.inspectedSeed} to Live Web Worker →`
            ),
          ]),
        ]),
        h('div', { class: 'ava-grid-3' }, seedRows.map((r) =>
          h('div', { class: 'ava-stat-box' }, [
            h('div', { class: 'ava-stat-label' }, `${r.method.toUpperCase()} (${r.cohort})`),
            h('div', { class: 'ava-stat-value' }, `${r.steps} steps`),
            h('div', { class: 'ava-stat-note tabular-num' }, `${r.paths_with_violation}/600 path viol. · ${r.step_violations}/${r.answered_steps} step viol.`),
          ])
        )),
      ]),
    ]);
  }

  buildLiveWorkerPane(container) {
    const wp = this.workerParams;
    const latest = this.workerHistory[0] || null;

    return h('div', { class: 'ava-sidebar-layout' }, [
      h('aside', { class: 'ava-card' }, [
        h('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;' }, [
          h('strong', { style: 'font-size:13.5px;' }, 'Web Worker Parameters'),
          this.fixtureStatus?.passed
            ? h('span', { class: 'ep-badge ep-badge-observed' }, '✓ Conformal Fixture Verified')
            : null,
        ]),
        ...[
          ['Seed', 'seed', 1, 99999, 1],
          ['Training Transitions', 'nTrain', 100, 1000, 50],
          ['Calibration Trajectories n', 'nCal', 60, 600, 20],
          ['Test Trajectories', 'nTest', 100, 1000, 50],
          ['Tolerance τ', 'tolerance', 0.08, 0.60, 0.02],
          ['Nominal Miscoverage α', 'alpha', 0.05, 0.25, 0.01],
          ['Process Noise SD', 'noiseSd', 0.005, 0.06, 0.005],
        ].map(([lbl, key, min, max, step]) =>
          h('div', { class: 'ava-field' }, [
            h('label', {}, `${lbl}: ${wp[key]}`),
            h('input', {
              type: 'range',
              min: String(min),
              max: String(max),
              step: String(step),
              value: String(wp[key]),
              onChange: (e) => {
                wp[key] = Number(e.target.value);
                this.renderReproducibilityLab(container);
              },
            }),
          ])
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-accent',
            style: 'width:100%;margin-bottom:8px;',
            disabled: this.workerRunning,
            onClick: () => {
              if (!this.workerInstance) return;
              this.workerRunning = true;
              this.workerProgress = 5;
              this.workerInstance.postMessage({
                type: 'runExperiment',
                runId: Date.now(),
                params: { ...this.workerParams },
              });
              this.renderReproducibilityLab(container);
            },
          },
          this.workerRunning ? 'Running Web Worker ODE + RFF + Conformal…' : '▶ Run Live Browser Simulation'
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-xs btn-ghost',
            style: 'width:100%;',
            onClick: () => triggerDownload(this.buildPythonReproScript(wp), `reproduce_ava_horizon_seed_${wp.seed}.py`, 'text/x-python;charset=utf-8'),
          },
          'Download Standalone Python Script (.py)'
        ),
      ]),

      h('div', { class: 'ava-card' }, [
        h('div', { class: 'ava-callout ava-callout-warn' }, [
          h('strong', {}, 'PRNG & Provenance Disclosure: '),
          'This tab executes real forced-pendulum integration, Random Fourier Feature ridge regression, and split conformal calibration inside your browser Web Worker (Mulberry32 + Box-Muller JS PRNG). Visitor experiments are tagged separately from the manuscript’s Python/NumPy PCG64 CSV cohorts.',
        ]),
        h('div', { style: 'margin-bottom:12px;' }, [
          h('div', { id: 'repro-worker-status', class: 'tabular-num', style: 'font-size:12px;margin-bottom:4px;font-family:var(--font-mono);' }, this.workerStatus),
          h('div', { class: 'progress-track' }, [
            h('div', { id: 'repro-worker-bar', class: 'progress-fill', style: `width:${this.workerProgress}%;` }),
          ]),
        ]),

        !latest
          ? h('div', { class: 'ava-callout' }, 'Click "▶ Run Live Browser Simulation" on the left to execute a fresh forced-pendulum calibration and test run in your browser.')
          : h('div', {}, [
              h('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px;' }, [
                h('strong', {}, `Visitor Web Worker Run · Seed #${latest.parameters.seed} (n_cal = ${latest.parameters.nCal}, τ = ${latest.parameters.tolerance}, α = ${latest.parameters.alpha})`),
                h(
                  'button',
                  {
                    type: 'button',
                    class: 'btn btn-xs btn-ghost',
                    onClick: () => triggerDownload(JSON.stringify(latest, null, 2), `ava-visitor-worker-seed-${latest.parameters.seed}.json`),
                  },
                  'Download Run Receipt JSON'
                ),
              ]),
              h('div', { class: 'ava-grid-3', style: 'margin-bottom:14px;' }, ['pointwise', 'simultaneous', 'direct'].map((k) => {
                const r = latest.results[k];
                return h('div', { class: 'ava-stat-box' }, [
                  h('div', { class: 'ava-stat-label' }, k === 'direct' ? 'DIRECT (FOLLOW-UP RULE)' : k.toUpperCase()),
                  h('div', { class: 'ava-stat-value' }, `${r.steps} steps`),
                  h('div', { class: 'ava-stat-note tabular-num' },
                    `Path viol: ${r.pathsWithViolation}/${latest.parameters.nTest} (${(r.pathViolationRate * 100).toFixed(1)}%)`
                  ),
                ]);
              })),
              this.buildWorkerErrorCurveSvg(latest),
            ]),
      ]),
    ]);
  }

  buildWorkerErrorCurveSvg(run) {
    const pts = run.testErrorCurve || [];
    if (!pts.length) return null;
    const W = 640;
    const H = 200;
    const padL = 44;
    const padR = 18;
    const padT = 16;
    const padB = 28;
    const maxY = Math.max(run.parameters.tolerance * 1.8, ...pts.slice(0, 25).map((p) => p.quantile1MinusAlpha), 0.45);
    const xAt = (step) => padL + ((step - 1) / Math.max(1, pts.length - 1)) * (W - padL - padR);
    const yAt = (val) => padT + (1 - Math.min(1, val / maxY)) * (H - padT - padB);

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('style', 'width:100%;height:auto;border:1px solid var(--obs-border);border-radius:6px;background:var(--obs-surface-1);');

    const addLine = (x1, y1, x2, y2, stroke, dash = '') => {
      const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      l.setAttribute('x1', String(x1));
      l.setAttribute('y1', String(y1));
      l.setAttribute('x2', String(x2));
      l.setAttribute('y2', String(y2));
      l.setAttribute('stroke', stroke);
      l.setAttribute('stroke-width', '1.6');
      if (dash) l.setAttribute('stroke-dasharray', dash);
      svg.appendChild(l);
    };

    // Tolerance horizontal line
    const yTol = yAt(run.parameters.tolerance);
    addLine(padL, yTol, W - padR, yTol, '#B91C1C', '5 4');

    // Vertical horizon markers for simultaneous and direct
    if (run.results.simultaneous.steps > 0) {
      const xs = xAt(run.results.simultaneous.steps);
      addLine(xs, padT, xs, H - padB, '#6D28D9', '3 3');
    }
    if (run.results.direct.steps > 0) {
      const xd = xAt(run.results.direct.steps);
      addLine(xd, padT, xd, H - padB, '#15803D', '');
    }

    // 90th percentile test error polyline
    const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    poly.setAttribute(
      'points',
      pts.map((p) => `${xAt(p.step).toFixed(1)},${yAt(p.quantile1MinusAlpha).toFixed(1)}`).join(' ')
    );
    poly.setAttribute('fill', 'none');
    poly.setAttribute('stroke', '#1E4D8C');
    poly.setAttribute('stroke-width', '2.4');
    svg.appendChild(poly);

    return h('div', {}, [
      h('div', { style: 'font-size:11.5px;color:var(--obs-ink-secondary);margin-bottom:4px;' },
        `Held-Out Test ${(1 - run.parameters.alpha) * 100}th-Percentile Error vs. Step (Red dashed = τ ${run.parameters.tolerance}; Purple = Simultaneous h_c ${run.results.simultaneous.steps}; Green = Direct ${run.results.direct.steps})`
      ),
      svg,
    ]);
  }

  buildPythonReproScript(wp) {
    return `#!/usr/bin/env python3
"""Standalone Python/NumPy reproduction of AVA trajectory horizon calibration.
Method version: ava-repro-v2.0.0 (NumPy PCG64 reference generator).
"""
import math
import numpy as np

SEED = ${wp.seed}
N_TRAIN, N_CAL, N_TEST, H = ${wp.nTrain}, ${wp.nCal}, ${wp.nTest}, 40
TOL, ALPHA = ${wp.tolerance}, ${wp.alpha}

rng = np.random.default_rng(SEED)

def step_pendulum(th, om, act, dt=0.12, damp=0.18, g=4.2):
    a1 = -g * np.sin(th) - damp * om + 0.85 * act
    m_th, m_om = th + 0.5 * dt * om, om + 0.5 * dt * a1
    a2 = -g * np.sin(m_th) - damp * m_om + 0.85 * act
    return th + dt * m_om, om + dt * a2

W = rng.normal(0.0, [1.15, 1.15, 0.75, 0.85], size=(56, 4))
B = rng.uniform(0.0, 2 * math.pi, size=56)

def phi(th, om, act):
    base = np.stack([np.sin(th), np.cos(th), om, act], axis=-1)
    rff = math.sqrt(2.0 / 56) * np.cos(base @ W.T + B)
    ones = np.ones((*base.shape[:-1], 1))
    return np.concatenate([rff, base, ones], axis=-1)

th0 = rng.uniform(-1.35, 1.35, N_TRAIN)
om0 = rng.uniform(-1.25, 1.25, N_TRAIN)
u0 = rng.uniform(-1.0, 1.0, N_TRAIN)
th1, om1 = step_pendulum(th0, om0, u0)
X = phi(th0, om0, u0)
Y = np.column_stack([(th1 - th0) + rng.normal(0, ${wp.noiseSd}, N_TRAIN),
                     (om1 - om0) + rng.normal(0, ${wp.noiseSd}, N_TRAIN)])
weights = np.linalg.solve(X.T @ X + ${wp.ridgeLambda} * np.eye(X.shape[1]), X.T @ Y)

def rollout_errors(n_paths):
    th = rng.uniform(-1.05, 1.05, n_paths)
    om = rng.uniform(-0.85, 0.85, n_paths)
    pth, pom = th.copy(), om.copy()
    phase = rng.uniform(0, 2 * math.pi, n_paths)
    errs = np.zeros((n_paths, H))
    for h in range(H):
        act = 0.75 * np.sin(0.32 * (h + 1) + phase)
        th, om = step_pendulum(th, om, act)
        delta = phi(pth, pom, act) @ weights
        pth, pom = pth + delta[:, 0], pom + delta[:, 1]
        errs[:, h] = np.hypot(pth - th, 0.55 * (pom - om))
    return errs

cal = rollout_errors(N_CAL)
test = rollout_errors(N_TEST)

# 1. Pointwise empirical h*
q90 = np.quantile(cal, 1.0 - ALPHA, axis=0)
h_pw = int(np.all(q90[:1] <= TOL) and max([h for h in range(1, H + 1) if np.all(q90[:h] <= TOL)], default=0))

# 2. Simultaneous linear-scale conformal h_c
scales = np.arange(1, H + 1, dtype=float)
scores = np.sort(np.max(cal / scales, axis=1))
r_idx = math.ceil((N_CAL + 1) * (1.0 - ALPHA))
Q = scores[r_idx - 1] if r_idx <= N_CAL else float('inf')
h_sim = max([h for h in range(1, H + 1) if Q * h <= TOL], default=0)

# 3. Direct first-exceedance conformal T_(k) - 1 (follow-up rule)
exceed = [next((h + 1 for h in range(H) if row[h] > TOL), H + 1) for row in cal]
exceed.sort()
k_idx = math.floor((N_CAL + 1) * ALPHA)
h_dir = max(0, exceed[k_idx - 1] - 1) if k_idx >= 1 else 0

for name, h_acc in [('pointwise', h_pw), ('simultaneous', h_sim), ('direct', h_dir)]:
    viol = int(np.sum(np.any(test[:, :h_acc] > TOL, axis=1))) if h_acc > 0 else 0
    print(f"{name:14s} | steps={h_acc:2d} | violating_paths={viol}/{N_TEST} ({viol/N_TEST:.3%})")
`;
  }
}
