import {paperSource} from './paper-links.js';
import {install,renderStudio,helpButton} from './studio.js';
/**
 * Main Application Coordinator for the AVA Interactive Research Companion Website
 * ("Answerability, Validity, and Authority for World Models That Advise").
 *
 * Orchestrates:
 * - Graph-First Entry on the 40,324-node / 100,905-edge / 211-paper 3D Knowledge Graph
 *   (unselected by default, while honoring all legacy & new deep links first)
 * - 7 Primary Destinations: Graph, Architecture, Evidence, Discover, Experiments, Evaluate, Resources
 * - 5 Branching 8-State Failure-and-Repair Cases + Exploded Pillar Layer View
 * - All 10 Research Tools + Custom 2D/3D Chart Builder & Local AI Bundle + Public Dataset v2.0 Hub
 * - Single-WebGL Contextual Graph Drawer ("Locate in graph") with exact prior view/camera/scroll return
 * - Browser-synced `prefers-color-scheme` theme (Auto / Light / Dark) + `⌘K / Ctrl+K` Command Palette
 */

import { SphereRenderer } from './renderer.js';
import { Inspector } from './inspector.js';
import { ControlsManager } from './controls.js';
import { ArchitectureView } from './architecture-view.js';
import { CoverageTour } from './coverage-tour.js';
import { AVADataStore } from './data-store.js';
import {
  h,
  clearChildren,
  copyWithMorph,
  bindSpotlightDelegation,
  runViewTransition,
} from './ui-utils.js?v=ava22';
import { CommandPalette } from './command-palette.js?v=ava22';
import { CasesWorkbenchView } from './cases-view.js?v=ava22';
import { EvidenceToolsView } from './tools-evidence.js?v=ava22';
import { DiscoverToolsView } from './tools-discover.js?v=ava22';
import { ExperimentsToolsView } from './tools-experiments.js?v=ava22';
import { EvaluateAndResourcesView } from './tools-evaluate.js?v=ava22';

const THEME_MODE_KEY = 'ava_theme_mode_v2';

const DESTINATION_SUBTOOLS = {
  architecture: [
    {id:'blueprint',label:'Blueprint'},
    {id:'stories',label:'Run a story'},
    { id: 'cases', label: 'Detailed walkthroughs' },
    { id: 'exploded', label: 'Exploded Pillar Layers' },
  ],
  evidence: [
    {id:'papers',label:'Paper explorer'},
    { id: 'claim-explorer', label: 'Trace a claim · 211 papers' },
    { id: 'paper-comparison', label: 'Compare papers · 211' },
    { id: 'bring-your-own-paper', label: 'Check a PDF' },
  ],
  discover: [
    { id: 'gap-explorer', label: 'Research Gap Explorer' },
    { id: 'sensitivity-analysis', label: 'Sensitivity Analysis' },
    { id:'results',label:'Results' }, { id: 'chart-builder', label: 'Live charts' }, {id:'legacy-chart',label:'More datasets'},
  ],
  experiments: [
    { id: 'break-architecture', label: 'Break the Architecture' },
    { id: 'equation-playground', label: 'Equation Playground' },
    { id: 'reproducibility-lab', label: 'Reproducibility Lab' },
  ],
  evaluate: [
    { id: 'build-world-model', label: 'Build Your Own World Model' },
    { id: 'review-architecture', label: 'Review Your Architecture' },
  ],
  resources: [
    {id:'downloads',label:'Downloads'},
    { id: 'dataset-hub', label: 'Version & checksums' },
  ],
};

class AVAObservatoryApp {
  constructor() {
    this.worker = null;
    this.renderer = null;
    this.webglReady = false;
    this.manifest = null;

    this.selectedIdx = -1;
    this.selectedEdgeId = null;
    this.selectedNodeSummary = null;
    this.paperMetaById = new Map();
    this._pendingEdgeLookupId = null;
    this.hoveredLabelText = '';
    this.selectedLabelText = '';
    this.activePathNodes = [];
    this.reqCounter = 0;
    this.overlayReqCounter = 0;
    this.explainReqSeq = 0;

    // Navigation state
    this.activeDest = 'graph'; // 'graph' | 'architecture' | 'evidence' | 'discover' | 'experiments' | 'evaluate' | 'resources'
    this.activeSubtool = 'graph'; // inside graph: 'graph' | 'tour'; inside other dests: subtool id
    this.workspaceTab = 'graph'; // legacy internal sync ('graph' | 'architecture' | 'tour')
    this.hasInitialDeepLink = this.detectInitialDeepLink();
    this.zenMode = false;
    this._preZenPanels = null;

    // Contextual Graph Drawer state
    this.contextDrawerOpen = false;
    this.returnContext = null;

    // Theme mode ('auto' | 'light' | 'dark')
    this.themeMode = this.loadSavedThemeMode();
    this.theme = this.resolveEffectiveTheme(this.themeMode);

    this.els = {
      graphWorkspace: document.getElementById('graph-workspace'),
      graphBottomBar: document.getElementById('graph-bottom-bar'),
      graphQuickActions: document.getElementById('graph-quick-actions'),
      canvasHome: document.getElementById('graph-canvas-home'),
      canvasHost: document.getElementById('canvas-host'),
      destHost: document.getElementById('ava-destination-host'),
      destSubbar: document.getElementById('dest-subbar'),
      destToolIndex: document.getElementById('dest-tool-index'),
      destSubbarRight: document.getElementById('dest-subbar-right'),
      destScrollCanvas: document.getElementById('dest-scroll-canvas'),
      instrumentIsland: document.getElementById('instrument-island'),
      overlay: document.getElementById('state-overlay'),
      spinner: document.getElementById('state-spinner'),
      stateTitle: document.getElementById('state-title'),
      stateMsg: document.getElementById('state-message'),
      stateProgress: document.getElementById('state-progress'),
      stateActions: document.getElementById('state-actions'),
      loadingPill: document.getElementById('loading-pill'),
      snapshotMeta: document.getElementById('snapshot-meta'),
      headerCounts: document.getElementById('header-counts'),
      visibleCounts: document.getElementById('visible-counts'),
      hoverLabel: document.getElementById('hover-label'),
      selectedLabel: document.getElementById('selected-label'),
      a11yStatus: document.getElementById('a11y-status'),
      btnZen: document.getElementById('btn-zen-globe'),
      btnResetLayout: document.getElementById('btn-reset-layout'),
      btnCopyPermalink: document.getElementById('btn-copy-permalink'),
      zenRestoreBar: document.getElementById('zen-restore-bar'),
      zenContextChip: document.getElementById('zen-context-chip'),
      btnZenExit: document.getElementById('btn-zen-exit'),
      btnZenReset: document.getElementById('btn-zen-reset'),
      // Contextual Graph Drawer elements
      contextBackdrop: document.getElementById('context-graph-backdrop'),
      contextDrawer: document.getElementById('context-graph-drawer'),
      contextTitle: document.getElementById('context-drawer-title'),
      contextWhy: document.getElementById('context-drawer-why'),
      contextUnmapped: document.getElementById('context-drawer-unmapped'),
      contextMount: document.getElementById('context-graph-mount'),
      btnCloseContext: document.getElementById('btn-close-context-drawer'),
      btnContextReturn: document.getElementById('btn-context-return'),
      btnContextFull: document.getElementById('btn-context-open-full'),
    };

    this.applyThemeMode(this.themeMode, false);
    this.bindSystemColorSchemeListener();
    bindSpotlightDelegation(document);

    // Sub-modules for Graph, Inspector, Architecture Blueprint & Coverage Tour
    this.inspector = new Inspector({
      onSelectNode: (idx) => this.selectNode(idx, true),
      onSelectNodeById: (id) => this.selectNodeById(id),
      onSelectEdge: (edgeIdx) => this.selectEdge(edgeIdx),
      onOpenPdf: (paperId, pageNum) => this.controls.openPdfModal(paperId, pageNum, this.manifest),
      onCopyCitation: (fmt, info, btn) => this.copyCitation(fmt, info, btn),
      onCopyPermalink: (btn) => {
        const url = this.buildPermalink();
        copyWithMorph(url, btn, { toastMessage: 'Shareable link copied to clipboard', onAnnounce: (m) => this.announce(m) });
      },
      onFocusPositions: (positions) => {
        if (this.webglReady) this.renderer.focusOnPositions(positions);
      },
      onBackToComponent: () => this.showArchEvidenceInspector(),
      onJumpToComponent: (compId) => {
        this.navigateTo('architecture', 'blueprint', { comp: compId });
      },
    });

    this.controls = new ControlsManager({
      onFilterChange: (state) => this.applyFilters(state),
      onSearch: (q) => this.worker && this.worker.postMessage({ type: 'search', query: q, limit: 40 }),
      onSelectSearchResult: (item) => {
        if (this.activeDest !== 'graph') this.navigateTo('graph', 'graph');
        if (item.kind === 'edge') {
          this.selectEdge(item.edgeIdx, true);
        } else {
          this.selectNode(item.idx, true);
          if (!item.isVisible) {
            this.applyFilters(this.controls.getFilterState());
          }
        }
      },
      onSelectNode: (idx) => this.selectNode(idx, true),
      onSelectEdge: (edgeIdx) => this.selectEdge(edgeIdx),
      onEdgeOpacity: (v) => this.renderer && this.renderer.setEdgeOpacity(v),
      onNodeSize: (v) => this.renderer && this.renderer.setNodeSizeScale(v),
      onAutoRotate: (v) => this.renderer && this.renderer.setAutoRotate(v),
      onClearCache: () => this.worker && this.worker.postMessage({ type: 'clearCache' }),
      onResetCamera: () => this.renderer && this.renderer.resetCamera(),
      onFocusSelected: () => {
        if (this.renderer && this.selectedIdx >= 0) this.renderer.focusOnNode(this.selectedIdx);
      },
      onClearSelection: () => this.clearSelection(),
      onSetPathSlot: (slot) => {
        if (this.selectedNodeSummary) this.controls.setPathSlot(slot, this.selectedNodeSummary);
      },
      onFindPath: (a, b) => this.worker && this.worker.postMessage({ type: 'findPath', startIdx: a, endIdx: b }),
      onClearPath: () => {
        this.activePathNodes = [];
        if (this.renderer) this.renderer.setSelectionHighlight(this.selectedIdx, [], []);
      },
      onExportPng: () => this.exportPng(),
      onExportJson: () => this.worker && this.worker.postMessage({ type: 'exportSubgraph', selectedIdx: this.selectedIdx }),
      getCameraState: () => (this.renderer ? this.renderer.getCameraState() : null),
      setCameraState: (s) => this.renderer && this.renderer.setCameraState(s),
      onRequestTablePage: (tab, page, pageSize) => {
        if (this.worker) this.worker.postMessage({ type: 'getTablePage', tab, page, pageSize });
      },
      onPanelToggle: () => {
        if (this.zenMode) this.setZenMode(false);
        this.scheduleRendererResize();
      },
      onPanelResizeEnd: () => {
        if (this.renderer && this.webglReady) this.renderer.resize();
      },
      onToggleZen: () => this.setZenMode(!this.zenMode),
    });

    this.archView = new ArchitectureView({
      onResolveComponent: (payload) => {
        if (this.worker) this.worker.postMessage({ type: 'resolveArchitecture', ...payload });
      },
      onApplyOverlay: (overlay) => {
        if (!this.webglReady) return false;
        this.renderer.setOverlay(overlay);
        return true;
      },
      onClearOverlay: () => {
        if (this.webglReady) this.renderer.clearOverlay();
      },
      onFocusPositions: (positions) => {
        if (this.webglReady) this.renderer.focusOnPositions(positions);
      },
      onSelectNodeById: (id) => {
        this.showEntityInspectorInArch();
        this.selectNodeById(id);
      },
      onShowInGraph: () => {
        const canvas = document.getElementById('canvas-host');
        if (canvas) canvas.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      },
      onLayoutResize: () => this.scheduleRendererResize(),
      onRequestFullGlobe: (enabled) => this.setZenMode(enabled),
      onAnnounce: (msg) => this.announce(msg),
      onCopyText: (text, btn, okLbl, msg) => copyWithMorph(text, btn, { copiedLabel: okLbl, toastMessage: msg, onAnnounce: (m) => this.announce(m) }),
      onCopyCitation: (fmt, info, btn) => this.copyCitation(fmt, info, btn),
      onOpenModal: (id, trigger) => this.controls.openModal(id, trigger),
      onDownloadJson: (obj, filename) => this.downloadJson(obj, filename),
      onCopyComponentLink: (compId, btn) => {
        const params = new URLSearchParams({ tab: 'architecture', comp: compId });
        const url = `${window.location.origin}${window.location.pathname}#${params.toString()}`;
        copyWithMorph(url, btn, { toastMessage: `Copied link to component ${compId}`, onAnnounce: (m) => this.announce(m) });
      },
      onComponentPinned: (comp) => {
        if (comp && this.workspaceTab === 'architecture') {
          this.showArchEvidenceInspector(false);
          this.setPanelCollapsed('left', true);
          this.setPanelCollapsed('right', false);
        }
      },
    });

    this.tour = new CoverageTour({
      onRequestBatch: (payload) => {
        if (this.worker) this.worker.postMessage({ type: 'getCoverageBatch', ...payload });
      },
      onRequestFullStats: () => {
        if (this.worker) this.worker.postMessage({ type: 'getFullCoverageStats' });
      },
      onRequestAllCoverage: (payload) => {
        if (this.worker) this.worker.postMessage({ type: 'getAllCoverageGeometry', ...payload });
      },
      onApplyOverlay: (overlay) => {
        if (!this.webglReady) return false;
        this.renderer.setOverlay(overlay);
        return true;
      },
      onClearOverlay: () => {
        if (this.webglReady) this.renderer.clearOverlay();
      },
      onFocusPositions: (positions) => {
        if (this.webglReady) this.renderer.focusOnPositions(positions);
      },
      onSelectNode: (idx) => this.selectNode(idx, true),
      onSelectEdge: (edgeIdx) => this.selectEdge(edgeIdx, true),
      onDownloadJson: (obj, filename) => this.downloadJson(obj, filename),
      onAnnounce: (msg) => this.announce(msg),
    });

    // Instantiate Research Companion Tool Views
    const locateHandler = (req) => this.openContextualGraphDrawer(req);

    this.casesView = new CasesWorkbenchView({
      onLocateInGraph: locateHandler,
      onNavigateTool: (dest, sub, extra) => this.navigateTo(dest, sub, extra),
      onOpenEnlargedDiagram: (trigger) => this.controls.openModal('modal-arch-figure', trigger),
      onStateUrlSync: (caseParams) => {
        if (this.activeDest === 'architecture' && this.activeSubtool === 'cases') {
          this.writeUrlHash({ dest: 'architecture', sub: 'cases', ...caseParams });
        }
      },
      onAnnounce: (m) => this.announce(m),
    });

    this.evidenceTools = new EvidenceToolsView({
      onLocateInGraph: locateHandler,
      onOpenPaperModal: (pid, pg) => this.controls.openPdfModal(pid, pg, this.manifest),
      onAnnounce: (m) => this.announce(m),
    });

    this.discoverTools = new DiscoverToolsView({
      onLocateInGraph: locateHandler,
      onAnnounce: (m) => this.announce(m),
    });

    this.experimentsTools = new ExperimentsToolsView({
      onLocateInGraph: locateHandler,
      onNavigateCase: (caseId) => this.navigateTo('architecture', 'cases', { story: caseId }),
      onAnnounce: (m) => this.announce(m),
    });

    this.evaluateTools = new EvaluateAndResourcesView({
      onLocateInGraph: locateHandler,
      onSwitchEvaluateSubtool: (sub) => this.navigateTo('evaluate', sub),
      onAnnounce: (m) => this.announce(m),
    });

    this.cmdPalette = new CommandPalette({
      onExecute: (action) => this.handlePaletteAction(action),
    });

    this.bindNavigationAndControls();
  }

  detectInitialDeepLink() {
    const rawHash = (window.location.hash || '').replace(/^#/, '');
    const rawSearch = (window.location.search || '').replace(/^\?/, '');
    return Boolean(rawHash || rawSearch);
  }

  // =========================================================================
  // Theme Management (`prefers-color-scheme` Auto + Light + Dark)
  // =========================================================================

  loadSavedThemeMode() {
    try {
      const saved = localStorage.getItem(THEME_MODE_KEY);
      if (saved === 'auto' || saved === 'light' || saved === 'dark') return saved;
    } catch { /* ignore */ }
    return 'auto';
  }

  resolveEffectiveTheme(mode) {
    if (mode === 'light' || mode === 'dark') return mode;
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    return prefersDark ? 'dark' : 'light';
  }

  bindSystemColorSchemeListener() {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq || typeof mq.addEventListener !== 'function') return;
    mq.addEventListener('change', () => {
      if (this.themeMode === 'auto') {
        this.applyThemeMode('auto', true);
      }
    });
  }

  applyThemeMode(mode, announceChange = true) {
    this.themeMode = ['auto', 'light', 'dark'].includes(mode) ? mode : 'auto';
    this.theme = this.resolveEffectiveTheme(this.themeMode);
    document.documentElement.setAttribute('data-theme', this.theme);
    document.documentElement.setAttribute('data-theme-mode', this.themeMode);

    try {
      localStorage.setItem(THEME_MODE_KEY, this.themeMode);
    } catch { /* ignore */ }

    document.querySelectorAll('[data-theme-choice]').forEach((btn) => {
      const act = btn.dataset.themeChoice === this.themeMode;
      btn.classList.toggle('active', act);
      btn.setAttribute('aria-pressed', String(act));
    });

    if (this.renderer && this.webglReady) {
      this.renderer.setTheme(this.theme);
    }
    // Re-render 3D canvas chart if currently visible so dark/light background syncs
    if (this.activeDest === 'discover' && this.activeSubtool === 'legacy-chart') {
      this.discoverTools.renderChartBuilder(this.els.destScrollCanvas);
    }
    if (announceChange) {
      this.announce(`Theme set to ${this.themeMode} (${this.theme}).`);
    }
  }

  announce(message) {
    if (!this.els.a11yStatus || !message) return;
    this.els.a11yStatus.textContent = '';
    requestAnimationFrame(() => {
      if (this.els.a11yStatus) this.els.a11yStatus.textContent = message;
    });
  }

  // =========================================================================
  // 7-Destination Routing, Viewport Reclamation & Offscreen WebGL Pause
  // =========================================================================

  navigateTo(dest, subtool = null, extraParams = {}) {
    const validDest = ['graph', 'architecture', 'evidence', 'discover', 'experiments', 'evaluate', 'resources'].includes(dest)
      ? dest
      : 'graph';

    let resolvedSub = subtool;
    if (validDest === 'graph') {
      resolvedSub = subtool === 'tour' ? 'tour' : 'graph';
    } else if (!resolvedSub) {
      resolvedSub = DESTINATION_SUBTOOLS[validDest]?.[0]?.id || 'default';
    }

    // Close contextual graph drawer if open
    if (this.contextDrawerOpen) {
      this.closeContextualGraphDrawer(false);
    }

    runViewTransition(() => {
      this.activeDest = validDest;
      document.querySelectorAll('[data-quick]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.quick===resolvedSub));
      this.activeSubtool = resolvedSub;

      // Update top 7-destination tab buttons
      document.querySelectorAll('.dest-nav-btn').forEach((btn) => {
        const act = btn.dataset.dest === validDest;
        btn.classList.toggle('active', act);
        btn.setAttribute('aria-selected', String(act));
      });

      const usesSplitGraphSurface =
        validDest === 'graph' || (validDest === 'architecture' && resolvedSub === 'blueprint');

      if (usesSplitGraphSurface) {
        this.els.destHost.classList.add('hidden');
        this.els.graphWorkspace.classList.remove('hidden');
        this.els.graphBottomBar.classList.remove('hidden');
        this.els.graphQuickActions.classList.remove('hidden');

        if (this.renderer && this.webglReady) {
          this.renderer.setPaused(false);
        }

        if (validDest === 'architecture' && resolvedSub === 'blueprint') {
          this.setWorkspaceTab('architecture');
          if (extraParams.comp) {
            this.archView.pinComponentWhenReady(extraParams.comp);
          }
          this.updateIslandStatus('Architecture Blueprint · 15 components & 270 KG evidence paths');
        } else if (resolvedSub === 'tour') {
          this.setWorkspaceTab('tour');
          this.updateIslandStatus('100% Graph Coverage Tour · 81 node + 202 edge batches');
        } else {
          this.setWorkspaceTab('graph');
          this.updateIslandStatus('KG Ready · 95 analyzed / 211 papers');
        }
        this.scheduleRendererResize();
      } else {
        // Reclaim 100% of viewport for full-canvas research tools & pause offscreen WebGL!
        if (this.workspaceTab === 'architecture') this.archView.close();
        if (this.workspaceTab === 'tour') this.tour.close();
        this.workspaceTab = 'reclaimed';

        this.els.graphWorkspace.classList.add('hidden');
        this.els.graphBottomBar.classList.add('hidden');
        this.els.graphQuickActions.classList.add('hidden');
        this.els.destHost.classList.remove('hidden');

        if (this.renderer && this.webglReady && !this.contextDrawerOpen) {
          this.renderer.setPaused(true);
        }

        this.renderDestinationSubbar(validDest, resolvedSub);
        this.renderActiveSubtool(validDest, resolvedSub, extraParams);
      }
    });

    // Update URL hash cleanly without scrolling jump
    if (!(validDest === 'architecture' && resolvedSub === 'cases')) {
      const hashObj = { dest: validDest };
      if (resolvedSub && resolvedSub !== 'graph') hashObj.sub = resolvedSub;
      if(resolvedSub==='papers'&&extraParams.subset)hashObj.subset=extraParams.subset;
      if(['results','chart-builder'].includes(resolvedSub)&&extraParams.view)hashObj.view=extraParams.view;
      if (extraParams.episode) hashObj.episode=extraParams.episode;
      if (extraParams.comp) hashObj.comp = extraParams.comp;
      this.writeUrlHash(hashObj);
    }
  }

  writeUrlHash(paramsObj) {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(paramsObj)) {
      if (v !== null && v !== undefined && v !== '') sp.set(k, String(v));
    }
    const nextHash = `#${sp.toString()}`;
    if (window.location.hash !== nextHash) {
      history.replaceState(null, '', `${window.location.pathname}${window.location.search}${nextHash}`);
    }
  }

  updateIslandStatus(text, isLoading = false) {
    if (!this.els.loadingPill || !this.els.instrumentIsland) return;
    this.els.loadingPill.textContent = text;
    this.els.instrumentIsland.classList.toggle('is-loading', isLoading);
  }

  renderDestinationSubbar(dest, activeSub) {
    clearChildren(this.els.destToolIndex);
    clearChildren(this.els.destSubbarRight);

    const list = DESTINATION_SUBTOOLS[dest] || [];
    for (const item of list) {
      const isAct = item.id === activeSub;
      this.els.destToolIndex.appendChild(
        h(
          'button',
          {
            type: 'button',
            role: 'tab',
            'aria-selected': String(isAct),
            class: `tool-index-btn ${isAct ? 'active' : ''}`,
            onClick: () => this.navigateTo(dest, item.id),
          },
          item.label
        )
      );
    }

    const current=list.find(x=>x.id===activeSub);
    if(current)this.els.destSubbarRight.append(helpButton(activeSub,current.label));
    this.els.destSubbarRight.appendChild(
      h(
        'button',
        {
          type: 'button',
          class: 'btn btn-xs btn-locate-graph',
          onClick: (e) =>
            this.openContextualGraphDrawer({
              targetId: 'M7',
              reason: 'Contextual 3D Knowledge Graph drawer — inspect any paper or module without losing your active tool state.',
              triggerEl: e.currentTarget,
            }),
        },
        '◎ Open Graph Drawer'
      )
    );
  }

  async renderActiveSubtool(dest, sub, extra = {}) {
    const host = this.els.destScrollCanvas;
    host.scrollTop = 0;
    if(['stories','papers','downloads'].includes(sub)){
      this.updateIslandStatus(DESTINATION_SUBTOOLS[dest]?.find(x=>x.id===sub)?.label || sub);
      return renderStudio(host,this,sub,extra);
    }

    if (dest === 'architecture') {
      const [archEv, formulas, trajRows] = await Promise.all([
        AVADataStore.getArchitectureEvidence(),
        AVADataStore.getFormulas(),
        AVADataStore.getTrajectoryRows(),
      ]);
      this.casesView.setData({ archEvidence: archEv, formulasDoc: formulas, trajectoryRows: trajRows });

      if (sub === 'exploded') {
        this.updateIslandStatus('Architecture · Exploded Pillar Layer Anatomy');
        this.casesView.renderExplodedViewInto(host);
      } else {
        if (extra.story) {
          if (extra.cstage) this.casesView.loadFromUrlParams(extra);
          else this.casesView.selectCase(extra.story);
        }
        this.updateIslandStatus(`Failure & Repair Walkthrough · ${this.casesView.state.caseId.toUpperCase()}`);
        this.casesView.renderCasesInto(host);
      }
      return;
    }

    if (dest === 'evidence') {
      if (sub === 'paper-comparison') {
        this.updateIslandStatus('Compare 2–5 of 211 papers');
        await this.evidenceTools.renderPaperComparison(host);
      } else if (sub === 'bring-your-own-paper') {
        this.updateIslandStatus('Bring Your Own Paper (Local Browser PDF Audit)');
        this.evidenceTools.renderBringYourOwnPaper(host);
      } else {
        if (extra.claim) this.evidenceTools.selectClaim(extra.claim);
        this.updateIslandStatus('Trace a claim · 211 papers');
        await this.evidenceTools.renderClaimExplorer(host);
      }
      return;
    }

    if (dest === 'discover') {
      if (sub === 'sensitivity-analysis') {
        this.updateIslandStatus('Live Denominator & Coding-Rule Sensitivity');
        await this.discoverTools.renderSensitivityAnalysis(host);
      } else if (sub === 'results'||sub==='chart-builder') {
        this.updateIslandStatus(sub==='results'?'Paper results':'Chart builder');
        const module=await import('./results.js');
        if(this.activeSubtool===sub)await module.mount(host,sub,extra);
      } else if (sub === 'legacy-chart') {
        this.updateIslandStatus('Additional chart datasets');
        await this.discoverTools.renderChartBuilder(host);
      } else {
        this.updateIslandStatus('Research Gap Explorer (95 Analyzed / 116 Excluded)');
        await this.discoverTools.renderGapExplorer(host);
      }
      return;
    }

    if (dest === 'experiments') {
      if (sub === 'equation-playground') {
        if (extra.eq) this.experimentsTools.selectEquationById(extra.eq);
        this.updateIslandStatus('Equation Playground (3 Epistemic Depth Tiers)');
        this.experimentsTools.renderEquationPlayground(host);
      } else if (sub === 'reproducibility-lab') {
        this.updateIslandStatus('Reproducibility Lab (600 Paired Rows + Web Worker)');
        await this.experimentsTools.renderReproducibilityLab(host);
      } else {
        this.updateIslandStatus('Break the Architecture (Dual-Circuit Fault Simulator)');
        this.experimentsTools.renderBreakArchitecture(host);
      }
      return;
    }

    if (dest === 'evaluate') {
      if (sub === 'review-architecture') {
        this.updateIslandStatus('Review Your Architecture (Diagnostic Report)');
        this.evaluateTools.renderReviewArchitecture(host);
      } else {
        this.updateIslandStatus('Build Your Own World Model (M1–M10 Contract Checker)');
        this.evaluateTools.renderBuildWorldModel(host);
      }
      return;
    }

    if (dest === 'resources') {
      this.updateIslandStatus('Resources · Public Dataset v2.0.0 & Reconciled Formulas');
      await this.evaluateTools.renderResourcesHub(host);
    }
  }

  // =========================================================================
  // Single-WebGL Contextual Graph Drawer ("Locate in graph" + Exact Return)
  // =========================================================================

  openContextualGraphDrawer({ targetId, reason = '', manuscriptSection = '', fallbackModuleIds = [], triggerEl = null }) {
    // If already on full Graph view and target exists, focus directly on the main sphere
    if (this.activeDest === 'graph' && targetId) {
      this.resolveAndSelectGraphEntity(targetId);
      return;
    }

    if (!this.contextDrawerOpen) {
      this.returnContext = {
        dest: this.activeDest,
        subtool: this.activeSubtool,
        scrollTop: this.els.destScrollCanvas?.scrollTop || 0,
        savedCamera: this.renderer && this.webglReady ? this.renderer.getCameraState() : null,
        triggerEl: triggerEl || document.activeElement,
      };
    }

    this.contextDrawerOpen = true;
    this.els.contextBackdrop.classList.remove('hidden');
    this.els.contextDrawer.classList.remove('hidden');

    const returnLabel = DESTINATION_SUBTOOLS[this.activeDest]?.find((s) => s.id === this.activeSubtool)?.label || this.activeDest;
    this.els.btnContextReturn.textContent = `← Return to ${returnLabel.split('·')[1]?.trim() || returnLabel}`;

    // Reparent the single WebGL `#canvas-host` into `#context-graph-mount`!
    if (this.els.canvasHost && this.els.contextMount && this.els.canvasHost.parentElement !== this.els.contextMount) {
      this.els.contextMount.appendChild(this.els.canvasHost);
    }
    if (this.renderer && this.webglReady) {
      this.renderer.setPaused(false);
      this.scheduleRendererResize();
    }

    clearChildren(this.els.contextUnmapped);

    if (!targetId) {
      // Honest handling when a theoretical construct (e.g. trace property phi_1..phi_11) has no empirical KG node
      this.els.contextTitle.textContent = `Specification Construct (${manuscriptSection || 'AVA-v10'})`;
      this.els.contextWhy.textContent = reason || 'Proposed AVA trace invariant — no empirical node exists in the 211-paper KG.';
      this.els.contextUnmapped.classList.remove('hidden');
      this.els.contextUnmapped.appendChild(
        h('div', {}, [
          h('strong', { style: 'display:block;margin-bottom:4px;' }, 'Honest Provenance Notice (No Invented Edges)'),
          h('p', { style: 'margin:0 0 8px;font-size:12px;' },
            `This item is a normative specification requirement in AVA-v10 (${manuscriptSection || 'sec:app_governance'}), not an extracted entity from published papers. You can inspect its constrained architecture slot(s) below:`
          ),
          h(
            'div',
            { style: 'display:flex;gap:6px;flex-wrap:wrap;' },
            (fallbackModuleIds.length ? fallbackModuleIds : ['M9', 'M10']).map((mId) =>
              h(
                'button',
                {
                  type: 'button',
                  class: 'btn btn-xs btn-accent',
                  onClick: () => {
                    this.els.contextTitle.textContent = `Module Slot ${mId} Precedents`;
                    this.resolveAndSelectGraphEntity(mId);
                  },
                },
                `Focus ${mId} Precedents`
              )
            )
          ),
        ])
      );
      if (fallbackModuleIds[0]) this.resolveAndSelectGraphEntity(fallbackModuleIds[0]);
    } else {
      this.els.contextUnmapped.classList.add('hidden');
      this.els.contextTitle.textContent = `Graph Neighborhood: ${targetId}`;
      this.els.contextWhy.textContent = reason || `Showing empirical neighborhood and relationships for ${targetId} in the 40,324-node knowledge graph.`;
      this.resolveAndSelectGraphEntity(targetId);
    }

    requestAnimationFrame(() => this.els.btnContextReturn.focus());
  }

  resolveAndSelectGraphEntity(targetId) {
    if (!this.worker || !targetId) return;
    // Normalize bare 3-digit / A / B paper IDs to `paper:<id>`
    let lookupId = String(targetId);
    if (/^(?:\d{3}|A\d{2}|B\d{3})$/.test(lookupId)) {
      lookupId = `paper:${lookupId}`;
    }
    this.selectNodeById(lookupId);
  }

  closeContextualGraphDrawer(restoreCameraAndFocus = true) {
    if (!this.contextDrawerOpen) return;
    this.contextDrawerOpen = false;
    this.els.contextBackdrop.classList.add('hidden');
    this.els.contextDrawer.classList.add('hidden');

    // Reparent `#canvas-host` back to `#graph-canvas-home`
    if (this.els.canvasHost && this.els.canvasHome && this.els.canvasHost.parentElement !== this.els.canvasHome) {
      this.els.canvasHome.appendChild(this.els.canvasHost);
    }

    const ctx = this.returnContext;
    this.returnContext = null;

    const onGraphSurface =
      this.activeDest === 'graph' || (this.activeDest === 'architecture' && this.activeSubtool === 'blueprint');

    if (this.renderer && this.webglReady) {
      if (restoreCameraAndFocus && ctx?.savedCamera) {
        this.renderer.setCameraState(ctx.savedCamera);
      }
      if (onGraphSurface) {
        this.renderer.setPaused(false);
        this.scheduleRendererResize();
      } else {
        this.renderer.setPaused(true);
      }
    }

    if (restoreCameraAndFocus && ctx) {
      if (this.els.destScrollCanvas && typeof ctx.scrollTop === 'number') {
        this.els.destScrollCanvas.scrollTop = ctx.scrollTop;
      }
      if (ctx.triggerEl && typeof ctx.triggerEl.focus === 'function') {
        ctx.triggerEl.focus();
      }
    }
  }

  // =========================================================================
  // Command Palette (`⌘K`) & UI Event Bindings
  // =========================================================================

  handlePaletteAction(action) {
    if (!action) return;
    if (action.type === 'navigate') {
      this.navigateTo(action.dest, action.subtool || null,action.params||{});
    } else if (action.type === 'open-case') {
      this.navigateTo('architecture', 'stories', { episode: action.caseId });
    } else if (action.type === 'open-claim') {
      this.navigateTo('evidence', 'claim-explorer', { claim: action.claimId });
    } else if (action.type === 'open-equation') {
      this.navigateTo('experiments', 'equation-playground', { eq: action.equationId });
    } else if (action.type === 'locate-graph') {
      if (this.activeDest === 'graph') {
        this.resolveAndSelectGraphEntity(action.targetId);
      } else {
        this.openContextualGraphDrawer({
          targetId: action.targetId,
          reason: `Selected paper [${action.paperId}] from Command Palette.`,
        });
      }
    }
  }

  bindNavigationAndControls() {
    install(this,DESTINATION_SUBTOOLS);
    // Top 7-Destination buttons (Click + Left/Right Arrow WAI-ARIA tablist keyboard nav)
    const destBtns = Array.from(document.querySelectorAll('.dest-nav-btn'));
    destBtns.forEach((btn, idx) => {
      btn.addEventListener('click', () => this.navigateTo(btn.dataset.dest));
      btn.addEventListener('keydown', (ev) => {
        if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
          ev.preventDefault();
          const nextIdx = (idx + (ev.key === 'ArrowRight' ? 1 : -1) + destBtns.length) % destBtns.length;
          destBtns[nextIdx].focus();
          this.navigateTo(destBtns[nextIdx].dataset.dest);
        } else if (ev.key === 'Home') {
          ev.preventDefault();
          destBtns[0].focus();
          this.navigateTo(destBtns[0].dataset.dest);
        } else if (ev.key === 'End') {
          ev.preventDefault();
          destBtns[destBtns.length - 1].focus();
          this.navigateTo(destBtns[destBtns.length - 1].dataset.dest);
        }
      });
    });

    // 3-Way Theme buttons
    document.querySelectorAll('[data-theme-choice]').forEach((btn) => {
      btn.addEventListener('click', () => this.applyThemeMode(btn.dataset.themeChoice, true));
    });

    // Command Palette button
    document.getElementById('btn-open-cmdk')?.addEventListener('click', (e) => {
      this.cmdPalette.open(e.currentTarget);
    });

    // Graph Sub-tabs & Jump buttons
    document.querySelectorAll('[data-workspace-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const wt = btn.dataset.workspaceTab;
        if (wt === 'architecture') this.navigateTo('architecture', 'blueprint');
        else if (wt === 'tour') this.navigateTo('graph', 'tour');
        else this.navigateTo('graph', 'graph');
      });
    });
    document.getElementById('btn-open-tour-mode')?.addEventListener('click', () => this.navigateTo('graph', 'tour'));
    document.getElementById('btn-jump-exploded')?.addEventListener('click', () => this.navigateTo('architecture', 'exploded'));
    document.getElementById('btn-jump-cases')?.addEventListener('click', () => this.navigateTo('architecture', 'stories'));
    document.getElementById('btn-arch-open-cases')?.addEventListener('click', () => this.navigateTo('architecture', 'stories'));

    // First-screen Right Dock: Mini-Architecture Module Pills, 5 Cases, and 10 Tools
    document.querySelectorAll('[data-mini-mod]').forEach((pill) => {
      pill.addEventListener('click', () => {
        const modId = pill.dataset.miniMod;
        document.querySelectorAll('[data-mini-mod]').forEach((p) => p.classList.toggle('is-pinned', p === pill));
        this.selectNodeById(modId);
      });
    });
    document.getElementById('btn-mini-open-arch')?.addEventListener('click', () => this.navigateTo('architecture', 'blueprint'));
    document.getElementById('btn-mini-open-exploded')?.addEventListener('click', () => this.navigateTo('architecture', 'exploded'));

    document.querySelectorAll('[data-launch-case]').forEach((btn) => {
      btn.addEventListener('click', () => this.navigateTo('architecture', 'stories', { episode: btn.dataset.launchCase }));
    });
    document.querySelectorAll('[data-launch-dest]').forEach((btn) => {
      btn.addEventListener('click', () => this.navigateTo(btn.dataset.launchDest, btn.dataset.launchSub));
    });

    // Contextual Graph Drawer buttons & Escape dismissal
    this.els.btnCloseContext?.addEventListener('click', () => this.closeContextualGraphDrawer(true));
    this.els.btnContextReturn?.addEventListener('click', () => this.closeContextualGraphDrawer(true));
    this.els.contextBackdrop?.addEventListener('click', () => this.closeContextualGraphDrawer(true));
    this.els.btnContextFull?.addEventListener('click', () => {
      this.closeContextualGraphDrawer(false);
      this.navigateTo('graph', 'graph');
    });
    window.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && this.contextDrawerOpen) {
        ev.preventDefault();
        this.closeContextualGraphDrawer(true);
      }
    });

    // Global toolbar controls (Full Globe, Reset, Copy Permalink)
    const sideGraph = document.getElementById('expand-side-graph');
    sideGraph.addEventListener('click', () => {
      this.setZenMode(true);
      this.els.btnZenExit?.focus();
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && this.zenMode && this.workspaceTab === 'architecture'
          && !document.querySelector('[role="dialog"]:not(.hidden):not([hidden])')) {
        event.preventDefault();
        event.stopPropagation();
        this.setZenMode(false);
      }
    }, true);
    this.els.btnZen?.addEventListener('click', () => this.setZenMode(!this.zenMode));
    this.els.btnZenExit?.addEventListener('click', () => this.setZenMode(false));
    this.els.btnResetLayout?.addEventListener('click', () => this.resetLayout());
    this.els.btnZenReset?.addEventListener('click', () => this.resetLayout());
    this.els.btnCopyPermalink?.addEventListener('click', () => {
      const url = this.buildPermalink();
      copyWithMorph(url, this.els.btnCopyPermalink, {
        toastMessage: 'Copied shareable deep link',
        onAnnounce: (m) => this.announce(m),
      });
    });
    document.getElementById('btn-insp-permalink')?.addEventListener('click', (e) => {
      const url = this.buildPermalink();
      copyWithMorph(url, e.currentTarget, {
        toastMessage: 'Copied entity permalink',
        onAnnounce: (m) => this.announce(m),
      });
    });
    document.getElementById('btn-arch-back')?.addEventListener('click', () => this.showArchEvidenceInspector());

    window.addEventListener('hashchange', () => {
      if (this.manifest) this.restoreRouteFromLocation();
    });
  }

  // =========================================================================
  // Deep-Link Routing (Supports Legacy `#tab=...`, `?view=...&story=...`, and `#dest=...`)
  // =========================================================================

  restoreRouteFromLocation() {
    const hashParams = new URLSearchParams((window.location.hash || '').replace(/^#/, ''));
    const queryParams = new URLSearchParams((window.location.search || '').replace(/^\?/, ''));
    const getParam = (k) => hashParams.get(k) || queryParams.get(k);

    const dest = getParam('dest');
    const sub = getParam('sub');
    const legacyTab = getParam('tab') || getParam('view');
    const comp = getParam('comp');
    const story = getParam('story');
    const nodeId = getParam('node');
    const edgeId = getParam('edge');
    const phase = getParam('phase');
    const batch = getParam('batch');

    if (story && (!dest || dest === 'architecture')) {
      const storyObj = Object.fromEntries([...queryParams.entries(), ...hashParams.entries()]);
      this.navigateTo('architecture', 'cases', storyObj);
      return;
    }

    if (dest) {
      const extra = Object.fromEntries([...queryParams.entries(), ...hashParams.entries()]);
      this.navigateTo(dest, sub || null, extra);
      if (dest === 'graph' && nodeId) this.selectNodeById(nodeId);
      return;
    }

    if (legacyTab === 'architecture' || comp) {
      this.navigateTo('architecture', 'blueprint', { comp });
    } else if (legacyTab === 'tour') {
      if (phase || batch) this.tour.jumpTo(phase || 'nodes', Number(batch) || 1);
      this.navigateTo('graph', 'tour');
    } else if (legacyTab === 'graph' || nodeId || edgeId) {
      this.navigateTo('graph', 'graph');
    }

    if (nodeId) {
      this.selectNodeById(nodeId);
    } else if (edgeId && this.worker) {
      this._pendingEdgeLookupId = edgeId;
      this.worker.postMessage({ type: 'search', query: edgeId, limit: 10 });
    }
  }

  buildPermalink() {
    if (this.activeDest !== 'graph' && !(this.activeDest === 'architecture' && this.activeSubtool === 'blueprint')) {
      return window.location.href;
    }
    const params = new URLSearchParams();
    if (this.workspaceTab === 'architecture') {
      params.set('tab', 'architecture');
      if (this.archView?.pinnedId) params.set('comp', this.archView.pinnedId);
    } else if (this.workspaceTab === 'tour' && this.tour) {
      params.set('tab', 'tour');
      params.set('phase', this.tour.phase);
      params.set('batch', String(this.tour.batchIndex + 1));
    } else {
      params.set('dest', 'graph');
      if (this.selectedNodeSummary?.id) params.set('node', this.selectedNodeSummary.id);
      else if (this.selectedEdgeId) params.set('edge', this.selectedEdgeId);
    }
    return `${window.location.origin}${window.location.pathname}#${params.toString()}`;
  }

  // =========================================================================
  // Preserved 3D Sphere, Worker, Architecture Split & Inspector Lifecycle
  // =========================================================================

  scheduleRendererResize() {
    if (!this.renderer || !this.webglReady) return;
    this.renderer.resize();
    requestAnimationFrame(() => this.renderer && this.renderer.resize());
    setTimeout(() => this.renderer && this.renderer.resize(), 220);
  }

  setPanelCollapsed(side, collapsed) {
    const panel = document.getElementById(side === 'left' ? 'left-panel' : 'right-panel');
    const btn = document.getElementById(side === 'left' ? 'btn-toggle-left' : 'btn-toggle-right');
    if (panel) panel.classList.toggle('collapsed', collapsed);
    if (btn) btn.setAttribute('aria-expanded', String(!collapsed));
  }

  setZenMode(enabled) {
    const next = Boolean(enabled);
    if (this.zenMode === next) return;
    this.zenMode = next;

    const leftPanel = document.getElementById('left-panel');
    const rightPanel = document.getElementById('right-panel');
    const archPane = document.getElementById('arch-pane');
    const archSplitter = document.getElementById('arch-splitter');
    const tourPane = document.getElementById('tour-pane');

    if (next) {
      this._preZenPanels = {
        leftCollapsed: leftPanel ? leftPanel.classList.contains('collapsed') : false,
        rightCollapsed: rightPanel ? rightPanel.classList.contains('collapsed') : false,
      };
      this.setPanelCollapsed('left', true);
      this.setPanelCollapsed('right', true);
      archPane?.classList.add('hidden');
      archSplitter?.classList.add('hidden');
      tourPane?.classList.add('hidden');
      this.els.zenRestoreBar?.classList.remove('hidden');
      this.announce('Full Globe mode enabled.');
    } else {
      const prev = this._preZenPanels || { leftCollapsed: false, rightCollapsed: false };
      this.setPanelCollapsed('left', prev.leftCollapsed);
      this.setPanelCollapsed('right', prev.rightCollapsed);
      if (this.workspaceTab === 'architecture') {
        archPane?.classList.remove('hidden');
        archSplitter?.classList.remove('hidden');
      }
      if (this.workspaceTab === 'tour') tourPane?.classList.remove('hidden');
      this.els.zenRestoreBar?.classList.add('hidden');
      if (this.workspaceTab === 'architecture' && archPane?.classList.contains('layout-diagram')) {
        document.getElementById('expand-side-graph')?.focus();
      }
      this.announce('Panels restored.');
    }
    this.els.btnZen?.setAttribute('aria-pressed', String(next));
    this.scheduleRendererResize();
  }

  resetLayout() {
    this.zenMode = false;
    this.els.btnZen?.setAttribute('aria-pressed', 'false');
    this.els.zenRestoreBar?.classList.add('hidden');

    const isMobile = window.matchMedia('(max-width: 1100px)').matches;
    if (isMobile) {
      this.setPanelCollapsed('left', true);
      this.setPanelCollapsed('right', true);
    } else if (this.workspaceTab === 'architecture') {
      this.setPanelCollapsed('left', true);
      this.setPanelCollapsed('right', false);
    } else {
      this.setPanelCollapsed('left', false);
      this.setPanelCollapsed('right', false);
    }

    document.getElementById('arch-pane')?.classList.toggle('hidden', this.workspaceTab !== 'architecture');
    document.getElementById('arch-splitter')?.classList.toggle('hidden', this.workspaceTab !== 'architecture');
    document.getElementById('tour-pane')?.classList.toggle('hidden', this.workspaceTab !== 'tour');
    if (this.workspaceTab === 'architecture') this.archView.resetLayout();
    if (this.controls.tableMode && this.webglReady) this.controls.setTableMode(false);
    if (this.renderer && this.webglReady) this.renderer.resetCamera();
    this.scheduleRendererResize();
  }

  setWorkspaceTab(tab) {
    if (this.zenMode) this.setZenMode(false);
    if (this.workspaceTab === 'architecture' && tab !== 'architecture') this.archView.close();
    if (this.workspaceTab === 'tour' && tab !== 'tour') this.tour.close();

    this.workspaceTab = tab;
    document.getElementById('app')?.classList.toggle('mode-architecture', tab === 'architecture');

    for (const b of document.querySelectorAll('[data-workspace-tab]')) {
      const act = b.dataset.workspaceTab === tab;
      b.classList.toggle('active', act);
      b.setAttribute('aria-selected', String(act));
    }

    const isMobile = window.matchMedia('(max-width: 1100px)').matches;
    if (tab === 'architecture') {
      this.setPanelCollapsed('left', true);
      this.setPanelCollapsed('right', true);
      this.showArchEvidenceInspector();
      this.archView.open();
      this.archView.setLayoutPreset('diagram');
    } else {
      if (isMobile) {
        this.setPanelCollapsed('left', true);
        this.setPanelCollapsed('right', true);
      } else {
        this.setPanelCollapsed('left', tab === 'tour' && window.innerWidth < 1280);
        this.setPanelCollapsed('right', false);
      }
      document.getElementById('arch-inspector-bar')?.classList.add('hidden');
      document.getElementById('arch-inspector')?.classList.add('hidden');
      document.getElementById('btn-arch-back')?.classList.add('hidden');
      document.getElementById('inspector-header')?.classList.remove('hidden');
      document.getElementById('inspector-tabs')?.classList.remove('hidden');
      document.getElementById('inspector-body')?.classList.remove('hidden');
      if (tab === 'tour') this.tour.open();
    }
    this.scheduleRendererResize();
  }

  showArchEvidenceInspector(restoreOverlay = true) {
    this.explainReqSeq++;
    this.inspector.setArchContext(null);
    document.getElementById('inspector-header')?.classList.add('hidden');
    document.getElementById('inspector-tabs')?.classList.add('hidden');
    document.getElementById('inspector-body')?.classList.add('hidden');
    document.getElementById('arch-inspector-bar')?.classList.add('hidden');
    document.getElementById('btn-arch-back')?.classList.add('hidden');
    document.getElementById('arch-inspector')?.classList.remove('hidden');
    if (restoreOverlay && this.archView?.active) this.archView.applyCurrentOverlay();
  }

  showEntityInspectorInArch() {
    if (this.workspaceTab !== 'architecture') return;
    document.getElementById('arch-inspector')?.classList.add('hidden');
    document.getElementById('arch-inspector-bar')?.classList.remove('hidden');
    document.getElementById('btn-arch-back')?.classList.remove('hidden');
    document.getElementById('inspector-header')?.classList.remove('hidden');
    document.getElementById('inspector-tabs')?.classList.remove('hidden');
    document.getElementById('inspector-body')?.classList.remove('hidden');
  }

  formatCitation(format, info = {}) {
    const pid = info.paperId || 'unknown';
    const meta = this.paperMetaById.get(pid) || {};
    const linkMeta = this.manifest?.paper_links?.[pid] || {};
    const title = info.title || meta.title || `Healthcare World Model Survey Paper ${pid}`;
    const year = info.year || meta.year || 'n.d.';
    const url = info.doiOrUrl || paperSource(pid) || linkMeta.url || '';
    const pageStr = info.page ? `Reviewed PDF p. ${info.page}` : '';
    const snap = this.manifest?.snapshot_hash ? `KG Snapshot #${this.manifest.snapshot_hash}` : '';

    if (format === 'apa') {
      const parts = [`${title} (${year}).`, `[${[`AVA KG Paper ${pid}`, pageStr].filter(Boolean).join(', ')}].`];
      if (url) parts.push(url);
      return parts.join(' ');
    }
    const key = `ava_${String(pid).replace(/[^A-Za-z0-9]/g, '')}_${String(year).replace(/[^0-9]/g, '') || 'nd'}`;
    return [
      `@article{${key},`,
      `  title = {${title}},`,
      `  year = {${year}},`,
      ...(url ? [`  url = {${url}},`] : []),
      `  note = {${[`AVA KG Paper ${pid}`, pageStr, snap].filter(Boolean).join('; ')}}`,
      '}',
    ].join('\n');
  }

  copyCitation(format, info, btnEl) {
    const text = this.formatCitation(format, info);
    copyWithMorph(text, btnEl, {
      copiedLabel: format === 'apa' ? 'APA Copied ✓' : 'BibTeX Copied ✓',
      toastMessage: `Copied ${format.toUpperCase()} citation for paper ${info.paperId || ''}`,
      onAnnounce: (m) => this.announce(m),
    });
  }

  start() {
    if (window.location.protocol === 'file:') {
      this.showError(
        'Local HTTP Server Required',
        'Please serve this directory over HTTP (e.g., python -m http.server 8765) rather than opening index.html via file://.'
      );
      return;
    }

    // Collapse side panels initially on small mobile viewports so 3D graph is immediately visible
    if (window.matchMedia('(max-width: 900px)').matches) {
      this.setPanelCollapsed('left', true);
    }

    const canvas = document.getElementById('sphere-canvas');
    this.renderer = new SphereRenderer(canvas, {
      onSelectNode: (idx) => this.selectNode(idx, false),
      onSelectEdge: (edgeIdx) => this.selectEdge(edgeIdx),
      onHoverNode: (idx) => {
        if (idx >= 0 && this.worker) {
          this.worker.postMessage({ type: 'getLabel', kind: 'hover', idx });
        } else {
          this.hoveredLabelText = '';
          this.els.hoverLabel.classList.add('hidden');
        }
      },
      onProjectLabels: (hIdx, hPos, sIdx, sPos) => this.positionLabels(hIdx, hPos, sIdx, sPos),
    });

    this.webglReady = this.renderer.init();
    if (this.webglReady) {
      this.renderer.setTheme(this.theme);
    } else {
      this.controls.setTableMode(true, 'WebGL unavailable — showing searchable table fallback.');
    }

    // Honor any initial deep link right away (even before worker finishes indexing!)
    if (this.hasInitialDeepLink) {
      this.restoreRouteFromLocation();
    }

    // Asynchronously warm Command Palette dynamic search index (211 papers, 16 claims, 23 equations)
    Promise.all([
      AVADataStore.getPapersCatalog(),
      AVADataStore.getClaimsEvidence(),
      AVADataStore.getFormulas(),
    ])
      .then(([catalog, claimsDoc, formulasDoc]) => {
        this.cmdPalette.registerDynamicCatalog({ catalog, claimsDoc, formulasDoc });
      })
      .catch(() => { /* static commands remain available */ });

    this.initWorker();
  }

  initWorker() {
    this.worker = new Worker('./js/graph-worker.js?v=ava20', { type: 'module' });
    this.worker.onmessage = (ev) => this.handleWorkerMessage(ev.data);
    this.worker.onerror = (err) => {
      this.showError('Graph Worker Error', err.message || 'Failed to start graph indexing worker.');
    };
    this.worker.postMessage({ type: 'init' });
  }

  handleWorkerMessage(msg) {
    if (msg.type === 'progress') {
      this.els.stateProgress.style.width = `${msg.pct}%`;
      this.els.stateMsg.textContent = msg.message;
      this.updateIslandStatus(`${msg.pct}% · ${msg.message}`, true);
      return;
    }

    if (msg.type === 'error') {
      this.showError('Snapshot Load Error', msg.message);
      return;
    }

    if (msg.type === 'ready') {
      this.manifest = msg.manifest;
      this.paperMetaById = new Map((msg.facets?.papers || []).map((p) => [p.id, p]));
      this.inspector.setManifest(this.manifest);
      this.controls.populateFacets(msg.facets, this.manifest);
      this.archView.setManifest(this.manifest);
      this.archView.setOntologyClasses(msg.ontologyClasses || {});
      this.tour.configure({
        snapshotHash: this.manifest.snapshot_hash,
        totalNodes: msg.totalNodes,
        totalEdges: msg.totalEdges,
        webglReady: this.webglReady,
      });

      const snapDate = (this.manifest.snapshot_time_utc || '').replace('T', ' ').replace('Z', ' UTC');
      this.els.snapshotMeta.textContent = `#${(this.manifest.snapshot_hash || '').slice(0, 12)}`;
      this.els.snapshotMeta.title = `Snapshot ${snapDate} · #${this.manifest.snapshot_hash}`;
      const paperLink=(text,subset)=>{
        const a=document.createElement('a');
        a.textContent=text;
        a.href='#dest=evidence&sub=papers&subset='+subset;
        a.style.color='inherit';
        a.onclick=e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();this.navigateTo('evidence','papers',{subset})};
        return a;
      };
      this.els.headerCounts.replaceChildren(paperLink('211 papers','all'),' · ',paperLink('95 graded','assessed'),` · ${msg.totalNodes.toLocaleString()} nodes · ${msg.totalEdges.toLocaleString()} edges`);

      if (this.activeDest === 'graph') {
        this.updateIslandStatus('KG Ready · 95 analyzed / 211 papers', false);
      } else {
        this.els.instrumentIsland?.classList.remove('is-loading');
      }

      if (this.webglReady) {
        this.renderer.setGraphData(msg.positions, msg.colors, msg.sizes);
      }

      this.els.overlay.classList.add('hidden');
      this.applyFilters(this.controls.getFilterState());

      if (this.hasInitialDeepLink) {
        this.restoreRouteFromLocation();
      } else {
        // Default clean entry: leave the full sphere unselected
        if (window.matchMedia('(max-width: 1100px)').matches) {
          this.setPanelCollapsed('left', true);
          this.setPanelCollapsed('right', true);
        }
      }
      return;
    }

    if (msg.type === 'filtered') {
      this.els.visibleCounts.textContent =
        `${msg.visibleNodes.toLocaleString()} / ${msg.totalNodes.toLocaleString()} nodes in view · ${msg.visibleEdges.toLocaleString()} / ${msg.totalEdges.toLocaleString()} edges drawn`;
      if (this.webglReady) {
        if (msg.positions) this.renderer.updatePositions(msg.positions);
        this.renderer.updateVisibilityAndEdges(msg.nodeVis, msg.edgePositions, msg.edgeColors, msg.edgeIndices);
      }
      if (msg.visibleNodes === 0) this.showEmptyFilterState();
      else if (!this.els.overlay.classList.contains('hidden')) this.els.overlay.classList.add('hidden');
      if (this.controls.tableMode) this.controls.requestTablePage();
      return;
    }

    if (msg.type === 'searchResults') {
      if (this._pendingEdgeLookupId && msg.query === this._pendingEdgeLookupId) {
        const targetId = this._pendingEdgeLookupId;
        this._pendingEdgeLookupId = null;
        const match = (msg.results || []).find((r) => r.kind === 'edge' && r.id === targetId);
        if (match) this.selectEdge(match.edgeIdx, true);
        return;
      }
      this.controls.renderSearchResults(msg.query, msg.totalMatches || 0, msg.results || []);
      return;
    }

    if (msg.type === 'nodeDetails') {
      if (!msg.details) return;
      this.selectedEdgeId = null;
      this.selectedIdx = msg.details.idx;
      this.selectedNodeSummary = { idx: msg.details.idx, id: msg.details.node.id, label: msg.details.label };
      this.selectedLabelText = `[${msg.details.node.class_id}] ${msg.details.label}`;
      this.revealSelection();
      this.inspector.showNode(msg.details);
      this.worker.postMessage({ type: 'getNeighbors', idx: msg.details.idx, depth: 1 });
      this.requestArchExplanationIfActive(msg.details.idx, -1);
      if (this._focusPending && this.webglReady) {
        this._focusPending = false;
        this.renderer.focusOnNode(msg.details.idx);
      }
      return;
    }

    if (msg.type === 'edgeDetails') {
      if (!msg.details) return;
      this.selectedEdgeId = msg.details.edge?.id || null;
      this.selectedIdx = -1;
      this.selectedNodeSummary = null;
      this.revealSelection();
      this.inspector.showEdge(msg.details);
      this.requestArchExplanationIfActive(-1, msg.details.edgeIdx);
      return;
    }

    if (msg.type === 'neighbors') {
      if (msg.idx === this.selectedIdx && this.webglReady) {
        this.renderer.setSelectionHighlight(this.selectedIdx, msg.hop1, this.activePathNodes);
      }
      return;
    }

    if (msg.type === 'nodeLabel') {
      if (msg.kind === 'hover') {
        this.hoveredLabelText = msg.label ? `[${msg.class_id}] ${msg.label}` : '';
        if (this.webglReady) this.renderer.updateFloatingLabels();
      }
      return;
    }

    if (msg.type === 'pathResult') {
      this.controls.renderPathResult(msg.result);
      if (msg.result.found) {
        this.activePathNodes = msg.result.nodeIndices || [];
        if (this.webglReady) this.renderer.setSelectionHighlight(this.selectedIdx, [], this.activePathNodes);
      }
      return;
    }

    if (msg.type === 'tablePage') {
      this.controls.renderTablePage(msg.result);
      return;
    }

    if (msg.type === 'subgraphExport') {
      this.downloadJson(msg.data, `ava-kg-subgraph-${this.manifest?.snapshot_hash || 'export'}.json`);
      return;
    }

    if (msg.type === 'cacheCleared') {
      this.updateIslandStatus(msg.ok ? 'Worker cache cleared' : 'Cache clear failed', false);
      return;
    }

    if (msg.type === 'coverageBatch') {
      this.tour.handleBatchResponse(msg);
      return;
    }
    if (msg.type === 'fullCoverageStats') {
      this.tour.handleFullStats(msg);
      return;
    }
    if (msg.type === 'allCoverageGeometry') {
      this.tour.handleAllCoverageGeometry(msg);
      return;
    }
    if (msg.type === 'architectureResolved') {
      this.archView.handleResolvedComponent(msg);
      return;
    }
    if (msg.type === 'entityComponentExplanation') {
      if (msg.requestId !== this.explainReqSeq) return;
      const exp = msg.explanation;
      if (!exp) {
        this.inspector.setArchContext(null);
        return;
      }
      this.inspector.setArchContext({
        componentId: exp.componentId,
        componentLabel: exp.componentLabel,
        status: 'ready',
        explanation: exp,
        bridgeNodePositions: msg.bridgeNodePositions,
      });
      if (this.webglReady && this.workspaceTab === 'architecture' && msg.bridgeNodePositions?.length) {
        const mapped = this.archView?.lastResolved;
        this.renderer.setOverlay({
          nodePositions: msg.bridgeNodePositions,
          edgePositions: msg.bridgeEdgePositions,
          selfLoopPositions: msg.bridgeSelfLoopPositions,
          secondaryNodePositions: this.archView?.showMappedLayer ? (mapped?.allMappedNodePositions || null) : null,
          secondaryEdgePositions: this.archView?.showMappedLayer ? (mapped?.allMappedEdgePositions || null) : null,
          secondarySelfLoopPositions: this.archView?.showMappedLayer ? (mapped?.allMappedSelfLoopPositions || null) : null,
          theme: 'architecture',
          dimBackground: true,
        });
      }
      return;
    }
    if (msg.type === 'overlayGeometry') {
      if (msg.requestId === this.overlayReqCounter && this.webglReady) {
        this.renderer.setOverlay({
          nodePositions: msg.nodePositions,
          edgePositions: msg.edgePositions,
          selfLoopPositions: msg.selfLoopPositions,
          theme: 'selection',
        });
        if (msg.kind === 'focus' && msg.nodePositions?.length) {
          this.renderer.focusOnPositions(msg.nodePositions);
        }
      }
    }
  }

  applyFilters(state) {
    if (!this.worker) return;
    this.worker.postMessage({
      type: 'filter',
      viewMode: state.viewMode,
      hopDepth: state.hopDepth,
      selectedIdx: this.selectedIdx,
      filters: state.filters,
    });
  }

  requestArchExplanationIfActive(nodeIdx, edgeIdx) {
    if (this.workspaceTab !== 'architecture') {
      this.inspector.setArchContext(null);
      return;
    }
    const compId = this.archView?.pinnedId || this.archView?.activeComponentId;
    if (!compId || !this.archView?.data || !this.worker) {
      this.inspector.setArchContext(null);
      return;
    }
    const comp = (this.archView.data.components || []).find((c) => c.id === compId);
    if (!comp) {
      this.inspector.setArchContext(null);
      return;
    }
    const seq = ++this.explainReqSeq;
    this.inspector.setArchContext({
      componentId: comp.id,
      componentLabel: comp.label,
      status: 'loading',
      explanation: null,
    });
    this.worker.postMessage({
      type: 'explainEntityForComponent',
      requestId: seq,
      componentId: comp.id,
      componentLabel: comp.label,
      moduleIds: comp.module_ids || [],
      featureIds: comp.feature_ids || [],
      curatedPaths: comp.evidence_paths || [],
      nodeIdx,
      edgeIdx,
    });
  }

  revealSelection() {
    const overview = document.getElementById('graph-breadth-details');
    if (overview) {
      if (this.restoreOverview == null) this.restoreOverview = overview.open;
      overview.open = false;
    }
    this.setPanelCollapsed('right', false);
    if (this.workspaceTab === 'architecture') this.showEntityInspectorInArch();
    const panel = document.getElementById('right-panel');
    if (panel) panel.scrollTop = 0;
    this.scheduleRendererResize();
  }

  selectNode(idx, focus = false) {
    if (this.workspaceTab === 'architecture') this.showEntityInspectorInArch();
    if (!this.contextDrawerOpen && window.matchMedia('(max-width: 1100px)').matches) {
      this.setPanelCollapsed('left', true);
      this.setPanelCollapsed('right', false);
    }
    this._focusPending = focus;
    this.selectedIdx = idx;
    if (this.worker) {
      this.worker.postMessage({ type: 'getNode', idx, requestId: ++this.reqCounter });
    }
    if (this.controls.viewMode === 'neighborhood' || this.controls.viewMode === 'paper') {
      this.applyFilters(this.controls.getFilterState());
    }
  }

  selectNodeById(id) {
    if (this.workspaceTab === 'architecture') this.showEntityInspectorInArch();
    this._focusPending = true;
    if (this.worker) {
      this.worker.postMessage({ type: 'getNode', id, requestId: ++this.reqCounter });
    }
  }

  selectEdge(edgeIdx, highlightOverlay = false) {
    if (this.workspaceTab === 'architecture') this.showEntityInspectorInArch();
    if (!this.contextDrawerOpen && window.matchMedia('(max-width: 1100px)').matches) {
      this.setPanelCollapsed('left', true);
      this.setPanelCollapsed('right', false);
    }
    if (this.worker) {
      this.worker.postMessage({ type: 'getEdge', edgeIdx, requestId: ++this.reqCounter });
      if (highlightOverlay && this.workspaceTab === 'graph') {
        this.worker.postMessage({
          type: 'getOverlayGeometry',
          edgeIdx,
          kind: 'focus',
          requestId: ++this.overlayReqCounter,
        });
      }
    }
  }

  clearSelection() {
    this.selectedIdx = -1;
    this.selectedEdgeId = null;
    this.selectedNodeSummary = null;
    this.selectedLabelText = '';
    this.activePathNodes = [];
    this.els.selectedLabel.classList.add('hidden');
    this.inspector.clear();
    const overview = document.getElementById('graph-breadth-details');
    if (overview && this.restoreOverview != null) overview.open = this.restoreOverview;
    this.restoreOverview = null;
    if (this.webglReady) {
      this.renderer.setSelectionHighlight(-1, [], []);
      if (this.workspaceTab === 'graph') this.renderer.clearOverlay();
    }
    if (this.controls.viewMode === 'neighborhood') this.controls.setViewMode('full');
  }

  positionLabels(hIdx, hPos, sIdx, sPos) {
    if (hIdx >= 0 && hPos && this.hoveredLabelText && hIdx !== sIdx) {
      this.els.hoverLabel.textContent = this.hoveredLabelText;
      this.els.hoverLabel.style.left = `${hPos.x}px`;
      this.els.hoverLabel.style.top = `${hPos.y}px`;
      this.els.hoverLabel.classList.remove('hidden');
    } else {
      this.els.hoverLabel.classList.add('hidden');
    }

    if (sIdx >= 0 && sPos && this.selectedLabelText) {
      this.els.selectedLabel.textContent = this.selectedLabelText;
      this.els.selectedLabel.style.left = `${sPos.x}px`;
      this.els.selectedLabel.style.top = `${sPos.y}px`;
      this.els.selectedLabel.classList.remove('hidden');
    } else {
      this.els.selectedLabel.classList.add('hidden');
    }
  }

  showEmptyFilterState() {
    this.els.overlay.classList.remove('is-nonblocking');
    this.els.spinner.classList.add('hidden');
    this.els.stateTitle.textContent = 'No Entities Match Current Filters';
    this.els.stateMsg.textContent = 'Adjust or reset your active filters in the left panel to show nodes on the sphere.';
    this.els.stateProgress.parentElement.classList.add('hidden');
    this.els.stateActions.replaceChildren();
    const resetBtn = document.createElement('button');
    resetBtn.className = 'btn btn-accent';
    resetBtn.textContent = 'Reset All Filters';
    resetBtn.addEventListener('click', () => {
      this.els.overlay.classList.add('hidden');
      this.els.overlay.classList.add('is-nonblocking');
      this.controls.resetFilters();
    });
    this.els.stateActions.appendChild(resetBtn);
    this.els.stateActions.classList.remove('hidden');
    this.els.overlay.classList.remove('hidden');
  }

  showError(title, message) {
    this.els.overlay.classList.remove('is-nonblocking');
    this.els.spinner.classList.add('hidden');
    this.els.stateProgress.parentElement.classList.add('hidden');
    this.els.stateTitle.textContent = title;
    this.els.stateMsg.textContent = message;
    this.updateIslandStatus('Error loading snapshot', false);
    this.els.overlay.classList.remove('hidden');
  }

  exportPng() {
    if (!this.renderer || !this.webglReady) return;
    const url = this.renderer.captureScreenshot();
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `ava-kg-sphere-${this.manifest?.snapshot_hash || 'view'}.png`;
    a.click();
  }

  downloadJson(obj, filename) {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
}

const app = new AVAObservatoryApp();
app.start();
