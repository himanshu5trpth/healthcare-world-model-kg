/**
 * Node TDD Suite for Frontend Pure-Logic Engines:
 * - site/js/math-engine.js
 * - site/js/cases-engine.js
 * - site/js/data-store.js
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  wilson95,
  supportLowerBound,
  confoundingCalculator,
  rolloutLipschitzCurve,
  conformalHorizonsFromErrors,
  evaluatePlannerAndGuard,
  evaluateDriftMonitor,
  recalculateCorpusSensitivity,
} from '../site/js/math-engine.js';

import {
  CASE_ORDER,
  CASE_DEFINITIONS,
  WRONG_BRANCH_STAGES,
  createCaseState,
  tickCaseAutoplay,
  chooseCaseDecision,
  selectCaseRemedy,
  advanceCase,
  goBackCase,
  tryOtherCasePath,
  updateCaseParams,
  serializeCaseToParams,
  deserializeCaseFromParams,
} from '../site/js/cases-engine.js';

import {
  parseCsvText,
  verifyHeadlineClaimsAgainstCatalog,
} from '../site/js/data-store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ANALYSIS_DIR = path.resolve(__dirname, '../site/data/analysis');

test('Math Engine: Wilson 95%, action support L_x(B), confounding sign reversal & non-scored ID', () => {
  const ci60 = wilson95(60, 95);
  assert.ok(Math.abs(ci60.low - 0.53123) < 1e-4);
  assert.ok(Math.abs(ci60.high - 0.72170) < 1e-4);

  const ci0 = wilson95(0, 95);
  assert.equal(ci0.low, 0);
  assert.ok(Math.abs(ci0.high - 0.038866) < 1e-4);

  // Empty stratum & repeated visits checks
  const emptySupp = supportLowerBound({ k: 5, n_x: 0, m: 4, delta: 0.05 });
  assert.equal(emptySupp.lowerBound, 0);
  assert.equal(emptySupp.disposition, 'abstain');

  const repeatedSupp = supportLowerBound({ k: 40, n_x: 100, independentPatients: false });
  assert.equal(repeatedSupp.validInput, false);
  assert.equal(repeatedSupp.disposition, 'abstain');

  const noBridgeSupp = supportLowerBound({ k: 50, n_x: 100, m: 4, delta: 0.05, epsilon: 0.10, hasHistoryBridge: false });
  assert.equal(noBridgeSupp.stratumPass, true);
  assert.equal(noBridgeSupp.eligibleForHistory, false);

  // Confounding sign reversal (Listing 1)
  const conf = confoundingCalculator({ exchangeabilityHolds: false });
  assert.ok(Math.abs(conf.observedTreated - 0.250) < 1e-6);
  assert.ok(Math.abs(conf.observedUntreated - 0.144) < 1e-6);
  assert.ok(Math.abs(conf.adjustedTreated - 0.175) < 1e-6);
  assert.ok(Math.abs(conf.adjustedUntreated - 0.240) < 1e-6);
  assert.equal(conf.signReversed, true);
  assert.equal(typeof conf.idCertificate, 'boolean');
  assert.equal(conf.idCertificate, false);
  assert.equal(conf.permittedLabel, 'association_or_abstain');

  const confId = confoundingCalculator({ consistencyHolds: true, exchangeabilityHolds: true, positivityHolds: true });
  assert.equal(confId.idCertificate, true);
  assert.equal(confId.permittedLabel, 'effect');
});

test('Math Engine: Rollout Lipschitz bound, Conformal horizons, Hard Guard, and Drift Monitor', () => {
  const curve = rolloutLipschitzCurve({ e0: 0, eps: 0.02, lambda: 1.1, maxH: 10, tolerance: 0.20 });
  assert.ok(Math.abs(curve.points[6].bound - 0.154312) < 1e-3);
  assert.ok(Math.abs(curve.points[7].bound - 0.189743) < 1e-3);
  assert.ok(Math.abs(curve.points[8].bound - 0.228718) < 1e-3);
  assert.equal(curve.certifiedHorizon, 7);

  // Synthetic 100 x 10 calibration matrix where 95% stay <= 0.25 through step 6, then spike at step 7
  const cal = Array.from({ length: 100 }, (_, i) =>
    Array.from({ length: 10 }, (__, h) => (h < 6 ? (i < 95 ? 0.05 : 0.30) : 0.40))
  );
  const hor = conformalHorizonsFromErrors(cal, { tolerance: 0.25, alpha: 0.10 });
  assert.equal(hor.pointwise.steps, 6);
  assert.equal(hor.direct.steps, 6);
  assert.ok(hor.direct.steps >= hor.simultaneous.steps);
  assert.equal(hor.direct.followUp, true);

  // Hard Guard: penalty betaEp = 500 still cannot waive failed support LB
  const guardRes = evaluatePlannerAndGuard(
    [
      { id: 'unsupported_low_cost', expectedCost: -10, uEp: 0.01, supportLB: 0.01, horizon: 5, guardMaxG: -1, identified: true },
      { id: 'supported_safe', expectedCost: 0.4, uEp: 0.08, supportLB: 0.32, horizon: 5, guardMaxG: -1, identified: true },
    ],
    { proposedId: 'unsupported_low_cost', betaEp: 500, minSupport: 0.10 }
  );
  assert.equal(guardRes.guardOutcome, 'revise');
  assert.equal(guardRes.selectedChoice.id, 'supported_safe');

  // Drift monitor: insufficient matured outcomes must NOT report zero drift
  const earlyDrift = evaluateDriftMonitor({ windowSize: 10, minMaturedWindow: 25, miscoveredCount: 0 });
  assert.equal(earlyDrift.status, 'insufficient_evidence');
  assert.equal(earlyDrift.driftStatistic, null);

  const alarmDrift = evaluateDriftMonitor({ windowSize: 60, minMaturedWindow: 25, miscoveredCount: 22, cNom: 0.90 });
  assert.equal(alarmDrift.alarm, true);
  assert.equal(alarmDrift.dispatchInhibited, true);
});

test('Cases Engine: All 5 cases enforce 8-state wrong branch, explicit Continue, Back invalidation & URL reload', () => {
  assert.deepEqual(CASE_ORDER, ['icu', 'release', 'horizon', 'support', 'authority']);

  for (const caseId of CASE_ORDER) {
    const def = CASE_DEFINITIONS[caseId];
    let st = createCaseState(caseId);
    st.mode = 'run';

    // Autoplay must pause at decision and never choose automatically
    st = tickCaseAutoplay(st);
    assert.equal(st.stage, 'decision');
    assert.equal(st.mode, 'paused');
    assert.equal(advanceCase(st).stage, 'decision', `${caseId}: Continue must not skip decision choice`);

    const wrongChoice = def.choices.find((c) => !c.isCorrect);
    st = chooseCaseDecision(st, wrongChoice.id);
    assert.equal(st.branch, 'wrong');
    assert.equal(st.stage, 'follow_choice');

    // Even if user sets mode='run', tickCaseAutoplay must NOT advance educational states
    st.mode = 'run';
    assert.equal(tickCaseAutoplay(st).stage, 'follow_choice');

    st = advanceCase(st);
    assert.equal(st.stage, 'consequence');

    st = advanceCase(st);
    assert.equal(st.stage, 'explain');

    st = advanceCase(st);
    assert.equal(st.stage, 'trace_back');
    assert.equal(st.tracebackIndex, 0);

    // Must pause at EACH material cause during trace_back
    const totalCauses = def.wrongPath.tracebackNodes.length;
    assert.ok(totalCauses >= 2);
    for (let idx = 1; idx < totalCauses; idx += 1) {
      st = advanceCase(st);
      assert.equal(st.stage, 'trace_back');
      assert.equal(st.tracebackIndex, idx);
    }

    st = advanceCase(st);
    assert.equal(st.stage, 'correct_input');

    // Cannot advance past correct_input without selecting an accepted remedy
    assert.equal(advanceCase(st).stage, 'correct_input');
    const badRemedy = def.wrongPath.remedies.find((r) => !r.accepted);
    st = selectCaseRemedy(st, badRemedy.id);
    assert.ok(st.rejectedRemedyAttempt);
    assert.equal(advanceCase(st).stage, 'correct_input');

    // Multiple accepted remedies must exist and work
    const acceptedRemedies = def.wrongPath.remedies.filter((r) => r.accepted);
    assert.ok(acceptedRemedies.length >= 2, `${caseId}: must accept multiple justified corrections`);
    st = selectCaseRemedy(st, acceptedRemedies[0].id);
    assert.equal(st.selectedRemedyId, acceptedRemedies[0].id);

    st = advanceCase(st);
    assert.equal(st.stage, 'replay');
    assert.equal(st.approvalTokenValid, true);
    assert.ok(st.failedTrace && st.repairedTrace, `${caseId}: failed and repaired traces must both be kept`);
    assert.notEqual(st.failedTrace, st.repairedTrace);

    // Test URL serialization/deserialization mid-branch before final Compare
    const serialized = serializeCaseToParams(st);
    const reloaded = deserializeCaseFromParams(serialized);
    assert.equal(reloaded.caseId, caseId);
    assert.equal(reloaded.branch, 'wrong');
    assert.equal(reloaded.stage, 'replay');

    st = advanceCase(st);
    assert.equal(st.stage, 'compare');
    assert.deepEqual(
      WRONG_BRANCH_STAGES,
      ['decision', 'follow_choice', 'consequence', 'explain', 'trace_back', 'correct_input', 'replay', 'compare']
    );

    // Stepping Back before replay must invalidate repairedTrace & approvalTokenValid
    let backSt = goBackCase(st); // compare -> replay
    assert.equal(backSt.stage, 'replay');
    backSt = goBackCase(backSt); // replay -> correct_input
    assert.equal(backSt.stage, 'correct_input');
    assert.equal(backSt.repairedTrace, null);
    assert.equal(backSt.approvalTokenValid, false);

    // Changing upstream params invalidates approval token
    let repSt = advanceCase(selectCaseRemedy(backSt, acceptedRemedies[1].id));
    assert.equal(repSt.approvalTokenValid, true);
    repSt = updateCaseParams(repSt, { seed: 8199 });
    assert.equal(repSt.approvalTokenValid, false);

    // Test correct first choice + "Try the other path"
    const rightChoice = def.choices.find((c) => c.isCorrect);
    let rightSt = chooseCaseDecision(createCaseState(caseId), rightChoice.id);
    assert.equal(rightSt.branch, 'right');
    assert.equal(rightSt.stage, 'valid_flow');
    rightSt = advanceCase(rightSt);
    assert.equal(rightSt.stage, 'valid_summary');
    const switched = tryOtherCasePath(rightSt);
    assert.equal(switched.branch, 'wrong');
    assert.equal(switched.stage, 'follow_choice');
  }
});

test('Data Store & Sensitivity Engine against built site/data/analysis files', () => {
  const catPath = path.join(ANALYSIS_DIR, 'papers_catalog.json');
  const claimsPath = path.join(ANALYSIS_DIR, 'claims_evidence.json');
  const trajPath = path.join(ANALYSIS_DIR, 'trajectory_200.csv');
  assert.ok(fs.existsSync(catPath), 'papers_catalog.json must exist');
  assert.ok(fs.existsSync(claimsPath), 'claims_evidence.json must exist');

  const catalog = JSON.parse(fs.readFileSync(catPath, 'utf8'));
  const claims = JSON.parse(fs.readFileSync(claimsPath, 'utf8'));
  const ver = verifyHeadlineClaimsAgainstCatalog(catalog, claims);
  assert.equal(ver.allPassed, true);
  assert.equal(ver.counts.registered, 211);
  assert.equal(ver.counts.analyzed, 95);
  assert.equal(ver.counts.excluded, 116);
  assert.equal(ver.counts.actionConditionedMain, 60);

  // Sensitivity engine checks: strict / main / lenient & year splits (70 in 2026, 25 in <=2025)
  const sStrict = recalculateCorpusSensitivity(catalog, { codingRule: 'strict' });
  const sMain = recalculateCorpusSensitivity(catalog, { codingRule: 'main' });
  const sLenient = recalculateCorpusSensitivity(catalog, { codingRule: 'lenient' });
  assert.equal(sStrict.features.find((f) => f.feature === 'dynamics.action_conditioned').current.k, 44);
  assert.equal(sMain.features.find((f) => f.feature === 'dynamics.action_conditioned').current.k, 60);
  assert.equal(sLenient.features.find((f) => f.feature === 'dynamics.action_conditioned').current.k, 63);

  const y2026 = recalculateCorpusSensitivity(catalog, { yearFilter: '2026' });
  const y2025 = recalculateCorpusSensitivity(catalog, { yearFilter: '2025_or_earlier' });
  assert.equal(y2026.denominator, 70);
  assert.equal(y2025.denominator, 25);

  // Hypothetical full-text causal recoding credits causal.assumptions (4/95) but keeps causal.identification at 0/95
  const hyp = recalculateCorpusSensitivity(catalog, { hypotheticalFulltextCausal: true });
  assert.equal(hyp.features.find((f) => f.feature === 'causal.assumptions').current.k, 4);
  assert.equal(hyp.features.find((f) => f.feature === 'causal.identification').current.k, 0);

  // CSV parser check on trajectory_200.csv
  const trajRows = parseCsvText(fs.readFileSync(trajPath, 'utf8'));
  assert.equal(trajRows.length, 600);
});
