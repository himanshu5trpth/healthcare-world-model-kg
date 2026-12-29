/**
 * Shared Safe-DOM, Micro-Interaction, KaTeX Token Explainer, Number Tweening,
 * Copy-Button Morph, and Toast Utilities for the AVA Research Companion Workbench.
 *
 * Security rule: All corpus strings, titles, quotes, and user PDF text use textContent / createElement.
 */

/**
 * Safe hyperscript DOM factory (zero innerHTML for dynamic strings).
 */
export function h(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class' || k === 'className') {
        node.className = String(v);
      } else if (k === 'dataset' && typeof v === 'object') {
        for (const [dk, dv] of Object.entries(v)) {
          if (dv !== null && dv !== undefined) node.dataset[dk] = String(dv);
        }
      } else if (k === 'style' && typeof v === 'object') {
        Object.assign(node.style, v);
      } else if (k === 'style') {
        node.setAttribute('style', String(v));
      } else if (k.startsWith('on') && typeof v === 'function') {
        node.addEventListener(k.slice(2).toLowerCase(), v);
      } else if (
        k.startsWith('aria-') ||
        k.startsWith('data-') ||
        k === 'role' ||
        k === 'tabindex' ||
        k === 'for' ||
        k === 'viewBox'
      ) {
        node.setAttribute(k, String(v));
      } else if (v === true) {
        node.setAttribute(k, '');
        if (k in node) {
          try { node[k] = true; } catch { /* attribute-only */ }
        }
      } else if (k in node && tag !== 'svg') {
        try {
          node[k] = v;
        } catch {
          node.setAttribute(k, String(v));
        }
      } else {
        node.setAttribute(k, String(v));
      }
    }
  }

  const appendChild = (ch) => {
    if (ch === null || ch === undefined || ch === false) return;
    if (Array.isArray(ch)) {
      ch.forEach(appendChild);
    } else if (ch instanceof Node) {
      node.appendChild(ch);
    } else {
      node.appendChild(document.createTextNode(String(ch)));
    }
  };
  appendChild(children);
  return node;
}

export function clearChildren(el) {
  while (el && el.firstChild) {
    el.removeChild(el.firstChild);
  }
}

/**
 * Render LaTeX mathematics safely via vendored KaTeX (`window.katex`) with clean plain-text fallback.
 */
export function renderMath(latex, { displayMode = false, className = '' } = {}) {
  const wrap = h(displayMode ? 'div' : 'span', {
    class: `ava-math ${displayMode ? 'ava-math-block' : 'ava-math-inline'} ${className}`.trim(),
  });
  const src = String(latex || '').trim();
  if (!src) return wrap;

  if (globalThis.katex && typeof globalThis.katex.render === 'function') {
    try {
      globalThis.katex.render(src, wrap, {
        displayMode,
        throwOnError: false,
        strict: 'ignore',
        trust: false,
      });
      return wrap;
    } catch {
      // Fallback to monospace text below
    }
  }
  wrap.appendChild(h('code', { class: 'ava-math-fallback' }, src));
  return wrap;
}

/**
 * Smooth rAF number tweening (`easeOutExpo`, `tabular-nums`), keeping exact final value in DOM
 * and respecting `prefers-reduced-motion`.
 */
const TWEEN_MAP = new WeakMap();

export function tweenNumber(el, targetValue, {
  duration = 320,
  decimals = 0,
  prefix = '',
  suffix = '',
  formatter = null,
} = {}) {
  if (!el) return;
  const formatVal = (v) => {
    if (typeof formatter === 'function') return formatter(v);
    const numStr = decimals > 0 ? Number(v).toFixed(decimals) : Math.round(Number(v)).toLocaleString();
    return `${prefix}${numStr}${suffix}`;
  };

  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const prevId = TWEEN_MAP.get(el);
  if (prevId) cancelAnimationFrame(prevId);

  const prevNumeric = Number(el.dataset.numericValue);
  el.dataset.numericValue = String(targetValue);
  el.classList.add('tabular-num');

  if (reduced || !Number.isFinite(prevNumeric) || Math.abs(prevNumeric - targetValue) < 1e-9) {
    el.textContent = formatVal(targetValue);
    return;
  }

  const start = performance.now();
  const delta = targetValue - prevNumeric;

  const step = (now) => {
    const t = Math.min(1, (now - start) / duration);
    const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
    const cur = prevNumeric + delta * eased;
    el.textContent = formatVal(t === 1 ? targetValue : cur);
    if (t < 1) {
      TWEEN_MAP.set(el, requestAnimationFrame(step));
    } else {
      TWEEN_MAP.delete(el);
    }
  };
  TWEEN_MAP.set(el, requestAnimationFrame(step));
}

/**
 * Copy-button morph with aria-live announcement and Sonner-style instrument toast.
 */
export async function copyWithMorph(text, buttonEl, {
  copiedLabel = '✓ Copied',
  toastMessage = 'Copied to clipboard',
  onAnnounce = null,
} = {}) {
  try {
    await navigator.clipboard.writeText(String(text));
  } catch {
    const ta = document.createElement('textarea');
    ta.value = String(text);
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }

  if (buttonEl) {
    const prevText = buttonEl.dataset.origLabel || buttonEl.textContent;
    buttonEl.dataset.origLabel = prevText;
    buttonEl.textContent = copiedLabel;
    buttonEl.classList.add('is-copied');
    setTimeout(() => {
      buttonEl.textContent = prevText;
      buttonEl.classList.remove('is-copied');
    }, 1600);
  }

  if (typeof onAnnounce === 'function') onAnnounce(toastMessage);
  showToast(toastMessage, 'success');
}

/**
 * Non-blocking instrument toast stack (bottom-right, keyboard dismissible).
 */
export function showToast(message, kind = 'info', durationMs = 2000) {
  let host = document.getElementById('ava-toast-host');
  if (!host) {
    host = h('div', {
      id: 'ava-toast-host',
      class: 'ava-toast-host',
      role: 'status',
      'aria-live': 'polite',
    });
    document.body.appendChild(host);
  }
  const item = h('div', {
    class: `ava-toast ava-toast-${kind}`,
    style: 'pointer-events:auto;cursor:pointer;',
    title: 'Click to dismiss',
    onClick: () => item.remove(),
  }, [
    h('span', { class: 'ava-toast-dot', 'aria-hidden': 'true' }),
    h('span', { class: 'ava-toast-msg' }, message),
  ]);
  host.appendChild(item);
  requestAnimationFrame(() => item.classList.add('is-visible'));
  setTimeout(() => {
    item.classList.remove('is-visible');
    setTimeout(() => item.remove(), 220);
  }, durationMs);
}

/**
 * Trigger file download from string or Blob in browser without network calls.
 */
export function triggerDownload(content, filename, mimeType = 'application/json;charset=utf-8') {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Epistemic Kind Badge builder (strictly distinguishes observed findings, simulation results,
 * follow-up results pending manuscript integration, author synthesis, and proposed requirements).
 */
const EPISTEMIC_META = {
  observed_finding: {
    label: 'Observed Corpus / Panel Finding',
    cls: 'ep-badge-observed',
    tip: 'Counted directly from record-level corpus coding, full-text screen, or recorded model-panel / internal appraisal forms.',
  },
  simulation_result: {
    label: 'Controlled Synthetic Simulation',
    cls: 'ep-badge-sim',
    tip: 'Synthetic mechanism benchmark in AVA-v10 Section 5.3; tests specification logic, not real-world clinical reliability.',
  },
  follow_up_result: {
    label: 'Follow-Up Result (Pending Integration)',
    cls: 'ep-badge-followup',
    tip: 'Post hoc or fresh-seed follow-up comparison (MathComparison); pending manuscript integration.',
  },
  author_synthesis: {
    label: 'Author Design Synthesis',
    cls: 'ep-badge-synthesis',
    tip: 'Architectural synthesis informed by the 95-record corpus and ontology, not uniquely inferred from prevalence.',
  },
  proposed_requirement: {
    label: 'Proposed AVA Specification',
    cls: 'ep-badge-proposed',
    tip: 'Normative AVA contract for advising world models; not an empirical count from published papers.',
  },
};

export function createEpistemicBadge(kind) {
  const meta = EPISTEMIC_META[kind] || EPISTEMIC_META.proposed_requirement;
  return h(
    'span',
    {
      class: `ep-badge ${meta.cls}`,
      title: meta.tip,
    },
    meta.label
  );
}

/**
 * Build a universal "Locate in graph" button that routes to the Contextual Graph Drawer.
 */
export function createLocateInGraphButton({
  targetId,
  label = 'Locate in graph',
  reason = '',
  manuscriptSection = '',
  fallbackModuleIds = [],
  onLocate,
  compact = false,
}) {
  return h(
    'button',
    {
      type: 'button',
      class: `btn ${compact ? 'btn-xs' : 'btn-sm'} btn-locate-graph`,
      title: targetId
        ? `Inspect ${targetId} neighborhood in the 3D Knowledge Graph`
        : `Inspect theoretical specification context (${manuscriptSection || 'AVA-v10'})`,
      onClick: (e) => {
        e.stopPropagation();
        if (typeof onLocate === 'function') {
          onLocate({
            targetId,
            reason,
            manuscriptSection,
            fallbackModuleIds,
            triggerEl: e.currentTarget,
          });
        }
      },
    },
    [
      h('span', { class: 'locate-dot', 'aria-hidden': 'true' }, '◎'),
      h('span', {}, label),
    ]
  );
}

/**
 * Single delegated spotlight-card pointer tracker (sets `--mx` and `--my` CSS custom properties).
 * Automatically skips when `prefers-reduced-motion: reduce` is active.
 */
export function bindSpotlightDelegation(rootEl = document) {
  if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  rootEl.addEventListener(
    'pointermove',
    (ev) => {
      if (ev.pointerType === 'touch') return;
      const card = ev.target?.closest?.('.ava-spotlight-card');
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${(ev.clientX - rect.left).toFixed(1)}px`);
      card.style.setProperty('--my', `${(ev.clientY - rect.top).toFixed(1)}px`);
    },
    { passive: true }
  );
}

/**
 * Progressive-enhancement View Transition wrapper (`document.startViewTransition`).
 */
let activeViewTransition = null;

if (typeof window !== 'undefined') {
  window.addEventListener('unhandledrejection', (ev) => {
    if (ev?.reason?.name === 'AbortError' && /Transition/i.test(String(ev.reason.message || ''))) {
      ev.preventDefault();
    }
  });
}

export function runViewTransition(mutateFn) {
  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  // Never overlap or skip an active ViewTransition — execute DOM update synchronously when busy
  if (
    !reduced &&
    !activeViewTransition &&
    typeof document !== 'undefined' &&
    typeof document.startViewTransition === 'function'
  ) {
    try {
      const vt = document.startViewTransition(() => mutateFn());
      activeViewTransition = vt;
      if (vt?.ready?.catch) vt.ready.catch(() => {});
      if (vt?.updateCallbackDone?.catch) vt.updateCallbackDone.catch(() => {});
      if (vt?.finished?.catch) {
        vt.finished
          .catch(() => {})
          .finally(() => {
            if (activeViewTransition === vt) activeViewTransition = null;
          });
      }
      return vt;
    } catch {
      activeViewTransition = null;
      mutateFn();
      return null;
    }
  }
  mutateFn();
  return null;
}
