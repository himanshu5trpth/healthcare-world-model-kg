/**
 * Keyboard-First Command Palette (`⌘K / Ctrl+K`) for the AVA Observatory Workbench.
 * Indexes all 7 destinations, 10 research tools, Custom Chart Builder, 5 branching cases,
 * 15 architecture components, 23 equations, 11 trace properties, 16 headline claims, and 211 papers.
 */

import { h, clearChildren } from './ui-utils.js';
import { CASE_ORDER, CASE_DEFINITIONS } from './cases-engine.js';

const STATIC_COMMANDS = [
  ...[['results','Interactive paper results','discover'],['papers','All 211 papers','evidence','all'],['papers','95 capability graded papers','evidence','assessed'],['papers','116 papers without a grade','evidence','ungraded'],['stories','Run a story','architecture'],['downloads','Download data and figures','resources']].map(([subtool,title,dest,subset])=>({id:'quick:'+subtool+(subset||''),group:'Quick access',title,subtitle:dest,keywords:'assessed audit catalog '+title,action:{type:'navigate',dest,subtool,params:{subset}}})),
  // Destinations
  { id: 'dest:graph', group: 'Destinations', title: 'Graph — 3D Knowledge Graph Workbench', subtitle: '40,324 nodes · 100,905 edges · 211 paper versions', keywords: 'globe sphere 3d network entry', action: { type: 'navigate', dest: 'graph' } },
  { id: 'dest:architecture', group: 'Destinations', title: 'Architecture — Ten-Module Blueprint & Failure Cases', subtitle: 'Interactive SVG diagram, Exploded Pillar View & 5 branching walkthroughs', keywords: 'diagram blueprint m1 m10 layers', action: { type: 'navigate', dest: 'architecture', subtool: 'blueprint' } },
  { id: 'dest:evidence', group: 'Destinations', title: 'Evidence — Claims, Paper Comparison & Local PDF Audit', subtitle: '60/95 action-conditioned proof, 2–5 paper matrix, Bring Your Own Paper', keywords: 'corpus audit quotes pdf doi', action: { type: 'navigate', dest: 'evidence', subtool: 'claim-explorer' } },
  { id: 'dest:discover', group: 'Destinations', title: 'Discover — Gap Explorer, Sensitivity & Custom Chart Builder', subtitle: 'Cross-filter 95 analyzed records, coding rules, and AI analysis export', keywords: 'gaps heatmap sensitivity charts plot', action: { type: 'navigate', dest: 'discover', subtool: 'gap-explorer' } },
  { id: 'dest:experiments', group: 'Destinations', title: 'Experiments — Break Architecture, Equations & Reproducibility Lab', subtitle: 'Dual-circuit fault simulator, formula labs, and 600-row Web Worker reruns', keywords: 'math conformal pendulum worker formulas', action: { type: 'navigate', dest: 'experiments', subtool: 'break-architecture' } },
  { id: 'dest:evaluate', group: 'Destinations', title: 'Evaluate — Build World Model & Review Your Architecture', subtitle: 'Slot composer with unit/timing contracts + AVA diagnostic report', keywords: 'composer questionnaire checklist diagnostic', action: { type: 'navigate', dest: 'evaluate', subtool: 'build-world-model' } },
  { id: 'dest:resources', group: 'Destinations', title: 'Resources — Public Dataset v2.0.0 & Formula Reference', subtitle: 'SHA-256 verified ZIP archive, filtered exporter, appraisal transparency', keywords: 'download zip csv dataset sha256 terms', action: { type: 'navigate', dest: 'resources' } },

  // All 10 Research Tools + Chart Builder + Tour
  { id: 'tool:1', group: '10 Research Tools', title: 'Break the Architecture', subtitle: 'Inject look-ahead, confounding, thin support, horizon, drift, or stale approval', keywords: 'faults bypass guard dual circuit', action: { type: 'navigate', dest: 'experiments', subtool: 'break-architecture' } },
  { id: 'tool:2', group: '10 Research Tools', title: 'Build Your Own World Model', subtitle: 'Compose M1–M10 slots with live unit (mg/dL vs mmol/L), timing & typing checks', keywords: 'compose builder slots contracts export svg', action: { type: 'navigate', dest: 'evaluate', subtool: 'build-world-model' } },
  { id: 'tool:3', group: '10 Research Tools', title: 'Equation Playground', subtitle: 'Interactive formulas across Beginner, Researcher, and Mathematical depth tiers', keywords: 'math katex g-formula hoeffding lipschitz conformal drift', action: { type: 'navigate', dest: 'experiments', subtool: 'equation-playground' } },
  { id: 'tool:4', group: '10 Research Tools', title: 'Research Gap Explorer', subtitle: 'Cross-filter capability L0–L4, world type, readiness R0–R8, and 18 checks', keywords: 'matrix heatmap missingness zero corpus', action: { type: 'navigate', dest: 'discover', subtool: 'gap-explorer' } },
  { id: 'tool:5', group: '10 Research Tools', title: 'Bring Your Own Paper (Local PDF & Manual Audit)', subtitle: '100% client-side PDF extraction + provisional AVA assessment workspace', keywords: 'upload pdf arxiv doi local privacy ocr', action: { type: 'navigate', dest: 'evidence', subtool: 'bring-your-own-paper' } },
  { id: 'tool:6', group: '10 Research Tools', title: 'Paper Comparison Matrix', subtitle: 'Compare 2–5 papers across capability, readiness, identification & governance', keywords: 'compare side by side table quotes', action: { type: 'navigate', dest: 'evidence', subtool: 'paper-comparison' } },
  { id: 'tool:7', group: '10 Research Tools', title: 'Claim-to-Evidence Explorer', subtitle: 'Trace 60/95 split, numerators, 116 excluded IDs, Wilson CIs & inverse paper lookup', keywords: 'claims 60 95 denominator quotes proof', action: { type: 'navigate', dest: 'evidence', subtool: 'claim-explorer' } },
  { id: 'tool:8', group: '10 Research Tools', title: 'Reproducibility Lab', subtitle: '600-row paired cohorts + live browser Web Worker forced-pendulum RFF calibration', keywords: 'trajectory_200 seeds 8100 8299 conformal python', action: { type: 'navigate', dest: 'experiments', subtool: 'reproducibility-lab' } },
  { id: 'tool:9', group: '10 Research Tools', title: 'Review Your Architecture', subtitle: 'Structured diagnostic questionnaire accepting unknowns + exportable AVA report', keywords: 'audit checklist questionnaire readiness governance', action: { type: 'navigate', dest: 'evaluate', subtool: 'review-architecture' } },
  { id: 'tool:10', group: '10 Research Tools', title: 'Sensitivity Analysis', subtitle: 'Toggle strict/main/lenient coding rules, year, collection & hypothetical causal screen', keywords: 'strict lenient 2026 fulltext wilson delta', action: { type: 'navigate', dest: 'discover', subtool: 'sensitivity-analysis' } },
  { id: 'tool:chart', group: '10 Research Tools', title: 'Build a chart', subtitle: 'Plot paper features and simulation results', keywords: 'plot scatter bar heatmap 3d svg png', action: { type: 'navigate', dest: 'discover', subtool: 'chart-builder' } },
  { id: 'tool:tour', group: '10 Research Tools', title: '100% Graph Coverage Tour & Searchable Table', subtitle: 'Deterministic 283-batch audit over all 40,324 nodes and 100,905 edges', keywords: 'coverage audit sweep batches', action: { type: 'navigate', dest: 'graph', subtool: 'tour' } },
];

export class CommandPalette {
  constructor({ onExecute }) {
    this.onExecute = onExecute;
    this.isOpen = false;
    this.dynamicItems = [];
    this.filtered = [];
    this.activeIndex = 0;
    this.recentIds = [];
    this.lastTriggerEl = null;

    this.modalEl = null;
    this.inputEl = null;
    this.listEl = null;
    this.countEl = null;
    this.buildDom();
    this.bindGlobalShortcut();
  }

  buildDom() {
    this.inputEl = h('input', {
      type: 'search',
      id: 'ava-cmdk-input',
      class: 'ava-cmdk-input',
      placeholder: 'Jump to destination, tool, failure case, claim (60/95), equation, module (M7), or paper (B080, A12, 021)…',
      autocomplete: 'off',
      'aria-label': 'Command palette search',
      'aria-controls': 'ava-cmdk-list',
      onInput: () => {
        this.activeIndex = 0;
        this.renderList();
      },
      onKeydown: (ev) => this.handleInputKeydown(ev),
    });

    this.countEl = h('span', { class: 'ava-cmdk-count tabular-num' }, '');
    this.listEl = h('div', {
      id: 'ava-cmdk-list',
      class: 'ava-cmdk-list',
      role: 'listbox',
      'aria-label': 'Matching commands and research entities',
    });

    this.modalEl = h(
      'div',
      {
        id: 'ava-cmdk-modal',
        class: 'ava-cmdk-modal hidden',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': 'Quick navigation and research command palette',
      },
      [
        h('div', { class: 'ava-cmdk-backdrop', onClick: () => this.close() }),
        h('div', { class: 'ava-cmdk-card' }, [
          h('div', { class: 'ava-cmdk-head' }, [
            h('span', { class: 'ava-cmdk-icon', 'aria-hidden': 'true' }, '⌘'),
            this.inputEl,
            h('button', {type:'button',class:'btn btn-xs btn-accent',onClick:()=>{this.close();document.getElementById('tool-directory').click()}}, 'Explore all tools'),
            this.countEl,
            h('button', { type: 'button', class: 'btn btn-xs btn-ghost', onClick: () => this.close() }, 'Esc'),
          ]),
          this.listEl,
          h('div', { class: 'ava-cmdk-foot' }, [
            h('span', {}, '↑↓ Navigate'),
            h('span', {}, '↵ Open'),
            h('span', {}, 'Esc Close'),
            h('span', { class: 'ava-cmdk-foot-right' }, '211 papers · 10 tools · 5 cases · 23 equations'),
          ]),
        ]),
      ]
    );

    document.body.appendChild(this.modalEl);
  }

  bindGlobalShortcut() {
    window.addEventListener('keydown', (ev) => {
      if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'k') {
        ev.preventDefault();
        if (this.isOpen) this.close();
        else this.open(document.activeElement);
      } else if (ev.key === 'Escape' && this.isOpen) {
        ev.preventDefault();
        this.close();
      }
    });
  }

  registerDynamicCatalog({ catalog, claimsDoc, formulasDoc }) {
    const items = [];

    // 5 Failure-and-Repair Cases
    for (const cid of CASE_ORDER) {
      const c = CASE_DEFINITIONS[cid];
      items.push({
        id: `case:${cid}`,
        group: '5 Failure & Repair Cases',
        title: `Case · ${c.title}`,
        subtitle: `${c.pillar} · Primary modules: ${c.primaryModules.join(', ')}`,
        keywords: `${cid} ${c.shortLabel} walkthrough failure repair`,
        action: { type: 'open-case', caseId: cid },
      });
    }

    // Claims
    for (const cl of claimsDoc?.claims || []) {
      items.push({
        id: `claim:${cl.claim_id}`,
        group: 'Headline Claims',
        title: cl.headline,
        subtitle: `${cl.claim_id} · ${cl.epistemic_kind.replace(/_/g, ' ')}`,
        keywords: `${cl.claim_id} ${cl.statement || ''}`,
        action: { type: 'open-claim', claimId: cl.claim_id },
      });
    }

    // Equations
    for (const eq of formulasDoc?.equations || []) {
      items.push({
        id: `eq:${eq.id}`,
        group: 'Equations & Trace Properties',
        title: `${eq.title} (${eq.id})`,
        subtitle: eq.plain,
        keywords: `${eq.id} ${(eq.modules || []).join(' ')} formula equation`,
        action: { type: 'open-equation', equationId: eq.id },
      });
    }

    // Papers (211 registered)
    for (const rec of catalog?.records || []) {
      const statusTag = rec.in_analyzed_95
        ? `Analyzed · ${rec.capability_level} · ${rec.readiness_rung || 'Readiness N/R'}`
        : 'Registered (Excluded from 95-record denominator)';
      items.push({
        id: `paper:${rec.paper_record_id}`,
        group: '211 Registered Papers',
        title: `[${rec.paper_record_id}] ${rec.title}`,
        subtitle: `${rec.year} · ${statusTag}`,
        keywords: `${rec.paper_record_id} ${rec.year} ${rec.capability_level || ''} ${(rec.world_types || []).join(' ')}`,
        action: { type: 'locate-graph', targetId: `paper:${rec.paper_record_id}`, paperId: rec.paper_record_id },
      });
    }

    this.dynamicItems = items;
    if (this.isOpen) this.renderList();
  }

  open(triggerEl = null) {
    this.lastTriggerEl = triggerEl;
    this.isOpen = true;
    this.modalEl.classList.remove('hidden');
    this.inputEl.value = '';
    this.activeIndex = 0;
    this.renderList();
    requestAnimationFrame(() => this.inputEl.focus());
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.modalEl.classList.add('hidden');
    if (this.lastTriggerEl && typeof this.lastTriggerEl.focus === 'function') {
      this.lastTriggerEl.focus();
    }
  }

  getAllItems() {
    const casesItems = this.dynamicItems.length > 0
      ? []
      : CASE_ORDER.map((cid) => {
          const c = CASE_DEFINITIONS[cid];
          return {
            id: `case:${cid}`,
            group: '5 Failure & Repair Cases',
            title: `Case · ${c.title}`,
            subtitle: `${c.pillar} · ${c.primaryModules.join(', ')}`,
            keywords: `${cid} ${c.shortLabel}`,
            action: { type: 'open-case', caseId: cid },
          };
        });
    return [...STATIC_COMMANDS, ...casesItems, ...this.dynamicItems];
  }

  renderList() {
    const q = this.inputEl.value.trim().toLowerCase();
    const all = this.getAllItems();

    if (!q) {
      // Show top curated mix: Destinations, 5 Cases, 10 Tools
      this.filtered = all.filter((it) =>
        it.group === 'Destinations' || it.group === '5 Failure & Repair Cases' || it.group === '10 Research Tools'
      );
    } else {
      const terms = q.split(/\s+/).filter(Boolean);
      const scored = [];
      for (const it of all) {
        const hay = `${it.title} ${it.subtitle} ${it.keywords || ''}`.toLowerCase();
        if (terms.every((t) => hay.includes(t))) {
          let score = 0;
          if (it.title.toLowerCase().startsWith(q) || it.title.toLowerCase().includes(`[${q}]`)) score += 100;
          if (it.group === 'Destinations' || it.group === '10 Research Tools') score += 30;
          if (it.group === '5 Failure & Repair Cases') score += 25;
          scored.push({ it, score });
        }
      }
      scored.sort((a, b) => b.score - a.score);
      this.filtered = scored.slice(0, 60).map((s) => s.it);
    }

    this.countEl.textContent = `${this.filtered.length} ${this.filtered.length === 1 ? 'item' : 'items'}`;
    if (this.activeIndex >= this.filtered.length) this.activeIndex = 0;

    clearChildren(this.listEl);
    if (this.filtered.length === 0) {
      this.listEl.appendChild(
        h('div', { class: 'ava-cmdk-empty' }, [
          h('p', {}, `No matches for "${this.inputEl.value}".`),
          h('p', { class: 'hint-note' }, 'Try a paper ID (021, A12, B080), module (M1–M10), case (ICU, Horizon), or tool name.'),
        ])
      );
      return;
    }

    let currentGroup = '';
    this.filtered.forEach((item, idx) => {
      if (item.group !== currentGroup) {
        currentGroup = item.group;
        this.listEl.appendChild(h('div', { class: 'ava-cmdk-group' }, currentGroup));
      }
      const isActive = idx === this.activeIndex;
      const row = h(
        'button',
        {
          type: 'button',
          role: 'option',
          'aria-selected': String(isActive),
          class: `ava-cmdk-item ${isActive ? 'is-active' : ''}`,
          onMouseenter: () => {
            this.activeIndex = idx;
            this.syncActiveClasses();
          },
          onClick: () => this.executeItem(item),
        },
        [
          h('div', { class: 'ava-cmdk-item-main' }, [
            h('span', { class: 'ava-cmdk-item-title' }, item.title),
            h('span', { class: 'ava-cmdk-item-sub' }, item.subtitle),
          ]),
          h('span', { class: 'ava-cmdk-enter', 'aria-hidden': 'true' }, '↵'),
        ]
      );
      this.listEl.appendChild(row);
    });
  }

  syncActiveClasses() {
    const btns = this.listEl.querySelectorAll('.ava-cmdk-item');
    btns.forEach((b, idx) => {
      const act = idx === this.activeIndex;
      b.classList.toggle('is-active', act);
      b.setAttribute('aria-selected', String(act));
      if (act) b.scrollIntoView({ block: 'nearest' });
    });
  }

  handleInputKeydown(ev) {
    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      if (this.filtered.length > 0) {
        this.activeIndex = (this.activeIndex + 1) % this.filtered.length;
        this.syncActiveClasses();
      }
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      if (this.filtered.length > 0) {
        this.activeIndex = (this.activeIndex - 1 + this.filtered.length) % this.filtered.length;
        this.syncActiveClasses();
      }
    } else if (ev.key === 'Enter') {
      ev.preventDefault();
      const picked = this.filtered[this.activeIndex];
      if (picked) this.executeItem(picked);
    }
  }

  executeItem(item) {
    this.close();
    if (typeof this.onExecute === 'function') {
      this.onExecute(item.action, item);
    }
  }
}
