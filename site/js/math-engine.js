/**
 * Verified Mathematical, Statistical, and Corpus-Sensitivity Engine for AVA Explorer.
 * Pure ES module (zero DOM dependencies) shared between browser tools, Web Workers, and Node TDD tests.
 */

/**
 * Two-sided 95% Wilson score interval matching AVA-v10 (z = 1.96).
 * @param {number} k Numerator count
 * @param {number} n Denominator count
 * @param {number} [z=1.96] Normal quantile
 * @returns {{ k: number, n: number, estimate: number, low: number, high: number } | null}
 */
export function wilson95(k, n, z = 1.96) {
  if (!Number.isFinite(n) || n <= 0) return null;
  const kk = Math.max(0, Math.min(n, Number(k) || 0));
  const p = kk / n;
  const z2 = z * z;
  const denom = 1 + z2 / n;
  const center = (p + z2 / (2 * n)) / denom;
  const half = (z / denom) * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n));
  return {
    k: kk,
    n,
    estimate: p,
    low: kk === 0 ? 0 : Math.max(0, center - half),
    high: kk === n ? 1 : Math.min(1, center + half),
  };
}

/**
 * Conservative action-support lower bound L_x(B) via Hoeffding + union bound (AVA-v10 sec/method.tex).
 */
export function supportLowerBound({
  k,
  n_x,
  m = 4,
  delta = 0.05,
  epsilon = 0.10,
  hasHistoryBridge = true,
  independentPatients = true,
}) {
  const nx = Math.max(0, Math.floor(Number(n_x) || 0));
  const kk = Math.max(0, Math.min(nx, Math.floor(Number(k) || 0)));
  const mm = Math.max(1, Math.floor(Number(m) || 1));
  const dd = Math.min(0.9999, Math.max(1e-9, Number(delta) || 0.05));
  const eps = Math.max(0, Math.min(1, Number(epsilon) ?? 0.10));

  if (!independentPatients) {
    return {
      validInput: false,
      reason: 'Repeated visits from the same patient violate independent Bernoulli sampling; count independent patients only.',
      pHat: nx > 0 ? kk / nx : 0,
      radius: null,
      lowerBound: 0,
      stratumPass: false,
      eligibleForHistory: false,
      disposition: 'abstain',
    };
  }

  if (nx === 0) {
    return {
      validInput: true,
      pHat: 0,
      radius: Infinity,
      lowerBound: 0,
      epsilon: eps,
      stratumPass: false,
      hasHistoryBridge: Boolean(hasHistoryBridge),
      eligibleForHistory: false,
      disposition: 'abstain',
      reason: 'Empty stratum (n_x = 0) yields L_x(B) = 0; query must abstain.',
    };
  }

  const pHat = kk / nx;
  const radius = Math.sqrt(Math.log(mm / dd) / (2 * nx));
  const lowerBound = Math.max(0, pHat - radius);
  const stratumPass = lowerBound >= eps;
  const eligibleForHistory = stratumPass && Boolean(hasHistoryBridge);

  let reason = 'Stratum lower bound and history bridge satisfied; action regime enters eligible set.';
  if (!stratumPass) {
    reason = `Conservative lower bound L_x(B) = ${lowerBound.toFixed(3)} is below threshold epsilon = ${eps.toFixed(3)}.`;
  } else if (!hasHistoryBridge) {
    reason = 'L_x(B) passes at stratum level, but no constant-probability or history-specific bridge connects stratum x to individual history H_t.';
  }

  return {
    validInput: true,
    pHat,
    radius,
    lowerBound,
    epsilon: eps,
    stratumPass,
    hasHistoryBridge: Boolean(hasHistoryBridge),
    eligibleForHistory,
    disposition: eligibleForHistory ? 'eligible' : 'abstain',
    reason,
  };
}

/**
 * Confounding-by-indication vs. sequential g-computation calculator (AVA-v10 Listing 1 & Proposition 1).
 * Enforces strict non-scoring of untestable causal identification assumptions (eq:typing, phi_5).
 */
export function confoundingCalculator({
  pHigh = 0.5,
  treatHigh = 0.8,
  treatLow = 0.2,
  mortTreatHigh = 0.30,
  mortTreatLow = 0.05,
  mortUntreatHigh = 0.40,
  mortUntreatLow = 0.08,
  consistencyHolds = true,
  exchangeabilityHolds = false,
  positivityHolds = true,
} = {}) {
  const clamp01 = (v, fb) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : fb;
  };
  const ph = clamp01(pHigh, 0.5);
  const pl = 1 - ph;
  const th = clamp01(treatHigh, 0.8);
  const tl = clamp01(treatLow, 0.2);
  const mth = clamp01(mortTreatHigh, 0.30);
  const mtl = clamp01(mortTreatLow, 0.05);
  const muh = clamp01(mortUntreatHigh, 0.40);
  const mul = clamp01(mortUntreatLow, 0.08);

  const pTreated = ph * th + pl * tl;
  const pUntreated = ph * (1 - th) + pl * (1 - tl);

  const observedTreated = pTreated > 0 ? (ph * th * mth + pl * tl * mtl) / pTreated : null;
  const observedUntreated = pUntreated > 0 ? (ph * (1 - th) * muh + pl * (1 - tl) * mul) / pUntreated : null;
  const observedContrast =
    observedTreated !== null && observedUntreated !== null ? observedTreated - observedUntreated : null;

  const adjustedTreated = ph * mth + pl * mtl;
  const adjustedUntreated = ph * muh + pl * mul;
  const adjustedEffect = adjustedTreated - adjustedUntreated;

  const signReversed =
    observedContrast !== null &&
    Math.abs(observedContrast) > 1e-9 &&
    Math.abs(adjustedEffect) > 1e-9 &&
    Math.sign(observedContrast) !== Math.sign(adjustedEffect);

  // Untestable causal assumptions are strictly boolean/logical gates, NEVER converted into a numerical score.
  const posCheck = Boolean(positivityHolds) && th > 0 && th < 1 && tl > 0 && tl < 1;
  const idCertificate = Boolean(consistencyHolds) && Boolean(exchangeabilityHolds) && posCheck;

  return {
    observedTreated,
    observedUntreated,
    observedContrast,
    adjustedTreated,
    adjustedUntreated,
    adjustedEffect,
    signReversed,
    assumptions: {
      consistency: Boolean(consistencyHolds),
      sequentialExchangeability: Boolean(exchangeabilityHolds),
      positivity: posCheck,
    },
    idCertificate,
    permittedLabel: idCertificate ? 'effect' : 'association_or_abstain',
    epistemicWarning:
      'Sequential exchangeability (no unmeasured common causes) cannot be verified or scored from observational fit alone.',
  };
}

/**
 * Proposition 2 Lipschitz rollout error bound curve (eq:horizon).
 */
export function rolloutLipschitzCurve({
  e0 = 0.0,
  eps = 0.02,
  lambda = 1.1,
  maxH = 20,
  tolerance = 0.25,
} = {}) {
  const H = Math.max(1, Math.min(80, Math.floor(Number(maxH) || 20)));
  const initE = Math.max(0, Number(e0) || 0);
  const stepEps = Math.max(0, Number(eps) || 0);
  const lam = Math.max(0, Number(lambda) || 1);
  const tol = Math.max(1e-6, Number(tolerance) || 0.25);

  const points = [];
  let certifiedHorizon = 0;
  for (let h = 0; h <= H; h += 1) {
    let bound = initE * Math.pow(lam, h);
    for (let j = 0; j < h; j += 1) {
      bound += stepEps * Math.pow(lam, h - 1 - j);
    }
    const withinTolerance = bound <= tol;
    if (h >= 1 && withinTolerance) {
      certifiedHorizon = h;
    }
    points.push({ h, bound, withinTolerance });
  }

  return {
    e0: initE,
    eps: stepEps,
    lambda: lam,
    tolerance: tol,
    certifiedHorizon,
    points,
    caveat:
      'Proposition 2 requires uniform Lipschitz and one-step bounds over reachable states; empirical sample maxima do not establish these hypotheses.',
  };
}

/**
 * Computes all three stopping-horizon rules on an n x H held-out calibration error matrix:
 * 1) Pointwise empirical h* (eq:hstar)
 * 2) Simultaneous linear-scale conformal envelope h_c (simultaneous_horizon)
 * 3) Direct first-exceedance conformal horizon T_(k) - 1 (MathComparison follow-up)
 */
export function conformalHorizonsFromErrors(calMatrix, { tolerance = 0.25, alpha = 0.10 } = {}) {
  const n = Array.isArray(calMatrix) ? calMatrix.length : 0;
  const H = n > 0 && Array.isArray(calMatrix[0]) ? calMatrix[0].length : 0;
  if (n === 0 || H === 0) {
    return {
      n: 0,
      H: 0,
      pointwise: { steps: 0, stepQuantiles: [] },
      simultaneous: { steps: 0, rank: 0, quantileQ: Infinity },
      direct: { steps: 0, orderIndexK: 0, marginalBound: null, followUp: true },
    };
  }

  const tol = Number(tolerance) || 0.25;
  const a = Math.min(0.99, Math.max(0.001, Number(alpha) || 0.10));

  // 1. Pointwise empirical (1 - alpha) quantile per step (matching NumPy linear quantile / empirical 90th pct)
  const stepQuantiles = [];
  let hPointwise = 0;
  let prefixOk = true;
  for (let h = 0; h < H; h += 1) {
    const col = calMatrix.map((row) => row[h]).sort((x, y) => x - y);
    const pos = (n - 1) * (1 - a);
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    const q = lo === hi ? col[lo] : col[lo] + (pos - lo) * (col[hi] - col[lo]);
    stepQuantiles.push(q);
    if (prefixOk && q <= tol) {
      hPointwise = h + 1;
    } else {
      prefixOk = false;
    }
  }

  // 2. Simultaneous conformal horizon with linear scale s_h = h + 1
  const scoresR = calMatrix
    .map((row) => {
      let maxRatio = 0;
      for (let h = 0; h < H; h += 1) {
        const ratio = row[h] / (h + 1);
        if (ratio > maxRatio) maxRatio = ratio;
      }
      return maxRatio;
    })
    .sort((x, y) => x - y);

  const rankR = Math.ceil((n + 1) * (1 - a));
  const quantileQ = rankR <= n ? scoresR[rankR - 1] : Infinity;
  let hSimultaneous = 0;
  for (let h = 1; h <= H; h += 1) {
    if (quantileQ * h <= tol) {
      hSimultaneous = h;
    } else {
      break;
    }
  }

  // 3. Direct first-exceedance conformal horizon (follow-up pending manuscript integration)
  const firstExceedTimes = calMatrix
    .map((row) => {
      for (let h = 0; h < H; h += 1) {
        if (row[h] > tol) return h + 1;
      }
      return H + 1;
    })
    .sort((x, y) => x - y);

  const kDirect = Math.floor((n + 1) * a);
  const hDirect = kDirect >= 1 ? Math.max(0, firstExceedTimes[kDirect - 1] - 1) : 0;

  return {
    n,
    H,
    tolerance: tol,
    alpha: a,
    pointwise: {
      steps: hPointwise,
      stepQuantiles,
    },
    simultaneous: {
      steps: hSimultaneous,
      rank: rankR,
      quantileQ,
    },
    direct: {
      steps: hDirect,
      orderIndexK: kDirect,
      marginalBound: kDirect / (n + 1),
      followUp: true,
    },
  };
}

/**
 * Evaluates penalized planning J(g; b_t) (eq:planning) and Guard(g_tilde) (eq:guard).
 * Enforces that no penalty weight betaEp can waive a failed hard constraint or eligibility gate.
 */
export function evaluatePlannerAndGuard(
  candidates,
  {
    proposedId = null,
    betaEp = 2.0,
    uMax = 0.35,
    minSupport = 0.10,
    maxHorizon = 10,
    requireCausalId = true,
  } = {}
) {
  const beta = Math.max(0, Number(betaEp) ?? 2.0);
  const capU = Math.max(0, Number(uMax) ?? 0.35);
  const epsSupp = Math.max(0, Number(minSupport) ?? 0.10);
  const hCap = Math.max(0, Number(maxHorizon) ?? 10);

  const evaluated = (candidates || []).map((c) => {
    const scoreJ = Number(c.expectedCost) + beta * Number(c.uEp);
    const reasons = [];
    if (requireCausalId && !c.identified) reasons.push('Id(q) = 0 (unidentified effect)');
    if (Number(c.supportLB) < epsSupp) reasons.push(`L_x(B) = ${Number(c.supportLB).toFixed(2)} < ${epsSupp.toFixed(2)}`);
    if (Number(c.horizon) > hCap) reasons.push(`h = ${c.horizon} > h_use = ${hCap}`);
    if (Number(c.guardMaxG) > 0) reasons.push(`Guardrail G_j = ${Number(c.guardMaxG).toFixed(2)} > 0`);
    if (Number(c.uEp) > capU) reasons.push(`U^ep = ${Number(c.uEp).toFixed(2)} > u_max = ${capU.toFixed(2)}`);
    return {
      ...c,
      scoreJ,
      inFeasibleSetF: reasons.length === 0,
      blockReasons: reasons,
    };
  });

  const feasible = evaluated
    .filter((c) => c.inFeasibleSetF)
    .sort((a, b) => a.scoreJ - b.scoreJ || String(a.id).localeCompare(String(b.id)));

  const unguardedBest = [...evaluated].sort((a, b) => a.scoreJ - b.scoreJ)[0] || null;
  const proposed = evaluated.find((c) => c.id === proposedId) || unguardedBest;

  let guardOutcome = 'abstain';
  let selected = null;
  if (proposed && proposed.inFeasibleSetF) {
    guardOutcome = 'present';
    selected = proposed;
  } else if (feasible.length > 0) {
    guardOutcome = 'revise';
    selected = feasible[0];
  }

  return {
    betaEp: beta,
    uMax: capU,
    evaluated,
    feasibleIds: feasible.map((f) => f.id),
    unguardedChoice: unguardedBest,
    proposedChoice: proposed,
    guardOutcome,
    selectedChoice: selected,
  };
}

/**
 * Post-release miscoverage drift monitor (eq:drift & drift_trigger, phi_10).
 */
export function evaluateDriftMonitor({
  windowSize = 40,
  minMaturedWindow = 25,
  miscoveredCount = 6,
  cNom = 0.90,
  delta = 0.05,
  numLooks = 5,
} = {}) {
  const W = Math.max(0, Math.floor(Number(windowSize) || 0));
  const minW = Math.max(1, Math.floor(Number(minMaturedWindow) || 25));
  const miscov = Math.max(0, Math.min(W, Math.floor(Number(miscoveredCount) || 0)));
  const nom = Math.min(0.999, Math.max(0.5, Number(cNom) || 0.90));
  const d = Math.min(0.5, Math.max(1e-6, Number(delta) || 0.05));
  const looks = Math.max(1, Math.floor(Number(numLooks) || 1));

  if (W < minW) {
    return {
      status: 'insufficient_evidence',
      windowSize: W,
      minMaturedWindow: minW,
      observedMiscoverage: W > 0 ? miscov / W : null,
      nominalMiscoverage: 1 - nom,
      driftStatistic: null,
      triggerThreshold: null,
      alarm: false,
      dispatchInhibited: false,
      explanation: `Only ${W} matured outcomes available (minimum prespecified window is ${minW}). Monitor reports insufficient evidence, never zero drift.`,
    };
  }

  const obsRate = miscov / W;
  const nomMiscov = 1 - nom;
  const driftStatistic = obsRate - nomMiscov;
  const deltaLook = d / looks;
  const triggerThreshold = Math.sqrt(Math.log(1 / deltaLook) / (2 * W));
  const alarm = driftStatistic > triggerThreshold;

  return {
    status: alarm ? 'alarm_inhibit_dispatch' : 'within_nominal_envelope',
    windowSize: W,
    minMaturedWindow: minW,
    observedMiscoverage: obsRate,
    nominalMiscoverage: nomMiscov,
    driftStatistic,
    triggerThreshold,
    deltaLook,
    alarm,
    dispatchInhibited: alarm,
    explanation: alarm
      ? `D_t = ${driftStatistic.toFixed(3)} exceeds one-sided look threshold ${triggerThreshold.toFixed(3)}: phi_10 inhibits automated dispatch and starts bounded-time fallback.`
      : `D_t = ${driftStatistic.toFixed(3)} is at or below look threshold ${triggerThreshold.toFixed(3)} under independent Bernoulli look assumptions.`,
  };
}

/**
 * Exact two-sided McNemar p-value (binomial tail on discordant pairs b, c) + Holm step-down adjustment.
 */
export function mcnemarExactTwoSided(b, c) {
  const n = b + c;
  if (n === 0) return 1.0;
  const k = Math.min(b, c);
  // Sum_{i=0..k} C(n, i) / 2^n * 2
  let log2n = n * Math.LN2;
  let tail = 0;
  let logComb = 0;
  for (let i = 0; i <= k; i += 1) {
    if (i > 0) {
      logComb += Math.log(n - i + 1) - Math.log(i);
    }
    tail += Math.exp(logComb - log2n);
  }
  return Math.min(1.0, 2.0 * tail);
}

/**
 * Record-level dynamic sensitivity analysis engine (Tool 10).
 * Recomputes claims, feature counts, module counts, equation groups, and deltas vs. baseline 95-record main rule.
 */
export function recalculateCorpusSensitivity(
  catalogDoc,
  {
    yearFilter = 'all', // 'all' | '2026' | '2025_or_earlier'
    collections = ['numbered', 'A_series', 'B_series'],
    minReadiness = 0,
    capabilityLevels = ['L0', 'L1', 'L2', 'L3', 'L4'],
    worldTypes = null, // null = all
    codingRule = 'main', // 'strict' | 'main' | 'lenient'
    hypotheticalFulltextCausal = false,
  } = {}
) {
  const allRecords = catalogDoc?.records || [];
  const analyzedBaseline = allRecords.filter((r) => r.in_analyzed_95);
  const colSet = new Set(collections);
  const capSet = new Set(capabilityLevels);
  const wtSet = Array.isArray(worldTypes) && worldTypes.length > 0 ? new Set(worldTypes) : null;

  const eligible = analyzedBaseline.filter((r) => {
    if (yearFilter === '2026' && r.year_int !== 2026) return false;
    if (yearFilter === '2025_or_earlier' && (r.year_int === null || r.year_int > 2025)) return false;
    if (!colSet.has(r.collection)) return false;
    if (!capSet.has(r.capability_level)) return false;
    const rungNum = r.readiness_rung ? Number(r.readiness_rung.slice(1)) : -1;
    if (minReadiness > 0 && rungNum < minReadiness) return false;
    if (wtSet) {
      const rWts = r.world_types || [];
      if (!rWts.some((w) => wtSet.has(w))) return false;
    }
    return true;
  });

  const n = eligible.length;
  const nBase = analyzedBaseline.length;

  const getFeatureVal = (rec, rule, feat, hypCausal) => {
    const baseVal = Boolean(rec.audit?.[rule]?.[feat]);
    if (hypCausal && feat === 'causal.assumptions' && rec.fulltext_causal_assumption) {
      return true;
    }
    return baseVal;
  };

  const allFeatures = [
    ...(catalogDoc.audit_features?.context || []),
    ...(catalogDoc.audit_features?.checks || []),
  ];

  const features = allFeatures.map((feat) => {
    const baseK = analyzedBaseline.filter((r) => getFeatureVal(r, 'main', feat, false)).length;
    const baseCI = wilson95(baseK, nBase);
    const curK = eligible.filter((r) => getFeatureVal(r, codingRule, feat, hypotheticalFulltextCausal)).length;
    const curCI = wilson95(curK, n);
    return {
      feature: feat,
      baseline: baseCI,
      current: curCI,
      deltaPctPoints: curCI && baseCI ? (curCI.estimate - baseCI.estimate) * 100 : null,
      qualifyingIds: eligible
        .filter((r) => getFeatureVal(r, codingRule, feat, hypotheticalFulltextCausal))
        .map((r) => r.paper_record_id),
    };
  });

  const modules = Object.keys(catalogDoc.modules || {}).map((modId) => {
    const baseK = analyzedBaseline.filter((r) => Boolean(r.modules?.[modId])).length;
    const baseCI = wilson95(baseK, nBase);
    const curK = eligible.filter((r) => {
      const byRule = r.modules_by_rule?.[codingRule];
      return byRule ? Boolean(byRule[modId]) : Boolean(r.modules?.[modId]);
    }).length;
    const curCI = wilson95(curK, n);
    return {
      module: modId,
      label: catalogDoc.modules[modId],
      baseline: baseCI,
      current: curCI,
      deltaPctPoints: curCI && baseCI ? (curCI.estimate - baseCI.estimate) * 100 : null,
    };
  });

  const equationGroups = (catalogDoc.equation_groups || []).map((grp) => {
    const baseK = analyzedBaseline.filter((r) =>
      grp.check_features.some((f) => getFeatureVal(r, 'main', f, false))
    ).length;
    const curK = eligible.filter((r) =>
      grp.check_features.some((f) => getFeatureVal(r, codingRule, f, hypotheticalFulltextCausal))
    ).length;
    const baseCI = wilson95(baseK, nBase);
    const curCI = wilson95(curK, n);
    return {
      equation: grp.equation,
      module: grp.module,
      baseline: baseCI,
      current: curCI,
      deltaPctPoints: curCI && baseCI ? (curCI.estimate - baseCI.estimate) * 100 : null,
    };
  });

  return {
    denominator: n,
    baselineDenominator: nBase,
    nonAnalyzedExcluded: allRecords.length - analyzedBaseline.length,
    filteredOutFromAnalyzed: nBase - n,
    eligibleIds: eligible.map((r) => r.paper_record_id),
    emptySelectionReason:
      n === 0
        ? 'No qualifying records in the 95-record analyzed corpus match this filter combination. Proportions and Wilson intervals are undefined at n = 0.'
        : null,
    hypotheticalBanner: hypotheticalFulltextCausal
      ? 'Hypothetical Sensitivity Active: Credits A12, A13, B075, and B080 on causal.assumptions from full-text screening (4/95). Does NOT credit causal.identification (still 0/95) because stating assumptions without a scope-matched identification argument does not establish Id(q) = 1.'
      : null,
    codingRule,
    features,
    modules,
    equationGroups,
  };
}
