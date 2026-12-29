/**
 * Genuine Browser-Side Reproducibility Web Worker (`Tool 8: Reproducibility Lab`).
 *
 * Implements the forced-pendulum nonlinear dynamical system, Random Fourier Feature (RFF)
 * ridge-regression 1-step transition learner, multi-step open-loop trajectory rollouts,
 * and all three stopping-horizon calibration rules:
 *   1) Pointwise empirical 90th-percentile comparator h* (`eq:hstar`)
 *   2) Simultaneous linear-scale conformal envelope h_c (`simultaneous_horizon`)
 *   3) Direct first-exceedance conformal order statistic T_(k) - 1 (`MathComparison` follow-up)
 *
 * Scientific honesty & provenance disclosure:
 * - Browser reruns execute genuine numerical ODE integration, linear algebra (Cholesky/Gaussian solve),
 *   and split conformal calibration inside this Web Worker.
 * - Uses deterministic Mulberry32 + Box-Muller PRNG in JavaScript, which produces statistically
 *   matching distributions to—but distinct bit-streams from—Python NumPy's PCG64 reference runs
 *   in `trajectory_200.csv`. Results are explicitly tagged `visitor_browser_worker_experiment`.
 */

import { conformalHorizonsFromErrors } from './math-engine.js';

/** Deterministic 32-bit Mulberry32 PRNG */
function createRng(seed) {
  let a = (Number(seed) >>> 0) || 8100;
  const uniform = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  let spare = null;
  const normal = () => {
    if (spare !== null) {
      const v = spare;
      spare = null;
      return v;
    }
    let u = 0;
    let v = 0;
    while (u === 0) u = uniform();
    while (v === 0) v = uniform();
    const mag = Math.sqrt(-2.0 * Math.log(u));
    spare = mag * Math.sin(2.0 * Math.PI * v);
    return mag * Math.cos(2.0 * Math.PI * v);
  };
  return { uniform, normal };
}

/** True forced-pendulum step (RK2 midpoint integration matching synthetic benchmark structure) */
function pendulumStep(theta, omega, action, dt = 0.12, damping = 0.18, gravity = 4.2) {
  const accel = (th, om, u) => -gravity * Math.sin(th) - damping * om + 0.85 * u;
  const a1 = accel(theta, omega, action);
  const midTheta = theta + 0.5 * dt * omega;
  const midOmega = omega + 0.5 * dt * a1;
  const a2 = accel(midTheta, midOmega, action);
  return [theta + dt * midOmega, omega + dt * a2];
}

/** Solve symmetric positive-definite linear system (A + lambda I) X = B via Gaussian elimination with partial pivoting */
function solveLinearSystem(A, B) {
  const d = A.length;
  const cols = B[0].length;
  const M = Array.from({ length: d }, (_, i) => {
    const row = new Float64Array(d + cols);
    for (let j = 0; j < d; j += 1) row[j] = A[i][j];
    for (let c = 0; c < cols; c += 1) row[d + c] = B[i][c];
    return row;
  });

  for (let k = 0; k < d; k += 1) {
    let maxRow = k;
    let maxVal = Math.abs(M[k][k]);
    for (let i = k + 1; i < d; i += 1) {
      const v = Math.abs(M[i][k]);
      if (v > maxVal) {
        maxVal = v;
        maxRow = i;
      }
    }
    if (maxRow !== k) {
      const tmp = M[k];
      M[k] = M[maxRow];
      M[maxRow] = tmp;
    }
    const piv = M[k][k] || 1e-12;
    for (let i = k + 1; i < d; i += 1) {
      const factor = M[i][k] / piv;
      if (factor === 0) continue;
      for (let j = k; j < d + cols; j += 1) {
        M[i][j] -= factor * M[k][j];
      }
    }
  }

  const X = Array.from({ length: d }, () => new Float64Array(cols));
  for (let i = d - 1; i >= 0; i -= 1) {
    const piv = M[i][i] || 1e-12;
    for (let c = 0; c < cols; c += 1) {
      let sum = M[i][d + c];
      for (let j = i + 1; j < d; j += 1) {
        sum -= M[i][j] * X[j][c];
      }
      X[i][c] = sum / piv;
    }
  }
  return X;
}

/** Validate conformal math engine against deterministic calibration fixture before running experiments */
function runSelfTestFixture() {
  const n = 300;
  const H = 40;
  // Build deterministic fixture where 275 of 300 paths stay <= 0.25 through step 10, 25 exceed at step 5
  const fixture = Array.from({ length: n }, (_, i) =>
    Array.from({ length: H }, (__, h) => {
      if (i < 25) return h + 1 >= 5 ? 0.31 : 0.04 * (h + 1);
      return h + 1 <= 10 ? 0.022 * (h + 1) : 0.34;
    })
  );
  const res = conformalHorizonsFromErrors(fixture, { tolerance: 0.25, alpha: 0.10 });
  const ok =
    res.simultaneous.rank === 271 &&
    res.direct.orderIndexK === 30 &&
    res.direct.steps === 10 &&
    res.pointwise.steps === 10 &&
    res.direct.steps >= res.simultaneous.steps;
  return {
    passed: ok,
    simultaneousRank: res.simultaneous.rank,
    directOrderIndexK: res.direct.orderIndexK,
    fixtureHorizons: {
      pointwise: res.pointwise.steps,
      simultaneous: res.simultaneous.steps,
      direct: res.direct.steps,
    },
  };
}

function runPendulumExperiment(params, postProgress) {
  const t0 = performance.now();
  const seed = Math.floor(Number(params.seed) || 8104);
  const nTrain = Math.max(80, Math.min(1200, Math.floor(Number(params.nTrain) || 400)));
  const nCal = Math.max(40, Math.min(800, Math.floor(Number(params.nCal) || 300)));
  const nTest = Math.max(60, Math.min(1200, Math.floor(Number(params.nTest) || 600)));
  const H = Math.max(8, Math.min(40, Math.floor(Number(params.horizonMax) || 40)));
  const tolerance = Math.max(0.05, Math.min(1.0, Number(params.tolerance) || 0.25));
  const alpha = Math.max(0.02, Math.min(0.30, Number(params.alpha) || 0.10));
  const noiseSd = Math.max(0.0, Math.min(0.15, Number(params.noiseSd) ?? 0.018));
  const nFeatures = Math.max(24, Math.min(96, Math.floor(Number(params.nFeatures) || 56)));
  const ridgeLambda = Math.max(1e-6, Math.min(1.0, Number(params.ridgeLambda) || 2e-3));

  const rng = createRng(seed);
  const fixtureCheck = runSelfTestFixture();

  postProgress(12, 'Sampling Random Fourier Feature basis and training transitions…');

  // RFF weights W (nFeatures x 4) for [sin(theta), cos(theta), omega, action] + bias
  const W = Array.from({ length: nFeatures }, () => [
    rng.normal() * 1.15,
    rng.normal() * 1.15,
    rng.normal() * 0.75,
    rng.normal() * 0.85,
  ]);
  const Bphase = Array.from({ length: nFeatures }, () => rng.uniform() * 2 * Math.PI);
  const scale = Math.sqrt(2.0 / nFeatures);

  const featurize = (th, om, act, outVec) => {
    const sTh = Math.sin(th);
    const cTh = Math.cos(th);
    for (let m = 0; m < nFeatures; m += 1) {
      const w = W[m];
      const z = w[0] * sTh + w[1] * cTh + w[2] * om + w[3] * act + Bphase[m];
      outVec[m] = scale * Math.cos(z);
    }
    outVec[nFeatures] = sTh;
    outVec[nFeatures + 1] = cTh;
    outVec[nFeatures + 2] = om;
    outVec[nFeatures + 3] = act;
    outVec[nFeatures + 4] = 1.0;
  };

  const dim = nFeatures + 5;
  const XtX = Array.from({ length: dim }, (_, i) => {
    const r = new Float64Array(dim);
    r[i] = ridgeLambda;
    return r;
  });
  const XtY = Array.from({ length: dim }, () => new Float64Array(2));
  const phi = new Float64Array(dim);

  // 1. Fit 1-step residual transition model on nTrain transitions
  for (let n = 0; n < nTrain; n += 1) {
    const th = (rng.uniform() * 2 - 1) * 1.35;
    const om = (rng.uniform() * 2 - 1) * 1.25;
    const act = (rng.uniform() * 2 - 1) * 1.0;
    const [nextTh, nextOm] = pendulumStep(th, om, act);
    const y0 = (nextTh - th) + rng.normal() * noiseSd;
    const y1 = (nextOm - om) + rng.normal() * noiseSd;

    featurize(th, om, act, phi);
    for (let i = 0; i < dim; i += 1) {
      const pi = phi[i];
      XtY[i][0] += pi * y0;
      XtY[i][1] += pi * y1;
      const row = XtX[i];
      for (let j = i; j < dim; j += 1) {
        row[j] += pi * phi[j];
      }
    }
  }
  for (let i = 0; i < dim; i += 1) {
    for (let j = 0; j < i; j += 1) {
      XtX[i][j] = XtX[j][i];
    }
  }

  postProgress(38, 'Solving ridge regression transition weights…');
  const weights = solveLinearSystem(XtX, XtY);

  const predictStep = (th, om, act) => {
    featurize(th, om, act, phi);
    let dTh = 0;
    let dOm = 0;
    for (let i = 0; i < dim; i += 1) {
      const p = phi[i];
      dTh += p * weights[i][0];
      dOm += p * weights[i][1];
    }
    return [th + dTh, om + dOm];
  };

  const simulateTrajectoryErrors = (count) => {
    const errMatrix = new Array(count);
    for (let p = 0; p < count; p += 1) {
      let trueTh = (rng.uniform() * 2 - 1) * 1.05;
      let trueOm = (rng.uniform() * 2 - 1) * 0.85;
      let predTh = trueTh;
      let predOm = trueOm;
      const phaseShift = rng.uniform() * Math.PI * 2;
      const row = new Float64Array(H);
      for (let h = 0; h < H; h += 1) {
        const act = 0.75 * Math.sin(0.32 * (h + 1) + phaseShift);
        [trueTh, trueOm] = pendulumStep(trueTh, trueOm, act);
        trueTh += rng.normal() * (noiseSd * 0.35);
        trueOm += rng.normal() * (noiseSd * 0.35);
        [predTh, predOm] = predictStep(predTh, predOm, act);
        const e = Math.hypot(predTh - trueTh, 0.55 * (predOm - trueOm));
        row[h] = e;
      }
      errMatrix[p] = Array.from(row);
    }
    return errMatrix;
  };

  postProgress(62, `Rolling out ${nCal} held-out calibration trajectories…`);
  const calErrors = simulateTrajectoryErrors(nCal);
  const calResult = conformalHorizonsFromErrors(calErrors, { tolerance, alpha });

  postProgress(84, `Evaluating ${nTest} independent test trajectories across all 3 rules…`);
  const testErrors = simulateTrajectoryErrors(nTest);

  const evaluateRuleOnTest = (hAccepted) => {
    const h = Math.max(0, Math.min(H, hAccepted));
    if (h === 0) {
      return {
        steps: 0,
        pathsWithViolation: 0,
        pathViolationRate: 0,
        stepViolations: 0,
        answeredSteps: 0,
        stepViolationRate: null,
      };
    }
    let pathsViol = 0;
    let stepViol = 0;
    for (let i = 0; i < nTest; i += 1) {
      let anyViol = false;
      const row = testErrors[i];
      for (let s = 0; s < h; s += 1) {
        if (row[s] > tolerance) {
          anyViol = true;
          stepViol += 1;
        }
      }
      if (anyViol) pathsViol += 1;
    }
    const answered = nTest * h;
    return {
      steps: h,
      pathsWithViolation: pathsViol,
      pathViolationRate: pathsViol / nTest,
      stepViolations: stepViol,
      answeredSteps: answered,
      stepViolationRate: stepViol / answered,
    };
  };

  // Compute median & 90th percentile error curve on test set for plotting
  const testErrorCurve = [];
  for (let h = 0; h < H; h += 1) {
    const col = testErrors.map((r) => r[h]).sort((a, b) => a - b);
    const med = col[Math.floor(col.length * 0.5)];
    const q90 = col[Math.min(col.length - 1, Math.floor((col.length - 1) * (1 - alpha)))];
    testErrorCurve.push({
      step: h + 1,
      medianError: Number(med.toFixed(4)),
      quantile1MinusAlpha: Number(q90.toFixed(4)),
      calQuantile: Number(calResult.pointwise.stepQuantiles[h].toFixed(4)),
      simEnvelope:
        Number.isFinite(calResult.simultaneous.quantileQ)
          ? Number((calResult.simultaneous.quantileQ * (h + 1)).toFixed(4))
          : null,
    });
  }

  const elapsedMs = Math.round(performance.now() - t0);

  return {
    origin: 'visitor_browser_worker_experiment',
    prngDisclosure:
      'Executed live in your browser Web Worker using Mulberry32 + Box-Muller JS PRNG. Statistical behavior matches the manuscript design, while exact per-seed integers differ from the Python NumPy PCG64 reference table (trajectory_200.csv).',
    methodVersion: 'ava-repro-worker-v2.0.0',
    fixtureValidation: fixtureCheck,
    elapsedMs,
    parameters: {
      seed,
      nTrain,
      nCal,
      nTest,
      horizonMax: H,
      tolerance,
      alpha,
      noiseSd,
      nFeatures,
      ridgeLambda,
    },
    calibration: {
      simultaneousRankR: calResult.simultaneous.rank,
      simultaneousQ: Number.isFinite(calResult.simultaneous.quantileQ)
        ? Number(calResult.simultaneous.quantileQ.toFixed(5))
        : null,
      directOrderIndexK: calResult.direct.orderIndexK,
      directMarginalBound: Number(calResult.direct.marginalBound.toFixed(5)),
    },
    results: {
      pointwise: evaluateRuleOnTest(calResult.pointwise.steps),
      simultaneous: evaluateRuleOnTest(calResult.simultaneous.steps),
      direct: {
        ...evaluateRuleOnTest(calResult.direct.steps),
        followUpPendingIntegration: true,
      },
    },
    testErrorCurve,
  };
}

self.onmessage = (ev) => {
  const msg = ev.data || {};
  if (msg.type === 'ping') {
    self.postMessage({ type: 'fixtureResult', fixture: runSelfTestFixture() });
    return;
  }
  if (msg.type === 'runExperiment') {
    try {
      const output = runPendulumExperiment(msg.params || {}, (pct, status) => {
        self.postMessage({ type: 'progress', runId: msg.runId, pct, status });
      });
      self.postMessage({ type: 'complete', runId: msg.runId, output });
    } catch (err) {
      self.postMessage({
        type: 'error',
        runId: msg.runId,
        message: err?.message || 'Web Worker simulation failed.',
      });
    }
  }
};
