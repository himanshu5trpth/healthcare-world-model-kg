/**
 * 100% Local Browser-Side PDF Text & Page-Pinned Evidence Extractor (`Tool 5: Bring Your Own Paper`).
 *
 * Privacy & Scientific Integrity Guarantees:
 * - Zero network upload: file bytes stay inside local browser memory (`ArrayBuffer`).
 * - Uses native `DecompressionStream('deflate')` to decompress PDF `/FlateDecode` content streams
 *   and associates extracted strings with 1-indexed `/Type /Page` objects where possible.
 * - Explicitly flags scanned / image-only / CID-encoded / encrypted PDFs when selectable ASCII/Latin
 *   text is low or absent, rather than fabricating text or page references.
 */

function decodePdfLiteralString(raw) {
  let out = '';
  for (let i = 0; i < raw.length; i += 1) {
    const c = raw[i];
    if (c === '\\' && i + 1 < raw.length) {
      const next = raw[i + 1];
      if (next === 'n') { out += '\n'; i += 1; }
      else if (next === 'r') { out += ' '; i += 1; }
      else if (next === 't') { out += ' '; i += 1; }
      else if (/[0-7]/.test(next)) {
        const oct = raw.slice(i + 1, i + 4).match(/^[0-7]{1,3}/)[0];
        const code = parseInt(oct, 8);
        if (code >= 32 && code <= 126) out += String.fromCharCode(code);
        i += oct.length;
      } else {
        out += next;
        i += 1;
      }
    } else {
      const code = raw.charCodeAt(0);
      if (c.charCodeAt(0) >= 32 || c === '\n' || c === '\t') {
        out += c;
      } else if (code >= 32) {
        out += c;
      }
    }
  }
  return out;
}

function extractTextOperators(streamStr) {
  const chunks = [];
  // Extract text inside (...) Tj and [(...) -120 (...)] TJ blocks
  const tjArrayRegex = /\[(.*?)\]\s*TJ/gs;
  let m;
  while ((m = tjArrayRegex.exec(streamStr)) !== null) {
    const inner = m[1];
    const litRegex = /\((?:\\.|[^\\()])*\)/g;
    let lm;
    let word = '';
    while ((lm = litRegex.exec(inner)) !== null) {
      word += decodePdfLiteralString(lm[0].slice(1, -1));
    }
    if (word.trim()) chunks.push(word);
  }

  const singleTjRegex = /\(((?:\\.|[^\\()])*)\)\s*(?:Tj|'|")/g;
  while ((m = singleTjRegex.exec(streamStr)) !== null) {
    const txt = decodePdfLiteralString(m[1]);
    if (txt.trim()) chunks.push(txt);
  }

  return chunks
    .join(' ')
    .replace(/\s+/g, ' ')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

async function tryInflateBytes(uint8) {
  if (typeof DecompressionStream === 'undefined') return null;
  for (const fmt of ['deflate', 'deflate-raw']) {
    try {
      const ds = new DecompressionStream(fmt);
      const blob = new Blob([uint8]);
      const stream = blob.stream().pipeThrough(ds);
      const ab = await new Response(stream).arrayBuffer();
      return new TextDecoder('latin1').decode(ab);
    } catch {
      // Try next deflate framing
    }
  }
  return null;
}

/**
 * Extract page-indexed text locally from a File or ArrayBuffer.
 */
export async function extractPdfLocally(fileOrBuffer) {
  const buffer = fileOrBuffer instanceof ArrayBuffer ? fileOrBuffer : await fileOrBuffer.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const latin = new TextDecoder('latin1').decode(bytes);

  if (!latin.startsWith('%PDF-')) {
    throw new Error('Selected file does not have a valid %PDF- header.');
  }

  const isEncrypted = /\/Encrypt\b/.test(latin);
  // Count /Type /Page (excluding /Type /Pages)
  const pageMatches = latin.match(/\/Type\s*\/Page\b(?!s)/g) || [];
  const estimatedPageCount = pageMatches.length || null;

  // Locate stream ... endstream blocks (cap at 240 streams for instant responsiveness)
  const streamTexts = [];
  let cursor = 0;
  let streamCount = 0;

  while (streamCount < 240) {
    const sIdx = latin.indexOf('stream', cursor);
    if (sIdx < 0) break;
    // Check preceding dictionary up to 420 chars
    const dictStart = Math.max(0, latin.lastIndexOf('<<', sIdx));
    const dictStr = latin.slice(dictStart, sIdx);
    const afterWord = latin.slice(sIdx + 6, sIdx + 8);
    if (afterWord[0] !== '\r' && afterWord[0] !== '\n') {
      cursor = sIdx + 6;
      continue;
    }
    const dataStart = sIdx + 6 + (afterWord === '\r\n' ? 2 : 1);
    const eIdx = latin.indexOf('endstream', dataStart);
    if (eIdx < 0) break;

    cursor = eIdx + 9;
    streamCount += 1;

    // Skip image/font binary streams
    if (/\/Subtype\s*\/Image\b|\/FontFile/.test(dictStr)) continue;

    let dataEnd = eIdx;
    while (dataEnd > dataStart && (bytes[dataEnd - 1] === 10 || bytes[dataEnd - 1] === 13)) {
      dataEnd -= 1;
    }
    const slice = bytes.subarray(dataStart, dataEnd);
    let decodedStream = null;
    if (/\/FlateDecode\b/.test(dictStr)) {
      decodedStream = await tryInflateBytes(slice);
    } else if (!/\/Filter\b/.test(dictStr)) {
      decodedStream = latin.slice(dataStart, dataEnd);
    }

    if (decodedStream && /BT\b/.test(decodedStream)) {
      const text = extractTextOperators(decodedStream);
      if (text && /[A-Za-z]{3,}/.test(text)) {
        streamTexts.push(text);
      }
    }
  }

  // Group extracted content streams into approximate 1-indexed pages when stream count matches page count;
  // otherwise mark page locator as null (unverified stream offset) per strict non-fabrication rule!
  const exactPageMapping = estimatedPageCount && streamTexts.length === estimatedPageCount;
  const pages = streamTexts.map((txt, idx) => ({
    page: exactPageMapping ? idx + 1 : null,
    streamIndex: idx + 1,
    text: txt,
  }));

  const fullText = streamTexts.join('\n\n');
  const wordCount = fullText ? fullText.split(/\s+/).filter((w) => /[A-Za-z]{2,}/.test(w)).length : 0;

  let extractionQuality = 'selectable_text';
  let qualityWarning = null;
  if (isEncrypted) {
    extractionQuality = 'encrypted_or_restricted';
    qualityWarning =
      'PDF contains an /Encrypt dictionary. Automatic local text extraction is restricted; enter manual page-verified quotes below.';
  } else if (wordCount < 60) {
    extractionQuality = 'scanned_or_cid_font';
    qualityWarning =
      'Low selectable Latin text detected (scanned/image-only PDF or custom CID glyph encoding). Nothing was fabricated; supply manual page-pinned quotes or mark visual paraphrases explicitly.';
  } else if (estimatedPageCount && wordCount / estimatedPageCount < 200) {
    extractionQuality = 'sparse_text';
    qualityWarning = `Only ${Math.round(wordCount / estimatedPageCount)} words per estimated page were recovered. Sections may be missing. Check the PDF and enter quotations and page numbers manually. A missing keyword is inconclusive.`;
  } else if (!exactPageMapping) {
    qualityWarning =
      `Extracted ${wordCount.toLocaleString()} words across ${streamTexts.length} text streams (${estimatedPageCount || '?'} PDF pages). Because PDF stream count differs from page count, automatic page numbers are left blank (null)—enter verified page numbers manually.`;
  }

  return {
    byteLength: bytes.byteLength,
    estimatedPageCount,
    extractedStreams: streamTexts.length,
    exactPageMapping: Boolean(exactPageMapping),
    wordCount,
    extractionQuality,
    qualityWarning,
    pages,
    fullTextPreview: fullText.slice(0, 12000),
    fullText,
  };
}

/**
 * Heuristic provisional AVA screen over extracted or pasted paper text.
 * Always marked `provisional_automated_cue` so the researcher reviews and confirms every field.
 */
const PROVISIONAL_CUES = [
  { key: 'dynamics.action_conditioned', label: 'Action-conditioned transition', regex: /\b(action[- ]conditioned|treatment[- ]conditioned|intervention|dosage|policy\s+pi|control\s+input|counterfactual\s+trajectory)\b/i },
  { key: 'rollout.multistep', label: 'Multi-step free-running rollout', regex: /\b(multi[- ]step|autoregressive\s+rollout|open[- ]loop\s+rollout|trajectory\s+forecast|horizon\s+H)\b/i },
  { key: 'data.availability_time', label: 'Release / availability time distinguished', regex: /\b(availability\s+time|release\s+time|posting\s+delay|chart\s+time\s+vs|look[- ]ahead\s+leakage)\b/i },
  { key: 'action.support', label: 'Action support / positivity overlap checked', regex: /\b(positivity|common\s+support|propensity\s+overlap|effective\s+sample\s+size|action\s+support)\b/i },
  { key: 'rollout.effective_horizon', label: 'Calibrated usable stopping horizon', regex: /\b(usable\s+horizon|effective\s+horizon|stopping\s+horizon|conformal\s+trajectory)\b/i },
  { key: 'evaluation.E5', label: 'Uncertainty / calibration evaluated', regex: /\b(expected\s+calibration\s+error|ECE\b|Brier\s+score|coverage\s+probability|conformal\s+prediction|reliability\s+diagram)\b/i },
  { key: 'causal.identification', label: 'Causal identification strategy', regex: /\b(g[- ]formula|g[- ]computation|sequential\s+exchangeability|ignorability|backdoor|instrumental\s+variable|do[- ]calculus)\b/i },
  { key: 'safety.abstention', label: 'Abstention or deferral rule', regex: /\b(abstain|abstention|defer\s+to\s+clinician|reject\s+option|selective\s+prediction)\b/i },
];

export function buildProvisionalAssessment(extracted) {
  const pages = extracted?.pages || [];
  const full = extracted?.fullText || '';

  // Guess title from first stream's leading words if available
  const firstLine = (pages[0]?.text || full).slice(0, 180).trim();
  const cues = PROVISIONAL_CUES.map((cue) => {
    let matchedSnippet = null;
    let matchedPage = null;
    for (const p of pages) {
      const m = cue.regex.exec(p.text);
      if (m) {
        const start = Math.max(0, m.index - 55);
        const end = Math.min(p.text.length, m.index + m[0].length + 85);
        matchedSnippet = p.text.slice(start, end).trim();
        matchedPage = p.page; // strictly null unless exactPageMapping === true!
        break;
      }
    }
    if (!matchedSnippet && full) {
      const m = cue.regex.exec(full);
      if (m) {
        const start = Math.max(0, m.index - 55);
        const end = Math.min(full.length, m.index + m[0].length + 85);
        matchedSnippet = full.slice(start, end).trim();
        matchedPage = null;
      }
    }
    return {
      featureId: cue.key,
      label: cue.label,
      detectedCue: Boolean(matchedSnippet),
      provisionalStatus: matchedSnippet ? 'needs_verification_cue_found' : 'unassessed',
      page: matchedPage,
      snippet: matchedSnippet,
    };
  });

  return {
    guessedTitleSeed: firstLine || '',
    cues,
    disclaimer:
      'Keyword cues are provisional heuristics, never entailment proof. Stating positivity or counterfactual wording does not establish causal identification; verify every assessment against primary methods and results.',
  };
}
