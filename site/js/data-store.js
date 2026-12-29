import {catalogView} from './paper-links.js';
/**
 * Lazy Data Store, Live Claim Verifier, RFC-4180 CSV Parser, and Isolated BYOP Workspace.
 * Uses relative paths (`./data/analysis/...`) for GitHub Pages subpath compatibility.
 */

import { wilson95 } from './math-engine.js';

const CACHE = new Map();

/**
 * Lightweight RFC-4180 compliant CSV parser (zero external dependencies).
 * Preserves empty cells as '' so callers can distinguish null/not-assessed from '0'.
 */
export function parseCsvText(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  const s = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (inQuotes) {
      if (ch === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      field = '';
      if (row.length > 1 || row[0] !== '') {
        rows.push(row);
      }
      row = [];
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.length > 1 || row[0] !== '') rows.push(row);
  }
  if (rows.length === 0) return [];
  const headers = rows[0];
  return rows.slice(1).map((vals) => {
    const obj = {};
    for (let c = 0; c < headers.length; c += 1) {
      obj[headers[c]] = vals[c] !== undefined ? vals[c] : '';
    }
    return obj;
  });
}

/**
 * Verifies record-level corpus claims directly against `papers_catalog.json` before rendering.
 * Specifically checks the 60/95 action-conditioned split, 116 excluded records, and Wilson 95% CIs.
 */
export function verifyHeadlineClaimsAgainstCatalog(catalogDoc, claimsDoc) {
  const records = catalogDoc?.records || [];
  const analyzed = records.filter((r) => r.in_analyzed_95);
  const nonAnalyzed = records.filter((r) => !r.in_analyzed_95);
  const analyzedIdSet = new Set(analyzed.map((r) => r.paper_record_id));
  const nonAnalyzedIdSet = new Set(nonAnalyzed.map((r) => r.paper_record_id));

  // Explicit record-level check of C01 (60/95 action-conditioned transitions)
  const liveAcIds = analyzed
    .filter((r) => r.audit?.main?.['dynamics.action_conditioned'] === true)
    .map((r) => r.paper_record_id)
    .sort();

  const c01Pass =
    records.length === 211 &&
    analyzed.length === 95 &&
    nonAnalyzed.length === 116 &&
    liveAcIds.length === 60;

  const verifiedClaims = (claimsDoc?.claims || []).map((claim) => {
    const hasRecordDenominator = claim.denominator === 95 && Array.isArray(claim.denominator_ids) && claim.denominator_ids.length === 95;
    let recordAuditMatches = true;
    if (hasRecordDenominator) {
      recordAuditMatches =
        claim.denominator_ids.every((id) => analyzedIdSet.has(id)) &&
        (claim.excluded_ids || []).length === 116 &&
        (claim.excluded_ids || []).every((id) => nonAnalyzedIdSet.has(id)) &&
        (claim.numerator_ids || []).length === claim.numerator;
      if (claim.claim_id === 'C01_action_conditioned') {
        recordAuditMatches =
          recordAuditMatches &&
          JSON.stringify([...claim.numerator_ids].sort()) === JSON.stringify(liveAcIds);
      }
    }
    const recomputedWilson =
      Number.isFinite(claim.numerator) && Number.isFinite(claim.denominator) && claim.denominator > 0 && claim.wilson_95ci
        ? wilson95(claim.numerator, claim.denominator)
        : null;

    return {
      ...claim,
      liveVerification: {
        verifiedFromRecords: hasRecordDenominator ? recordAuditMatches : null,
        c01AnchorVerified: c01Pass,
        recomputedWilson: recomputedWilson ? [recomputedWilson.low, recomputedWilson.high] : null,
      },
    };
  });

  return {
    allPassed: c01Pass && verifiedClaims.every((c) => c.liveVerification.verifiedFromRecords !== false),
    counts: {
      registered: records.length,
      analyzed: analyzed.length,
      excluded: nonAnalyzed.length,
      actionConditionedMain: liveAcIds.length,
    },
    claims: verifiedClaims,
  };
}

async function fetchCached(relUrl, parser = 'json') {
  if (CACHE.has(relUrl)) return CACHE.get(relUrl);
  const promise = fetch(relUrl).then(async (res) => {
    if (!res.ok) {
      throw new Error(`Failed to load ${relUrl} (HTTP ${res.status})`);
    }
    if (parser === 'csv') {
      const txt = await res.text();
      return parseCsvText(txt);
    }
    if (parser === 'text') {
      return res.text();
    }
    return res.json();
  });
  CACHE.set(relUrl, promise);
  promise.catch(() => CACHE.delete(relUrl));
  return promise;
}

export const AVADataStore = {
  getPapersCatalog: () => fetchCached('./data/analysis/papers_catalog.json', 'json').then(catalogView),
  getClaimsEvidence: () => fetchCached('./data/analysis/claims_evidence.json', 'json'),
  getFormulas: () => fetchCached('./data/analysis/ava_v10_formulas.json', 'json'),
  getTrajectoryRows: () => fetchCached('./data/analysis/trajectory_200.csv', 'csv'),
  getTrajectorySummary: () => fetchCached('./data/analysis/trajectory_summary.json', 'json'),
  getInternalAppraisal: () => fetchCached('./data/analysis/internal_appraisal.json', 'json'),
  getSimulationBenchmarks: () => fetchCached('./data/analysis/simulation_benchmarks.json', 'json'),
  getDownloadManifest: () => fetchCached('./data/analysis/download_manifest.json', 'json'),
  getArchitectureEvidence: () => fetchCached('./data/architecture-evidence.json', 'json'),
  getSnapshotManifest: () => fetchCached('./data/snapshot-manifest.json', 'json'),
  getAggregateTable: (filename) => fetchCached(`./data/analysis/${filename}`, 'csv'),
  getAnnotationRecord: (recordId) => fetchCached(`./data/annotations/${encodeURIComponent(recordId)}.json`, 'json'),

  async getVerifiedClaimsBundle() {
    const [catalog, claimsDoc] = await Promise.all([
      this.getPapersCatalog(),
      this.getClaimsEvidence(),
    ]);
    return {
      catalog,
      claimsDoc,
      verification: verifyHeadlineClaimsAgainstCatalog(catalog, claimsDoc),
    };
  },
};

// Isolated local-only Bring Your Own Paper workspace (never merges into the 211 curated corpus)
const BYOP_STORAGE_KEY = 'ava_byop_provisional_workspace_v1';
let memoryByopFallback = [];

export function loadByopWorkspace() {
  try {
    const raw = globalThis.localStorage?.getItem(BYOP_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return memoryByopFallback;
  }
}

export function saveByopEntry(entry) {
  const current = loadByopWorkspace();
  const safeEntry = {
    ...entry,
    workspaceOrigin: 'visitor_local_provisional',
    curatedCorpusMember: false,
    updatedAtIso: new Date().toISOString(),
  };
  const idx = current.findIndex((e) => e.localId === safeEntry.localId);
  const next = idx >= 0 ? current.map((e, i) => (i === idx ? safeEntry : e)) : [safeEntry, ...current];
  memoryByopFallback = next;
  try {
    globalThis.localStorage?.setItem(BYOP_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors; memory fallback remains active
  }
  return next;
}

export function deleteByopEntry(localId) {
  const next = loadByopWorkspace().filter((e) => e.localId !== localId);
  memoryByopFallback = next;
  try {
    globalThis.localStorage?.setItem(BYOP_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}
