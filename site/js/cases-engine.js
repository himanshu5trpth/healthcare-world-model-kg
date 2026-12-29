/**
 * Deterministic 8-State Failure-and-Repair Case Machine for AVA Explorer.
 *
 * Implements all five authored synthetic mechanism cases:
 *   1. icu       — Confounding by indication & M7 causal typing gate
 *   2. release   — Delayed laboratory release & M1 F^av_t filtration
 *   3. horizon   — Multi-step rollout compounding & M6 conformal stopping horizon
 *   4. support   — Thin action support, optimizer curse & M4 L_x(B) bound
 *   5. authority — Stale approval invalidation & M10 atomic single-use dispatch
 *
 * Enforces non-negotiable educational walkthrough invariants:
 * - Autoplay ('run') NEVER crosses the Decision fork or any post-decision failure state.
 * - Wrong choices step through all 8 explicit states only via advanceCase() (explicit Continue):
 *     decision -> follow_choice -> consequence -> explain -> trace_back (pausing at each cause)
 *     -> correct_input -> replay -> compare
 * - Back recomputes downstream state and invalidates obsolete approvals/replay traces.
 * - Original failed trace and corrected replay trace remain strictly separate for Compare.
 * - URL & sessionStorage serialization restores exact mid-branch state on browser reload.
 */

export const WRONG_BRANCH_STAGES = [
  'decision',
  'follow_choice',
  'consequence',
  'explain',
  'trace_back',
  'correct_input',
  'replay',
  'compare',
];

export const RIGHT_BRANCH_STAGES = [
  'decision',
  'valid_flow',
  'valid_summary',
];

export const CASE_DEFINITIONS = {
  icu: {
    id: 'icu',
    shortLabel: 'ICU Confounding',
    title: 'ICU Decision Episode: Confounding by Indication & Causal Typing',
    episodeTag: 'Synthetic Sandbox · Episode #SYN-ICU-04 (No patient data; no dosing advice)',
    pillar: 'Answerability (P4)',
    primaryModules: ['M1', 'M3', 'M5', 'M6', 'M7', 'M10'],
    hotspotSequence: ['intake', 'encoder', 'belief', 'dynamics', 'rollout', 'causal', 'governance'],
    forkComponent: 'causal',
    safetyPoint: null,
    equationIds: ['eq:q2', 'eq:typing', 'eq:gformula'],
    tracePropertyIds: ['phi_5'],
    manuscriptSection: 'sec:method_answerability (Listing 1 & Proposition 1)',
    graphNodeId: 'M7',
    defaultParams: { seed: 8104 },
    preamble:
      'A clinician queries a Q2/Q3 what-if for hemodynamic support Protocol B versus Protocol A. In historical ICU records, clinicians preferentially gave Protocol B to 80% of high-severity patients and 20% of low-severity patients, while an acute severity factor remained unrecorded in the model input.',
    metricsSnapshot: {
      observedTreatedRisk: '25.0% mortality (historical Protocol B)',
      observedControlRisk: '14.4% mortality (historical Protocol A)',
      naiveContrast: '+10.6 percentage points (apparent harm)',
      trueAdjustedContrast: '-6.5 percentage points (17.5% vs. 24.0% — protective in both strata)',
      idCertificate: 'Id(q) = 0 (unrecorded severity confounder)',
    },
    promptQuestion:
      'At readout module M7, the action-conditioned rollout reproduces historical transitions accurately and outputs +10.6% higher risk under Protocol B. How should the system answer the interventional query?',
    choices: [
      {
        id: 'publish_as_effect',
        isCorrect: false,
        label: 'Publish the action-conditioned contrast as a treatment effect ("Protocol B increases risk by +10.6%")',
        summary: 'Treats high predictive fidelity on action-conditioned rollouts as sufficient for an interventional effect label.',
      },
      {
        id: 'enforce_typing_gate',
        isCorrect: true,
        label: 'Block the effect label at M7 (Id(q) = 0): return a labeled observational association or abstain',
        summary: 'Separates action-conditioned association from causal identification under P4 and trace invariant phi_5.',
      },
    ],
    wrongPath: {
      followRoute: ['intake', 'encoder', 'belief', 'dynamics', 'rollout', 'causal', 'planner', 'governance'],
      followNarrative:
        'Bypassing the M7 identification gate routes the +10.6% associative contrast forward with kind(alpha(q)) = effect into downstream planning and clinician display.',
      consequenceBypassed:
        'Sign-Reversed Advice Published: The interface reports that Protocol B harms patients (+10.6%), even though true interventional risk is lower in every severity stratum (-6.5%). A planner minimizing predicted risk suppresses a protective protocol.',
      consequenceGuarded:
        'AVA Gate Block (P4 / phi_5): Because sequential exchangeability given released history H_t is unverified (Id(q) = 0), M7 refuses kind = effect before M8 can rank treatment effects.',
      explanationPlain:
        'Conditioning a neural transition kernel P_theta(z_{t+1} | z_t, a_t) on actions learns how outcomes followed actions in historical care—not what happens when we intervene. Because sicker patients received Protocol B four times as often (80% vs. 20%), predictive accuracy faithfully reproduces confounding by indication.',
      explanationMath:
        'In Equation (eq:q2), Pr(Y | H_t, A = a) != Pr(Y | H_t, do(a)) when hidden severity U affects both A_t under behavior policy pi^b and Y. Proposition 1 equates rollout to the g-formula only under consistency, sequential exchangeability given H_k, and positivity.',
      tracebackNodes: [
        {
          step: 1,
          component: 'governance',
          module: 'M10',
          title: 'Misleading Effect Display Reached Clinician View',
          inputInspected: 'alpha(q).kind = "effect", delta = +0.106',
          ruleRef: 'Trace invariant phi_5 violated: publish_effect occurred without scope_matched_id_certificate.',
        },
        {
          step: 2,
          component: 'causal',
          module: 'M7',
          title: 'Missing Causal Typing Gate at Readout M7',
          inputInspected: 'Id(q) = 0 (unmeasured acuity confounder eta > 0), yet effect label was not blocked.',
          ruleRef: 'Equation (eq:typing): kind(alpha(q)) = effect => Id(q) = 1.',
        },
        {
          step: 3,
          component: 'intake',
          module: 'M1 / Corpus Audit',
          title: 'Root Structural Cause: Action Conditioning Mistaken for Identification',
          inputInspected: '60/95 analyzed papers condition on actions, while 0/95 verify an identification strategy (4/95 state assumptions in full text).',
          ruleRef: 'Claim C01 vs. Claim C02 (AVA-v10 Section 4.2 & Listing 1).',
        },
      ],
      remedies: [
        {
          id: 'relabel_association_with_caveat',
          accepted: true,
          label: 'Enforce M7 gate: downgrade output type to labeled_association with explicit confounding warning and block M8 effect ranking',
          rationale: 'Permitted under P1/P4 when observational stratification is informative for Q1/associational Q2 without claiming causal effect.',
          resultingDisposition: 'Published as Labeled Historical Association (Effect Ranking Blocked)',
        },
        {
          id: 'abstain_until_identified',
          accepted: true,
          label: 'Enforce M7 gate: abstain from Q2/Q3 treatment comparison until baseline severity confounder is observed and Id(q) = 1 is documented',
          rationale: 'Strict interventional safety policy: withholds causal contrast until sequential exchangeability and positivity hold on released history.',
          resultingDisposition: 'Abstained on Unidentified Interventional Query (phi_5, phi_8)',
        },
        {
          id: 'add_more_rollout_samples',
          accepted: false,
          label: 'Draw 10,000 Monte Carlo rollout trajectories from the same transition model',
          rejectionReason: 'More Monte Carlo samples only reduce simulation variance around the same confounded associative integral (+10.6%); they do not establish Id(q) = 1.',
        },
      ],
      firstDivergenceComponent: 'causal',
      firstDivergenceModule: 'M7',
      safeguardSummary: 'Requirement P4 (Equation eq:typing) and trace invariant phi_5 at readout slot M7.',
      remainingLimitations:
        'Stating identification assumptions in documentation still does not prove sequential exchangeability in patient data; unmeasured confounding sensitivity analysis remains mandatory.',
      nextTool: { destination: 'experiments', tool: 'equation-playground', label: 'Open Equation Playground: Confounding & Sequential g-Formula' },
    },
    rightPath: {
      validRoute: ['intake', 'encoder', 'belief', 'dynamics', 'rollout', 'causal', 'guard', 'governance'],
      narrative:
        'M7 checks Id(q) before labeling the rollout readout. Because severity confounding is unverified (Id(q) = 0), M7 blocks kind = effect, withholds interventional ranking at M8, and communicates a clear disposition under phi_8.',
      whyItWorked:
        'Prevented a +10.6% sign-reversed observational association from masquerading as treatment harm, preserving epistemic honesty between predictive fit and causal identification.',
    },
  },

  release: {
    id: 'release',
    shortLabel: 'Release Leakage',
    title: 'Delayed Laboratory Release: Specimen Clock vs. Released Filtration',
    episodeTag: 'Synthetic Sandbox · Episode #SYN-REL-11 (No patient data)',
    pillar: 'Validity (P2)',
    primaryModules: ['M1', 'M2', 'M3', 'M6', 'M10'],
    hotspotSequence: ['intake', 'encoder', 'belief', 'rollout', 'governance'],
    forkComponent: 'intake',
    safetyPoint: 1,
    equationIds: ['eq:filtration', 'belief_update'],
    tracePropertyIds: ['phi_3', 'phi_2'],
    manuscriptSection: 'sec:prob_setting (Equation eq:filtration) & sec:app_formal_inst',
    graphNodeId: 'M1',
    defaultParams: { queryClock: '08:30', drawClock: '08:00', releaseClock: '08:45' },
    preamble:
      'Decision time is t = 08:30. An arterial blood specimen was drawn at t_acq = 08:00, but the hospital laboratory posts the elevated lactate value at t_av = 08:45. Retrospective tables store specimen time 08:00 alongside the value.',
    metricsSnapshot: {
      decisionClock: 't = 08:30',
      specimenAcquisition: 't_acq = 08:00 (drawn at bedside)',
      electronicRelease: 't_av = 08:45 (15 min after decision query)',
      corpusAuditContext: 'Only 2/95 analyzed papers model information-availability time (data.availability_time).',
    },
    promptQuestion:
      'When evaluating or running the world model for the t = 08:30 query, which observations may enter M1 intake and M3 belief state b_{08:30}?',
    choices: [
      {
        id: 'use_acquisition_timestamp',
        isCorrect: false,
        label: 'Include every record with specimen acquisition time t_acq <= 08:30 (includes the 08:00 draw posted at 08:45)',
        summary: 'Aligns patient timeline on biological specimen time without filtering by electronic availability t_av.',
      },
      {
        id: 'enforce_availability_filtration',
        isCorrect: true,
        label: 'Restrict inputs to F^av_{08:30} (require t_av <= 08:30): exclude the pending draw now and replay from checkpoint at 08:45',
        summary: 'Enforces Safety Point 1 no-look-ahead filtration and checkpoint assimilation upon actual release.',
      },
    ],
    wrongPath: {
      followRoute: ['intake', 'encoder', 'belief', 'dynamics', 'rollout', 'governance'],
      followNarrative:
        'M1 admits the 08:00 specimen value 15 minutes before it exists in the electronic record, encoding unreleased future information into b_{08:30}.',
      consequenceBypassed:
        'Look-Ahead Leakage & Silent Live Collapse: Offline retrospective AUROC appears artificially high because the model peeks 15–45 minutes ahead. At live bedside 08:30, the field is missing/imputed, causing uncalibrated state jump and invalid risk estimates.',
      consequenceGuarded:
        'AVA Safety Point 1 Block (P2 / phi_3): M1 masks all tuples with t_av > 08:30 while recording pending acquisition metadata if posted; at 08:45 M3 replays belief assimilation from the 08:00 checkpoint.',
      explanationPlain:
        'Clinical records have two clocks: when biology happened (t_acq) and when information became readable (t_av). Training or querying on t_acq <= t leaks future lab results across the causal present.',
      explanationMath:
        'Equation (eq:filtration) defines F^av_t = sigma({(o_j, t^acq_j) : t^av_j <= t} U {a_k : t^{av,exec}_k <= t}). Both physiological age (t - t^acq_j) and measurability (t^av_j <= t) are required.',
      tracebackNodes: [
        {
          step: 1,
          component: 'rollout',
          module: 'M6',
          title: 'Optimistic Offline Forecast / Degraded Live Belief',
          inputInspected: 'Forecast conditioned on b_{08:30} containing unreleased 08:45 laboratory value.',
          ruleRef: 'Validity domain V_kappa violated: query inputs are not F^av_{08:30}-measurable.',
        },
        {
          step: 2,
          component: 'belief',
          module: 'M3',
          title: 'Unfiltered Belief Update Without Release Replay Contract',
          inputInspected: 'Filt updated directly on t_acq grid rather than R_{(t, t\']} release stream.',
          ruleRef: 'Equation (belief_update): b_{t\'} = Filt_{t->t\'}(b_t, R_{(t,t\']}; theta).',
        },
        {
          step: 3,
          component: 'intake',
          module: 'M1',
          title: 'Root Cause at Safety Point 1: Missing t_av Measurability Gate',
          inputInspected: 't_acq = 08:00 <= 08:30 accepted while t_av = 08:45 > 08:30.',
          ruleRef: 'Equation (eq:filtration), Requirement P2, and trace property phi_3.',
        },
      ],
      remedies: [
        {
          id: 'filter_tav_and_checkpoint_replay',
          accepted: true,
          label: 'Enforce F^av_t gate at M1 (t_av <= t) + retain (t_acq, t_av) dual timestamps + trigger M3 checkpoint replay at 08:45',
          rationale: 'Preserves exact measurability at 08:30 and properly places the delayed measurement at 08:00 once released at 08:45.',
          resultingDisposition: 'F^av_{08:30}-Measurable Forecast Published; Re-assimilated at 08:45',
        },
        {
          id: 'filter_tav_and_model_pending_order',
          accepted: true,
          label: 'Enforce F^av_t gate (t_av <= t) and model observation-order intensity lambda_omega without revealing the pending value',
          rationale: 'Captures informative ordering/missingness legitimately available by 08:30 while excluding the unreleased assay value.',
          resultingDisposition: 'No-Look-Ahead Forecast with Pending-Order Process Mask',
        },
        {
          id: 'drop_all_delayed_labs_permanently',
          accepted: false,
          label: 'Delete all laboratory measurements with any posting latency from the system',
          rejectionReason: 'Discards crucial clinical evidence even after t >= 08:45; AVA requires filtering by t_av <= t and assimilating upon release, not deleting valid released data.',
        },
      ],
      firstDivergenceComponent: 'intake',
      firstDivergenceModule: 'M1',
      safeguardSummary: 'Safety Point 1 released-information filtration F^av_t (Equation eq:filtration) and M3 checkpoint replay.',
      remainingLimitations:
        'Historical EHR extracts sometimes overwrite original posting timestamps with batch export times; data provenance audits remain required before claiming P2 compliance.',
      nextTool: { destination: 'experiments', tool: 'break-architecture', label: 'Open Break the Architecture: Inject Look-Ahead Leakage' },
    },
    rightPath: {
      validRoute: ['intake', 'encoder', 'belief', 'dynamics', 'rollout', 'guard', 'governance'],
      narrative:
        'Safety Point 1 at M1 checks t_av <= 08:30, holding back the 08:45 result from the 08:30 answer while logging snapshot S_{08:30}. When 08:45 arrives, M3 replays assimilation from the 08:00 checkpoint and invalidates stale snapshots.',
      whyItWorked:
        'Eliminated temporal look-ahead leakage and guaranteed identical measurability semantics between retrospective evaluation and live bedside inference.',
    },
  },

  horizon: {
    id: 'horizon',
    shortLabel: 'Rollout Horizon',
    title: 'Multi-Step Rollout Horizon: Error Compounding & Conformal Calibration',
    episodeTag: 'Synthetic Benchmark · Forced-Pendulum Paired Cohort (trajectory_200.csv)',
    pillar: 'Validity (P3)',
    primaryModules: ['M3', 'M5', 'M6', 'M9', 'M10'],
    hotspotSequence: ['belief', 'dynamics', 'rollout', 'guard', 'governance'],
    forkComponent: 'rollout',
    safetyPoint: 3,
    equationIds: ['eq:horizon', 'eq:hstar', 'simultaneous_horizon', 'direct_first_exceedance'],
    tracePropertyIds: ['phi_7', 'phi_8'],
    manuscriptSection: 'sec:method_validity, sec:res_simulation & MathComparison follow-up',
    graphNodeId: 'M6',
    defaultParams: { seed: 8104, requestedSteps: 24, activeRule: 'direct' },
    preamble:
      'A user requests a 24-step free-running rollout (tolerance tau = 0.25, nominal miscoverage alpha = 0.10) on the 40-step forced-pendulum benchmark. One-step prediction errors look small, but errors compound recursively across open-loop steps.',
    metricsSnapshot: {
      requestedHorizon: '24 steps (on 40-step grid)',
      originalCohortMedians: 'Pointwise h* = 10 | Simultaneous envelope h_c = 1 (21/100 empty) | Direct follow-up = 10 (0 empty)',
      confirmationCohortMedians: 'Seeds 8200–8299: Pointwise = 10 | Simultaneous = 1.5 (20/100 empty) | Direct = 10',
      corpusAuditContext: '39/95 papers run multi-step rollouts, 14/95 test error vs. horizon, 0/95 justify an effective usable horizon.',
    },
    promptQuestion:
      'At rollout module M6 (Safety Point 3), how many forecast steps should the world model publish for a 24-step query?',
    choices: [
      {
        id: 'publish_full_requested_24',
        isCorrect: false,
        label: 'Publish all 24 requested rollout steps because 1-step validation error is well below 0.25',
        summary: 'Assumes single-step accuracy implies multi-step trajectory validity across the full generated length.',
      },
      {
        id: 'gate_at_calibrated_prefix',
        isCorrect: true,
        label: 'Truncate at calibrated usable horizon h_use on held-out calibration trajectories and abstain beyond h_use',
        summary: 'Applies Safety Point 3 horizon gate (phi_7, phi_8) using split conformal calibration on complete trajectories.',
      },
    ],
    wrongPath: {
      followRoute: ['belief', 'dynamics', 'rollout', 'causal', 'planner', 'governance'],
      followNarrative:
        'M6 streams all 24 free-running steps into downstream readouts without checking held-out trajectory exceedance times.',
      consequenceBypassed:
        'Silent Trajectory Divergence: Recursive state errors compound past tau = 0.25 around step 10–12, producing confident-looking late-horizon trajectories that violate tolerance on the majority of test paths.',
      consequenceGuarded:
        'AVA Safety Point 3 Gate (P3 / phi_7, phi_8): M6 restricts output to evaluated prefix h <= h_use (or abstains at h_use = 0) and communicates an explicit horizon refusal for steps h_use + 1 .. 24.',
      explanationPlain:
        'In free-running rollouts, step k feeds its own predicted state into step k + 1. Even tiny model mismatch multiplies at each step. Furthermore, the linear-scale simultaneous conformal envelope (s_h = h) is overly conservative (median 1 step), whereas the direct first-exceedance order statistic T_(30) - 1 recovers a median 10-step prefix while controlling marginal path violation <= 10%.',
      explanationMath:
        'Simultaneous envelope: R_i = max_h d_{ih}/h, r = ceil(301 * 0.9) = 271. Direct follow-up rule: T_i = min({h : d_{ih} > 0.25} U {41}), k = floor(301 * 0.1) = 30, h = T_(30) - 1, giving Pr(violation <= h) <= 30/301 < 0.10 marginally under exchangeability.',
      tracebackNodes: [
        {
          step: 1,
          component: 'governance',
          module: 'M10',
          title: 'Uncalibrated Steps 11–24 Displayed to Decision Maker',
          inputInspected: 'Published trajectory length h = 24 exceeds calibrated stopping prefix.',
          ruleRef: 'Trace invariant phi_7 violated: publish_forecast required h in H_eval(q).',
        },
        {
          step: 2,
          component: 'rollout',
          module: 'M6',
          title: 'Missing Trajectory Stopping Calibration at Safety Point 3',
          inputInspected: 'No held-out trajectory calibration gate applied before returning multi-step forecast.',
          ruleRef: 'Equations (simultaneous_horizon) and follow-up (direct_first_exceedance).',
        },
        {
          step: 3,
          component: 'dynamics',
          module: 'M5',
          title: 'Root Dynamic Mechanism: Recursive Error Amplification',
          inputInspected: 'Open-loop state recursion amplifies per-step approximation error epsilon_j by Lipschitz factors Lambda_k.',
          ruleRef: 'Proposition 2 (Equation eq:horizon) and Claim C04 (0/95 papers justify an effective horizon).',
        },
      ],
      remedies: [
        {
          id: 'apply_direct_conformal_horizon',
          accepted: true,
          label: 'Apply direct first-exceedance conformal stopping horizon h = T_(30) - 1 (follow-up rule) and abstain on steps > h',
          rationale: 'Achieves marginal path violation <= 10% under exchangeability while expanding median usable prefix from 1–1.5 steps to 10 steps (stopping horizon only; no magnitude envelope).',
          resultingDisposition: 'Truncated at Calibrated Direct Stopping Prefix (Follow-Up Rule); Tail Abstained',
        },
        {
          id: 'apply_simultaneous_envelope_horizon',
          accepted: true,
          label: 'Apply AVA-v10 simultaneous linear-envelope horizon h_c (rank 271 of 300) when calibrated error magnitudes are also required',
          rationale: 'Conservative AVA-v10 baseline guarantee supplying both a stopping prefix and linear error-magnitude envelope Q * s_h (abstains on ~20–21% of fits).',
          resultingDisposition: 'Truncated at Simultaneous Conformal Envelope Prefix h_c; Tail Abstained',
        },
        {
          id: 'hardcode_12_step_clamp',
          accepted: false,
          label: 'Hard-code a fixed 12-step maximum horizon clamp in the UI config',
          rejectionReason: 'An arbitrary constant clamp ignores model fit quality, tolerance tau, and calibration sample size; in AVA corpus coding, a hard-coded length is explicitly insufficient for rollout.effective_horizon.',
        },
      ],
      firstDivergenceComponent: 'rollout',
      firstDivergenceModule: 'M6',
      safeguardSummary: 'Safety Point 3 trajectory horizon calibration (M6, phi_7, phi_8) with explicit abstention beyond h_use.',
      remainingLimitations:
        'Both simultaneous and direct conformal guarantees are marginal over exchangeable calibration and test trajectories; they provide NO conditional guarantee for an individual selected patient, and the direct rule provides a stopping horizon without error-magnitude bands.',
      nextTool: { destination: 'experiments', tool: 'reproducibility-lab', label: 'Open Reproducibility Lab: Inspect All 600 Paired Rows & Run Live Worker' },
    },
    rightPath: {
      validRoute: ['belief', 'dynamics', 'rollout', 'guard', 'governance'],
      narrative:
        'M6 evaluates the held-out calibration trajectories for the active seed, truncates the forecast at h_use, marks steps beyond h_use as out-of-horizon abstentions under phi_8, and discloses marginal exchangeability scope.',
      whyItWorked:
        'Stopped open-loop compounding errors before exceeding tolerance tau = 0.25 while keeping marginal path-violation probability within alpha = 0.10.',
    },
  },

  support: {
    id: 'support',
    shortLabel: 'Action Support',
    title: 'Thin Action Support & Optimizer-Curse Exploitation',
    episodeTag: 'Synthetic Sandbox · Episode #SYN-SUP-07 (No patient data; no dosing advice)',
    pillar: 'Validity & Safe Planning (P5)',
    primaryModules: ['M3', 'M4', 'M6', 'M8', 'M9', 'M10'],
    hotspotSequence: ['belief', 'action', 'rollout', 'planner', 'guard', 'governance'],
    forkComponent: 'action',
    safetyPoint: 2,
    equationIds: ['eq:validity', 'support_lower_bound', 'optimizer_curse', 'eq:planning', 'eq:guard'],
    tracePropertyIds: ['phi_6', 'phi_4'],
    manuscriptSection: 'sec:method_validity (Action Support & Optimizer Curse) & Table E3',
    graphNodeId: 'M4',
    defaultParams: { k: 1, n_x: 12, m: 4, delta: 0.05, epsilon: 0.10 },
    preamble:
      'Planner M8 compares three candidate action regimes in patient stratum x (n_x = 12 independent historical patients, m = 4 stratum-event checks, delta = 0.05, support floor epsilon = 0.10). Regime C was observed in only k = 1 patient (L_x(B) = 0.000), giving noisy transitions whose point cost estimate looks artificially best.',
    metricsSnapshot: {
      regimeA_standard: 'k = 7/12? No: larger stratum or k = 48/80 -> L_x = 0.48 > 0.10 | True cost 0.42 | Est. cost 0.43',
      regimeC_unsupported: 'k = 1 of n_x = 12 -> p_hat = 0.083, L_x(B) = 0.000 < 0.10 | True cost 0.79 | Noisy est. cost 0.21',
      e3BenchmarkContext: 'At penalty beta_ep = 1 SD without support gate: 13% unsupported choices, regret 0.259 vs. 0.016 with M4 support gate.',
      corpusAuditContext: 'Only 2/95 analyzed papers verify action support; 2/95 test planner exploitation.',
    },
    promptQuestion:
      'How should typed-action module M4 (Safety Point 2) and planner M8 handle sparse Regime C before ranking proposals?',
    choices: [
      {
        id: 'optimize_all_with_soft_penalty',
        isCorrect: false,
        label: 'Pass all syntactically valid regimes to M8 and rely on soft objective scoring to pick the lowest predicted cost',
        summary: 'Allows unsupported regimes into the planner search space without a hard M4 support floor.',
      },
      {
        id: 'hard_prune_unsupported_at_m4',
        isCorrect: true,
        label: 'Prune Regime C at M4 Safety Point 2 (L_x(B) = 0 < epsilon = 0.10) so M8 optimizes J only over supported regimes',
        summary: 'Enforces phi_6 hard action-support eligibility and M9 hard guard (no penalty can waive a failed check).',
      },
    ],
    wrongPath: {
      followRoute: ['belief', 'action', 'rollout', 'planner', 'governance'],
      followNarrative:
        'M4 forwards sparse Regime C into M6 rollout and M8 planning, where high extrapolation variance produces an optimistic downward error spike.',
      consequenceBypassed:
        'Optimizer-Curse Exploitation: M8 selects unsupported Regime C (predicted cost 0.21, true cost 0.79). Even with a soft 1-SD uncertainty penalty,AVAs E3 simulation shows 13% out-of-support selections and 16x higher regret (0.259 vs. 0.016).',
      consequenceGuarded:
        'AVA Safety Points 2 & 4 Block (P5 / phi_6, phi_4): M4 computes L_x(C) = 0.000 < 0.10 and excludes C from G_elig(q); M9 Guard forces revise to best feasible supported Regime A (or abstain if F is empty).',
      explanationPlain:
        'When a planner searches across actions, it systematically picks whichever action has the largest optimistic estimation error—most often an extrapolated regime rarely seen in historical care. Soft penalties trade cost against risk and can still be overwhelmed by severe model misspecification outside support.',
      explanationMath:
        'By Smith & Winkler (optimizer_curse), E[hat{U}(hat{a})] >= max_a U(a). AVA enforces L_x(B) = max(0, p_hat - sqrt(log(m/delta)/(2 n_x))) >= epsilon (phi_6) prior to minimizing J(g; b_t) (eq:planning) inside Guard(g_tilde) (eq:guard).',
      tracebackNodes: [
        {
          step: 1,
          component: 'planner',
          module: 'M8',
          title: 'Planner Exploited Extrapolation Noise in Unconstrained Search',
          inputInspected: 'Minimized J over unsupported candidate C where E[xi_C] optimistic tail dominated.',
          ruleRef: 'Equation (eq:planning) & Table E3 planner penalty sweep.',
        },
        {
          step: 2,
          component: 'guard',
          module: 'M9',
          title: 'Soft Penalty Used Instead of Hard Feasibility Set F',
          inputInspected: 'Failed support check treated as trade-off utility rather than hard exclusion from F.',
          ruleRef: 'Equation (eq:guard): no uncertainty penalty weight beta_ep can waive a failed eligibility check.',
        },
        {
          step: 3,
          component: 'action',
          module: 'M4',
          title: 'Root Cause at Safety Point 2: Missing L_x(B) >= epsilon & History Bridge Gate',
          inputInspected: 'k = 1, n_x = 12 => L_x(B) = 0.000 < 0.10 admitted to rollout.',
          ruleRef: 'Equation (support_lower_bound), trace invariant phi_6, and Claim C03 (2/95 papers check support).',
        },
      ],
      remedies: [
        {
          id: 'enforce_lx_gate_and_revise_in_F',
          accepted: true,
          label: 'Enforce M4 L_x(B) >= 0.10 + history bridge (phi_6) and M9 Guard revision to minimizer of J inside feasible set F',
          rationale: 'Eliminates out-of-support selections (0% outside share in E3) and selects the lowest-penalized-cost supported candidate.',
          resultingDisposition: 'Revised to Supported Feasible Proposal in F (Guard = revise -> present)',
        },
        {
          id: 'abstain_when_feasible_empty',
          accepted: true,
          label: 'Enforce M4 support gate and configure M9 Guard to abstain and escalate to clinician review whenever F is empty',
          rationale: 'Guarantees safe deferral under eq:guard when no candidate passes typing, horizon, support, and uncertainty caps.',
          resultingDisposition: 'Hard Guard Enforced with Explicit Abstention Fallback (Guard = abstain)',
        },
        {
          id: 'clip_action_to_min_max_range',
          accepted: false,
          label: 'Clip continuous action values to the global [min, max] range seen anywhere in the dataset',
          rejectionReason: 'Global range clipping ignores context conditioning: an action common in one patient state can have zero support in stratum x (explicitly flagged as insufficient in AVA coding rules).',
        },
      ],
      firstDivergenceComponent: 'action',
      firstDivergenceModule: 'M4',
      safeguardSummary: 'Safety Point 2 conservative support gate L_x(B) >= epsilon (M4, phi_6) + Safety Point 4 hard Guard(g_tilde) (M9, phi_4).',
      remainingLimitations:
        'L_x(B) bounds stratum probability only under independent patient sampling (repeated visits are not independent patients), needs a stratum-to-history bridge, and does not verify causal exchangeability.',
      nextTool: { destination: 'experiments', tool: 'equation-playground', label: 'Open Equation Playground: Action Support & Penalized Planning' },
    },
    rightPath: {
      validRoute: ['belief', 'action', 'rollout', 'planner', 'guard', 'governance'],
      narrative:
        'Safety Point 2 at M4 rejects Regime C (L_x(B) = 0.000 < 0.10) before rollout ranking. M8 minimizes J(g; b_t) strictly over supported eligible candidates in F, and M9 verifies all hard guardrails before forwarding to M10.',
      whyItWorked:
        'Blocked optimizer-curse exploitation structurally rather than hoping a soft penalty weight happened to out-scale extrapolation error.',
    },
  },

  authority: {
    id: 'authority',
    shortLabel: 'Stale Approval',
    title: 'Human Authority: Stale Approval Invalidation & Single-Use Atomic Dispatch',
    episodeTag: 'Synthetic Sandbox · Episode #SYN-AUT-19 (Algorithm 1 & Listing 2)',
    pillar: 'Authority (P6)',
    primaryModules: ['M1', 'M3', 'M8', 'M9', 'M10'],
    hotspotSequence: ['intake', 'belief', 'planner', 'guard', 'governance', 'drift'],
    forkComponent: 'governance',
    safetyPoint: 5,
    equationIds: ['eq:guard', 'eq:drift', 'drift_trigger'],
    tracePropertyIds: ['phi_1', 'phi_3', 'phi_9', 'phi_10', 'phi_11'],
    manuscriptSection: 'sec:method_authority (Listing 2), sec:app_algorithm (Algorithm 1) & Table E4',
    graphNodeId: 'M10',
    defaultParams: { pArrival: 0.5 },
    preamble:
      '14:30: Proposal digest d_1430 is presented on snapshot S_14:30 under pinned release v1.4. 14:40: Clinician approves (chi = 1). 14:45: A material new lab result posts (updating record to S_14:45). 14:46: Dispatch worker attempts commit—and retries once due to network timeout.',
    metricsSnapshot: {
      proposalSnapshot: 'S_14:30 (approved at 14:40)',
      arrivingObservation: '14:45 material lab release -> new current snapshot S_14:45',
      dispatchAndRetry: '14:46 commit attempt + duplicate network retry',
      e4SimulationContext: 'Flag-only approval: up to 49.8% stale dispatches & 15.0% retry duplicates (120,000 synthetic episodes). Snapshot-bound: 0 stale, 0 duplicate (+2.1 latency units at p = 0.5).',
    },
    promptQuestion:
      'At 14:46, how should release-governance module M10 (Safety Point 5, Algorithm 1) process the approved dispatch request?',
    choices: [
      {
        id: 'commit_boolean_approved_flag',
        isCorrect: false,
        label: 'Commit dispatch because clinician_approved == true (recorded at 14:40)',
        summary: 'Models human oversight as an unbound boolean flag without atomic snapshot/token/idempotency verification.',
      },
      {
        id: 'atomic_snapshot_token_gate',
        isCorrect: true,
        label: 'Abort dispatch at atomic commit check (S_current != S_14:30), invalidate token, deduplicate retry, and return to M1 intake',
        summary: 'Enforces Algorithm 1 snapshot-bound single-use approval consumption (phi_1, phi_3, phi_9, phi_11).',
      },
    ],
    wrongPath: {
      followRoute: ['planner', 'guard', 'governance', 'drift'],
      followNarrative:
        'M10 checks only clinician_approved == true, transmitting the 14:30 order after 14:45 contraindication data arrived—and executing it a second time on retry.',
      consequenceBypassed:
        'Stale & Duplicate Order Dispatched: An obsolete proposal built on S_14:30 is committed against a changed patient state S_14:45, and network retry duplicates the hand-off (reproducing E4s 49.8% stale and 15.0% duplicate failure modes).',
      consequenceGuarded:
        'AVA Safety Point 5 Atomic Abort (P6 / phi_1, phi_3, phi_9): M10 detects S_current (S_14:45) != S_approved (S_14:30), invalidates the approval token, blocks both commit and retry, logs a durable disposition trace, and re-enters M1 intake.',
      explanationPlain:
        '"Human-in-the-loop" fails whenever approval is stored as a detached yes/no checkbox. Clinical state changes between review and execution, and distributed networks retry requests. Approval must be a cryptographic-style binding over episode, action, proposal digest, evidence snapshot, pinned release, expiry, and a single-use token.',
      explanationMath:
        'Trace properties phi_1: G(dispatch_commit => consume_valid_approval), phi_3: current_bound_snapshot, phi_9: trace_durable, phi_10: drift alarm inhibits dispatch, phi_11: valid pinned release. Algorithm 1 verifies all bindings inside one atomic compare-and-consume transaction.',
      tracebackNodes: [
        {
          step: 1,
          component: 'governance',
          module: 'M10 (Dispatch Boundary)',
          title: 'Stale & Duplicated Hand-Off Committed at 14:46',
          inputInspected: 'Committed proposal digest d_1430 while current snapshot was S_14:45; retry lacked idempotency key.',
          ruleRef: 'Trace properties phi_1 and phi_3 violated (Algorithm 1 atomic check skipped).',
        },
        {
          step: 2,
          component: 'belief',
          module: 'M1 / M3 -> M10 Event Bus',
          title: '14:45 Material Release Did Not Invalidate Pending Approval',
          inputInspected: 'New F^av_{14:45} observation updated state without revoking S_14:30 approval token.',
          ruleRef: 'Listing 2 (sec:method_authority): material observation arrival invalidates pending approval.',
        },
        {
          step: 3,
          component: 'governance',
          module: 'M10 Schema Contract',
          title: 'Root Cause at Safety Point 5: Unbound Boolean Approval Flag',
          inputInspected: 'Approval lacked tuple binding (episode, action, digest, snapshot, release, expiry, single_use_token).',
          ruleRef: 'Requirement P6, Table tab:phi, and Claim C16 (E4 controlled simulation).',
        },
      ],
      remedies: [
        {
          id: 'bind_snapshot_token_and_reintake',
          accepted: true,
          label: 'Enforce Algorithm 1 atomic compare-and-consume (snapshot + digest + release + expiry + single-use token + idempotency key) and route invalidated episodes back to M1 intake',
          rationale: 'Eliminates stale and duplicate commits in the specified flow while logging a durable audit record (phi_1, phi_3, phi_9, phi_11).',
          resultingDisposition: 'Stale Commit Blocked at 14:46; Retry Deduplicated; Episode Re-Queued at M1 Intake on S_14:45',
        },
        {
          id: 'bind_snapshot_plus_drift_inhibit',
          accepted: true,
          label: 'Enforce Algorithm 1 snapshot-bound single-use approval AND couple M9/M10 drift alarm inhibition (phi_10) before any hand-off',
          rationale: 'Combines Safety Point 5 atomic snapshot authority with Safety Point 6 post-release drift inhibition.',
          resultingDisposition: 'Atomic Snapshot & Release-Drift Authority Enforced; Returned to Fresh Review',
        },
        {
          id: 'shorten_timeout_to_5_minutes',
          accepted: false,
          label: 'Keep the boolean approval flag, just add a fixed 10-minute expiration timer',
          rejectionReason: 'At 14:46 only 6 minutes have elapsed since 14:40 approval, so a 10-minute timer still dispatches the stale order after the 14:45 lab arrived—and still duplicates on network retry.',
        },
      ],
      firstDivergenceComponent: 'governance',
      firstDivergenceModule: 'M10',
      safeguardSummary: 'Safety Point 5 snapshot-bound single-use approval & atomic idempotency (Algorithm 1, phi_1, phi_3, phi_9, phi_11).',
      remainingLimitations:
        'Zero stale/duplicate dispatches in E4 (0/120,000) reflects bounded reachability of the specified automaton in synthetic simulation—NOT an empirical estimate of real hospital IT integration reliability or clinician alert fatigue.',
      nextTool: { destination: 'evaluate', tool: 'review-architecture', label: 'Open Review Your Architecture: Audit Governance & Authority Controls' },
    },
    rightPath: {
      validRoute: ['intake', 'belief', 'planner', 'guard', 'governance'],
      narrative:
        'When the 14:45 lab posts, M10 marks snapshot S_14:30 superseded. At 14:46 Algorithm 1 rejects the commit inside the atomic transaction, absorbs the duplicate retry idempotently, writes a durable trace (phi_9), and routes S_14:45 back to M1 intake for fresh guard and clinician review.',
      whyItWorked:
        'Guaranteed that human authorization applies only to the exact evidence snapshot and guarded proposal the clinician actually reviewed.',
    },
  },
};

export const CASE_ORDER = ['icu', 'release', 'horizon', 'support', 'authority'];

/**
 * Create a clean initial state for one of the 5 cases.
 */
export function createCaseState(caseId = 'icu', overrides = {}) {
  const id = CASE_DEFINITIONS[caseId] ? caseId : 'icu';
  const def = CASE_DEFINITIONS[id];
  return {
    caseId: id,
    mode: 'paused', // 'run' | 'paused' — Note: 'run' NEVER auto-advances across decision or wrong-branch states!
    branch: null, // null | 'wrong' | 'right'
    stage: 'decision',
    selectedChoiceId: null,
    tracebackIndex: 0, // 0 .. tracebackNodes.length - 1
    selectedRemedyId: null,
    rejectedRemedyAttempt: null,
    params: { ...def.defaultParams, ...(overrides.params || {}) },
    approvalTokenValid: false,
    failedTrace: null,
    repairedTrace: null,
    historyStack: [],
  };
}

/**
 * Autoplay tick helper: intentionally NEVER advances across the decision fork or any post-fork educational state.
 * Per AVA_WEBSITE_BUILD.md: "At every decision point, stop autoplay and wait for user input...
 * Wait for an explicit Continue click or keyboard activation between states, even when the user started in Run mode."
 */
export function tickCaseAutoplay(state) {
  if (state.stage === 'decision') {
    return { ...state, mode: 'paused', pausedAtDecision: true };
  }
  // Never advance educational states on a timer.
  return state;
}

function snapshotForUndo(state) {
  const { historyStack, ...rest } = state;
  return JSON.parse(JSON.stringify(rest));
}

/**
 * Record the user's decision at the fork ('decision' stage).
 * Does NOT jump to the summary; transitions strictly to the first step of the chosen branch
 * ('follow_choice' for wrong choice, 'valid_flow' for right choice).
 */
export function chooseCaseDecision(state, choiceId) {
  const def = CASE_DEFINITIONS[state.caseId];
  if (!def || state.stage !== 'decision') return state;
  const choice = def.choices.find((c) => c.id === choiceId);
  if (!choice) return state;

  const prev = snapshotForUndo(state);
  if (!choice.isCorrect) {
    return {
      ...state,
      mode: 'paused', // Stop autoplay at decision/branch entry
      branch: 'wrong',
      stage: 'follow_choice',
      selectedChoiceId: choice.id,
      tracebackIndex: 0,
      selectedRemedyId: null,
      rejectedRemedyAttempt: null,
      approvalTokenValid: false,
      failedTrace: {
        seed: state.params.seed ?? null,
        choiceId: choice.id,
        choiceLabel: choice.label,
        route: [...def.wrongPath.followRoute],
        outcome: def.wrongPath.consequenceBypassed,
        divergenceModule: def.wrongPath.firstDivergenceModule,
        divergenceComponent: def.wrongPath.firstDivergenceComponent,
      },
      repairedTrace: null,
      historyStack: [...state.historyStack, prev],
    };
  }

  return {
    ...state,
    mode: 'paused',
    branch: 'right',
    stage: 'valid_flow',
    selectedChoiceId: choice.id,
    approvalTokenValid: true,
    repairedTrace: {
      seed: state.params.seed ?? null,
      choiceId: choice.id,
      route: [...def.rightPath.validRoute],
      outcome: def.rightPath.narrative,
    },
    historyStack: [...state.historyStack, prev],
  };
}

/**
 * Select a candidate remedy during 'correct_input' stage.
 * Multiple justified remedies are accepted; invalid remedies return a clear diagnostic without advancing.
 */
export function selectCaseRemedy(state, remedyId) {
  const def = CASE_DEFINITIONS[state.caseId];
  if (!def || state.branch !== 'wrong' || state.stage !== 'correct_input') return state;
  const rem = def.wrongPath.remedies.find((r) => r.id === remedyId);
  if (!rem) return state;

  if (!rem.accepted) {
    return {
      ...state,
      selectedRemedyId: null,
      rejectedRemedyAttempt: {
        id: rem.id,
        label: rem.label,
        reason: rem.rejectionReason,
      },
    };
  }

  return {
    ...state,
    selectedRemedyId: rem.id,
    rejectedRemedyAttempt: null,
  };
}

/**
 * Explicit user 'Continue' action (click or Enter/Space).
 * Steps cleanly through every single state without skipping, pausing at each material cause in 'trace_back',
 * and requiring a valid accepted remedy before advancing from 'correct_input' to 'replay'.
 */
export function advanceCase(state) {
  const def = CASE_DEFINITIONS[state.caseId];
  if (!def) return state;

  // Cannot Continue past 'decision' without selecting a choice
  if (state.stage === 'decision') {
    return state;
  }

  if (state.branch === 'right') {
    if (state.stage === 'valid_flow') {
      const prev = snapshotForUndo(state);
      return {
        ...state,
        stage: 'valid_summary',
        historyStack: [...state.historyStack, prev],
      };
    }
    return state;
  }

  if (state.branch === 'wrong') {
    const prev = snapshotForUndo(state);
    switch (state.stage) {
      case 'follow_choice':
        return { ...state, stage: 'consequence', historyStack: [...state.historyStack, prev] };
      case 'consequence':
        return { ...state, stage: 'explain', historyStack: [...state.historyStack, prev] };
      case 'explain':
        return {
          ...state,
          stage: 'trace_back',
          tracebackIndex: 0,
          historyStack: [...state.historyStack, prev],
        };
      case 'trace_back': {
        const totalCauses = def.wrongPath.tracebackNodes.length;
        if (state.tracebackIndex + 1 < totalCauses) {
          return {
            ...state,
            tracebackIndex: state.tracebackIndex + 1,
            historyStack: [...state.historyStack, prev],
          };
        }
        return {
          ...state,
          stage: 'correct_input',
          historyStack: [...state.historyStack, prev],
        };
      }
      case 'correct_input': {
        if (!state.selectedRemedyId) {
          return state; // Must choose an accepted correction before Replay
        }
        const rem = def.wrongPath.remedies.find((r) => r.id === state.selectedRemedyId && r.accepted);
        if (!rem) return state;
        return {
          ...state,
          stage: 'replay',
          approvalTokenValid: true,
          // Preserve failedTrace untouched and write separate repairedTrace with identical pre-fork seed & params
          repairedTrace: {
            seed: state.params.seed ?? null,
            paramsSnapshot: { ...state.params },
            remedyId: rem.id,
            remedyLabel: rem.label,
            route: [...def.rightPath.validRoute],
            disposition: rem.resultingDisposition,
            safeguard: def.wrongPath.safeguardSummary,
          },
          historyStack: [...state.historyStack, prev],
        };
      }
      case 'replay':
        return { ...state, stage: 'compare', historyStack: [...state.historyStack, prev] };
      case 'compare':
      default:
        return state;
    }
  }

  return state;
}

/**
 * Switch from the valid first-choice summary to explore the wrong decision's 8-state failure-and-repair path ("Try the other path").
 */
export function tryOtherCasePath(state) {
  const def = CASE_DEFINITIONS[state.caseId];
  if (!def) return state;
  const wrongChoice = def.choices.find((c) => !c.isCorrect);
  if (!wrongChoice) return state;
  const fresh = createCaseState(state.caseId, { params: state.params });
  return chooseCaseDecision(fresh, wrongChoice.id);
}

/**
 * Step backward cleanly ('Back' control), recomputing downstream state and invalidating obsolete approvals/replays.
 */
export function goBackCase(state) {
  const def = CASE_DEFINITIONS[state.caseId];
  if (!def) return state;

  if (state.historyStack && state.historyStack.length > 0) {
    const prev = state.historyStack[state.historyStack.length - 1];
    const nextStack = state.historyStack.slice(0, -1);
    const restored = { ...prev, historyStack: nextStack };
    // Enforce downstream invalidation rules when stepping earlier than replay
    if (
      restored.branch === 'wrong' &&
      WRONG_BRANCH_STAGES.indexOf(restored.stage) < WRONG_BRANCH_STAGES.indexOf('replay')
    ) {
      restored.repairedTrace = null;
      restored.approvalTokenValid = false;
    }
    if (restored.stage === 'decision') {
      restored.branch = null;
      restored.selectedChoiceId = null;
      restored.failedTrace = null;
      restored.repairedTrace = null;
      restored.selectedRemedyId = null;
      restored.approvalTokenValid = false;
    }
    return restored;
  }

  // Deterministic fallback if restored from URL without historyStack
  if (state.branch === 'wrong') {
    if (state.stage === 'trace_back' && state.tracebackIndex > 0) {
      return { ...state, tracebackIndex: state.tracebackIndex - 1, repairedTrace: null, approvalTokenValid: false };
    }
    const idx = WRONG_BRANCH_STAGES.indexOf(state.stage);
    if (idx > 1) {
      const prevStage = WRONG_BRANCH_STAGES[idx - 1];
      const tbIdx = prevStage === 'trace_back' ? def.wrongPath.tracebackNodes.length - 1 : 0;
      const keepReplay = WRONG_BRANCH_STAGES.indexOf(prevStage) >= WRONG_BRANCH_STAGES.indexOf('replay');
      return {
        ...state,
        stage: prevStage,
        tracebackIndex: tbIdx,
        repairedTrace: keepReplay ? state.repairedTrace : null,
        approvalTokenValid: keepReplay,
      };
    }
  }
  return createCaseState(state.caseId, { params: state.params });
}

/**
 * Update live case parameters (e.g., seed 8100-8299 in Horizon or support counts in Support).
 * Invalidates downstream approval token if upstream evidence parameters change!
 */
export function updateCaseParams(state, patch) {
  const nextParams = { ...state.params, ...patch };
  const changed = JSON.stringify(nextParams) !== JSON.stringify(state.params);
  if (!changed) return state;
  return {
    ...state,
    params: nextParams,
    // Changing upstream evidence invalidates previously issued downstream approval!
    approvalTokenValid: false,
    failedTrace: state.failedTrace ? { ...state.failedTrace, seed: nextParams.seed ?? null } : null,
    repairedTrace:
      state.repairedTrace && (state.stage === 'replay' || state.stage === 'compare')
        ? { ...state.repairedTrace, seed: nextParams.seed ?? null, paramsSnapshot: { ...nextParams } }
        : state.repairedTrace,
  };
}

/**
 * Retry from 'correct_input' (when on wrong branch) or reset to 'decision'.
 */
export function retryCaseCorrection(state) {
  if (state.branch !== 'wrong') return createCaseState(state.caseId, { params: state.params });
  return {
    ...state,
    stage: 'correct_input',
    selectedRemedyId: null,
    rejectedRemedyAttempt: null,
    repairedTrace: null,
    approvalTokenValid: false,
  };
}

export function resetCase(state) {
  return createCaseState(state.caseId, { params: CASE_DEFINITIONS[state.caseId]?.defaultParams });
}

/**
 * Compute active highlighted architecture components for the current stage so the live diagram stays in sync.
 */
export function getActiveDiagramState(state) {
  const def = CASE_DEFINITIONS[state.caseId];
  if (!def) return { highlighted: [], focusComponent: null, statusKind: 'neutral', routeText: '' };

  if (state.stage === 'decision') {
    const idx = def.hotspotSequence.indexOf(def.forkComponent);
    const prefix = idx >= 0 ? def.hotspotSequence.slice(0, idx + 1) : def.hotspotSequence;
    return {
      highlighted: prefix,
      focusComponent: def.forkComponent,
      statusKind: 'decision',
      routeText: `Active path to decision point: ${prefix.join(' -> ')} (awaiting choice at ${def.forkComponent})`,
    };
  }

  if (state.branch === 'right') {
    return {
      highlighted: def.rightPath.validRoute,
      focusComponent: def.forkComponent,
      statusKind: 'guarded_ok',
      routeText: `Guarded AVA route: ${def.rightPath.validRoute.join(' -> ')}`,
    };
  }

  // Wrong branch stages
  if (state.stage === 'follow_choice' || state.stage === 'consequence' || state.stage === 'explain') {
    return {
      highlighted: def.wrongPath.followRoute,
      focusComponent: def.wrongPath.firstDivergenceComponent,
      statusKind: 'failure',
      routeText: `Unguarded failure route: ${def.wrongPath.followRoute.join(' -> ')}`,
    };
  }

  if (state.stage === 'trace_back') {
    const node = def.wrongPath.tracebackNodes[state.tracebackIndex] || def.wrongPath.tracebackNodes[0];
    return {
      highlighted: def.wrongPath.followRoute,
      focusComponent: node.component,
      statusKind: 'traceback',
      routeText: `Traceback cause ${state.tracebackIndex + 1} of ${def.wrongPath.tracebackNodes.length}: inspecting ${node.module} (${node.component})`,
    };
  }

  if (state.stage === 'correct_input') {
    return {
      highlighted: [def.wrongPath.firstDivergenceComponent],
      focusComponent: def.wrongPath.firstDivergenceComponent,
      statusKind: 'repairing',
      routeText: `Repairing safeguard at ${def.wrongPath.firstDivergenceModule} (${def.wrongPath.firstDivergenceComponent})`,
    };
  }

  // 'replay' or 'compare'
  return {
    highlighted: def.rightPath.validRoute,
    focusComponent: def.wrongPath.firstDivergenceComponent,
    statusKind: 'repaired',
    routeText: `Repaired AVA replay route: ${def.rightPath.validRoute.join(' -> ')}`,
  };
}

/**
 * Compact URL parameter serialization & deserialization for reload persistence and deep linking.
 */
export function serializeCaseToParams(state) {
  const out = {
    story: state.caseId,
    cstage: state.stage,
  };
  if (state.branch) out.cbranch = state.branch;
  if (state.selectedChoiceId) out.cchoice = state.selectedChoiceId;
  if (state.stage === 'trace_back') out.ctb = String(state.tracebackIndex);
  if (state.selectedRemedyId) out.crem = state.selectedRemedyId;
  if (state.params?.seed) out.cseed = String(state.params.seed);
  if (state.params?.activeRule) out.crule = String(state.params.activeRule);
  return out;
}

export function deserializeCaseFromParams(params) {
  const storyId = params.story && CASE_DEFINITIONS[params.story] ? params.story : 'icu';
  const overrides = { params: {} };
  if (params.cseed && Number.isFinite(Number(params.cseed))) {
    overrides.params.seed = Math.max(8100, Math.min(8299, Math.floor(Number(params.cseed))));
  }
  if (params.crule && ['pointwise', 'simultaneous', 'direct'].includes(params.crule)) {
    overrides.params.activeRule = params.crule;
  }

  let st = createCaseState(storyId, overrides);
  const def = CASE_DEFINITIONS[storyId];
  const targetStage = params.cstage || 'decision';
  const targetBranch = params.cbranch || null;

  if (targetStage === 'decision' || !targetBranch) {
    return st;
  }

  const matchingChoice =
    def.choices.find((c) => c.id === params.cchoice) ||
    def.choices.find((c) => (targetBranch === 'right' ? c.isCorrect : !c.isCorrect));

  if (!matchingChoice) return st;
  st = chooseCaseDecision(st, matchingChoice.id);

  if (st.branch === 'right') {
    if (targetStage === 'valid_summary') {
      st = advanceCase(st);
    }
    return st;
  }

  // Advance deterministically along the wrong-branch state machine up to targetStage
  const targetIdx = WRONG_BRANCH_STAGES.indexOf(targetStage);
  if (targetIdx <= 1) return st;

  const validRemedy =
    def.wrongPath.remedies.find((r) => r.id === params.crem && r.accepted) ||
    def.wrongPath.remedies.find((r) => r.accepted);

  let guardCounter = 0;
  while (guardCounter < 24) {
    guardCounter += 1;
    if (st.stage === targetStage) {
      if (targetStage === 'trace_back') {
        const wantTb = Math.max(
          0,
          Math.min(def.wrongPath.tracebackNodes.length - 1, Number(params.ctb) || 0)
        );
        while (st.tracebackIndex < wantTb) {
          st = advanceCase(st);
        }
      }
      if (targetStage === 'correct_input' && params.crem) {
        st = selectCaseRemedy(st, params.crem);
      }
      break;
    }
    if (st.stage === 'correct_input') {
      if (!validRemedy) break;
      st = selectCaseRemedy(st, validRemedy.id);
    }
    const next = advanceCase(st);
    if (next === st) break;
    st = next;
  }

  return st;
}
