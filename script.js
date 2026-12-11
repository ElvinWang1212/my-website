(() => {
  'use strict';

  const DB_NAME = 'tianhe-workshop-journal';
  const DB_VERSION = 2;
  const STORE_NAME = 'state';
  const STATE_KEY = 'journal';
  const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
  const DEFAULT_COVERS = ['assets/cover-prism.png', 'assets/cover-wave.png', 'assets/cover-lens.png'];

  const appState = {
    seedVersion: 11,
    localUpdatedAt: 0,
    authorMode: false,
    intro: {
      title: 'From HBuilder to Vibe Coding',
      body: ''
    },
    entries: [],
    searchQuery: '',
    currentEntryId: null,
    editorMode: 'entry',
    editingEntryId: null,
    draftBlocks: [],
    deleteArmedId: null,
    deleteArmTimer: null,
    resetArmed: false,
    resetArmTimer: null
  };

  const els = {
    header: document.getElementById('siteHeader'),
    brandHomeLink: document.getElementById('brandHomeLink'),
    homeView: document.getElementById('homeView'),
    entryView: document.getElementById('entryView'),
    backToHomeBtn: document.getElementById('backToHomeBtn'),
    canvas: document.getElementById('prismCanvas'),
    openStudioBtn: document.getElementById('openStudioBtn'),
    searchInput: document.getElementById('searchInput'),
    filterTabs: document.getElementById('filterTabs'),
    entriesGrid: document.getElementById('entriesGrid'),
    emptyState: document.getElementById('emptyState'),
    clearFiltersBtn: document.getElementById('clearFiltersBtn'),

    readerMeta: document.getElementById('readerMeta'),
    readerTitle: document.getElementById('readerTitle'),
    readerSections: document.getElementById('readerSections'),
    prevEntryBtn: document.getElementById('prevEntryBtn'),
    prevEntryTitle: document.getElementById('prevEntryTitle'),
    nextEntryBtn: document.getElementById('nextEntryBtn'),
    nextEntryTitle: document.getElementById('nextEntryTitle'),
    readerEditBtn: document.getElementById('readerEditBtn'),
    readerDeleteBtn: document.getElementById('readerDeleteBtn'),

    studioDialog: document.getElementById('studioDialog'),
    studioNewBtn: document.getElementById('studioNewBtn'),
    toggleVisitorPreviewBtn: document.getElementById('toggleVisitorPreviewBtn'),
    exportHtmlBtn: document.getElementById('exportHtmlBtn'),
    exportJsonBtn: document.getElementById('exportJsonBtn'),
    importJsonInput: document.getElementById('importJsonInput'),
    studioStats: document.getElementById('studioStats'),
    resetSamplesBtn: document.getElementById('resetSamplesBtn'),

    editorDialog: document.getElementById('editorDialog'),
    editorForm: document.getElementById('editorForm'),
    editorTitle: document.getElementById('editorTitle'),
    editorSubtitle: document.getElementById('editorSubtitle'),
    metaFields: document.getElementById('metaFields'),
    freeformEditorWrap: document.getElementById('freeformEditorWrap'),
    editorWordCount: document.getElementById('editorWordCount'),
    blockCanvas: document.getElementById('blockCanvas'),
    addTextBlockBtn: document.getElementById('addTextBlockBtn'),
    addHeadingBlockBtn: document.getElementById('addHeadingBlockBtn'),
    insertImageInput: document.getElementById('insertImageInput'),
    fieldTitle: document.getElementById('fieldTitle'),
    fieldWeek: document.getElementById('fieldWeek'),
    fieldDate: document.getElementById('fieldDate'),
    editorError: document.getElementById('editorError'),
    saveEntryBtn: document.getElementById('saveEntryBtn'),

    lightboxDialog: document.getElementById('lightboxDialog'),
    lightboxImg: document.getElementById('lightboxImg'),
    lightboxCaption: document.getElementById('lightboxCaption'),

    toast: document.getElementById('toast')
  };

  /* -------------------- Author Mode vs Public Read-Only -------------------- */

  function isLocalHost() {
    const host = window.location.hostname;
    return host === '127.0.0.1' || host === 'localhost' || window.location.protocol === 'file:';
  }

  function hasEditParam() {
    return new URLSearchParams(window.location.search).has('edit');
  }

  function setAuthorMode(enabled, notifyMessage = '') {
    appState.authorMode = Boolean(enabled);
    document.body.classList.toggle('author-mode', appState.authorMode);
    if (notifyMessage) showToast(notifyMessage);
  }

  /* -------------------- Seed, Migration & IndexedDB -------------------- */

  function readEmbeddedSeed() {
    const seedEl = document.getElementById('journal-seed');
    if (!seedEl) {
      return { seedVersion: 11, intro: { title: 'From HBuilder to Vibe Coding', body: '' }, entries: [] };
    }
    try {
      return normalizeJournalData(JSON.parse(seedEl.textContent.trim()));
    } catch {
      return { seedVersion: 11, intro: { title: 'From HBuilder to Vibe Coding', body: '' }, entries: [] };
    }
  }

  function normalizeBlock(block, idx) {
    if (!block || typeof block !== 'object') return null;
    if (block.type === 'image') {
      const src = String(block.dataUrl || block.src || block.url || '');
      if (!src) return null;
      return {
        type: 'image',
        dataUrl: src,
        name: String(block.name || `Image ${idx + 1}`),
        alt: String(block.alt || block.caption || block.name || ''),
        caption: String(block.caption || ''),
        variant: block.variant ? String(block.variant) : ''
      };
    }
    if (block.type === 'heading') {
      return {
        type: 'heading',
        text: String(block.text || '')
      };
    }
    if (block.type === 'list') {
      return {
        type: 'list',
        ordered: Boolean(block.ordered),
        items: Array.isArray(block.items) ? block.items : []
      };
    }
    if (block.type === 'image-pair') {
      return {
        type: 'image-pair',
        items: Array.isArray(block.items) ? block.items : [],
        caption: String(block.caption || '')
      };
    }
    if (block.type === 'douyin-translation') {
      return {
        type: 'douyin-translation',
        src: String(block.src || ''),
        alt: String(block.alt || ''),
        heading: String(block.heading || ''),
        topMeta: Array.isArray(block.topMeta) ? block.topMeta : [],
        sectionHeading: String(block.sectionHeading || ''),
        paragraphs: Array.isArray(block.paragraphs) ? block.paragraphs : [],
        listHeading: String(block.listHeading || ''),
        categories: Array.isArray(block.categories) ? block.categories : [],
        bottomMeta: Array.isArray(block.bottomMeta) ? block.bottomMeta : [],
        caption: String(block.caption || '')
      };
    }
    if (block.type === 'table') {
      return {
        type: 'table',
        headers: Array.isArray(block.headers) ? block.headers : [],
        rows: Array.isArray(block.rows) ? block.rows : [],
        footerRow: Array.isArray(block.footerRow) ? block.footerRow : [],
        align: Array.isArray(block.align) ? block.align : [],
        caption: String(block.caption || '')
      };
    }
    if (block.type === 'references') {
      return {
        type: 'references',
        items: Array.isArray(block.items) ? block.items : []
      };
    }
    return {
      type: 'text',
      text: String(block.text || '')
    };
  }

  function migrateLegacyBlocks(raw) {
    const blocks = [];
    const textParts = [raw.practice, raw.body, raw.connections, raw.reflection, raw.references]
      .map((part) => String(part || '').trim())
      .filter(Boolean);
    if (textParts.length) {
      blocks.push({ type: 'text', text: textParts.join('\n\n') });
    }
    if (Array.isArray(raw.images)) {
      raw.images.forEach((img, i) => {
        if (typeof img === 'string' && img) {
          blocks.push({ type: 'image', dataUrl: img, name: `Image ${i + 1}`, caption: '' });
        } else if (img && (img.dataUrl || img.src || img.url)) {
          blocks.push({
            type: 'image',
            dataUrl: String(img.dataUrl || img.src || img.url),
            name: String(img.name || `Image ${i + 1}`),
            caption: String(img.caption || '')
          });
        }
      });
    }
    return blocks;
  }

  function normalizeEntry(raw, fallbackIndex) {
    const rawBlocks = Array.isArray(raw.blocks)
      ? raw.blocks.map((b, i) => normalizeBlock(b, i)).filter(Boolean)
      : migrateLegacyBlocks(raw);

    const parsedWeek = raw.week === '' || raw.week === null || raw.week === undefined
      ? null
      : Number.parseInt(raw.week, 10);

    return {
      id: String(raw.id || `entry-${Date.now()}-${fallbackIndex}`),
      title: String(raw.title || 'Untitled reflection').trim(),
      week: Number.isFinite(parsedWeek) && parsedWeek > 0 ? parsedWeek : null,
      date: raw.date === undefined ? new Date().toISOString().slice(0, 10) : String(raw.date || '').trim(),
      defaultCover: raw.defaultCover ? String(raw.defaultCover) : '',
      blocks: rawBlocks.length ? rawBlocks : [{ type: 'text', text: '' }]
    };
  }

  function normalizeJournalData(raw) {
    const introRaw = raw && raw.intro ? raw.intro : {};
    const entriesRaw = raw && Array.isArray(raw.entries) ? raw.entries : [];
    return {
      seedVersion: Number(raw && raw.seedVersion) || 11,
      localUpdatedAt: Number(raw && raw.localUpdatedAt) || 0,
      intro: {
        title: String(introRaw.title || 'From HBuilder to Vibe Coding').trim(),
        body: String(introRaw.body || introRaw.practice || '').trim()
      },
      entries: entriesRaw.map((entry, idx) => normalizeEntry(entry, idx))
    };
  }

  function openDatabase() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) {
        resolve(null);
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function loadStoredState() {
    try {
      const db = await openDatabase();
      if (!db) return null;
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(STATE_KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return null;
    }
  }

  async function persistState() {
    appState.localUpdatedAt = Date.now();
    const payload = {
      seedVersion: appState.seedVersion,
      localUpdatedAt: appState.localUpdatedAt,
      intro: appState.intro,
      entries: appState.entries
    };
    try {
      const db = await openDatabase();
      if (!db) return;
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(payload, STATE_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      showToast('Could not write to browser storage. Export a JSON backup.');
    }
  }

  /* -------------------- WebGL Iridescent Liquid-Chrome Glass Wave -------------------- */

  function initPrismShader() {
    const canvas = els.canvas;
    if (!canvas) return () => {};
    const gl = canvas.getContext('webgl', { alpha: false, antialias: true });
    if (!gl) return () => {};

    const vertSrc = `
      attribute vec2 a_pos;
      void main() {
        gl_Position = vec4(a_pos, 0.0, 1.0);
      }
    `;

    const fragSrc = `
      precision highp float;
      uniform vec2 u_res;
      uniform float u_time;
      uniform vec2 u_mouse;

      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      vec3 glassRibbon(vec2 uv, float t, float yOffset, float widthScale, float phase, float tilt) {
        float x = uv.x;
        float curve =
          -0.26 * sin(x * 2.55 + 0.35 + phase * 0.25)
          + 0.26 * x
          + 0.09 * sin(x * 5.2 - t * 0.45 + phase)
          + tilt * (u_mouse.y - 0.5) * 0.08
          + yOffset;

        float thick = widthScale * (0.14 + 0.055 * sin(x * 3.1 - t * 0.3 + phase) + 0.03 * cos(x * 6.0 + phase));
        float d = (uv.y - curve) / thick;

        float absD = abs(d);
        if (absD > 2.4) return vec3(0.0);

        float bodyMask = smoothstep(1.35, 0.25, absD);

        float ripple = 0.28 * sin(x * 8.5 - t * 0.7 + d * 2.4 + phase) + 0.14 * cos(x * 14.0 + d * 4.0 + t * 0.4);
        float nz = sqrt(max(0.02, 1.0 - clamp(d * 0.82, -0.96, 0.96) * clamp(d * 0.82, -0.96, 0.96)));
        vec3 N = normalize(vec3(ripple * 0.45, d * 0.92 + ripple * 0.18, nz));

        float fresnel = pow(1.0 - max(0.0, N.z), 2.35);

        vec3 L1 = normalize(vec3(-0.45, 0.75, 0.55));
        vec3 L2 = normalize(vec3(0.55, -0.55, 0.62));
        vec3 V = vec3(0.0, 0.0, 1.0);
        vec3 H1 = normalize(L1 + V);
        vec3 H2 = normalize(L2 + V);

        float spec1 = pow(max(dot(N, H1), 0.0), 42.0);
        float spec2 = pow(max(dot(N, H2), 0.0), 28.0);
        float sharpEdge = exp(-pow((absD - 0.92) * 8.5, 2.0));
        float innerVein = exp(-pow((d + 0.22 * sin(x * 4.5 + t * 0.35 + phase)) * 5.2, 2.0));

        float iridPhase = x * 2.4 + d * 1.35 + ripple * 0.9 + t * 0.14 + phase;
        vec3 coolCyan = vec3(0.24, 0.78, 0.98);
        vec3 deepSapphire = vec3(0.14, 0.38, 0.82);
        vec3 warmGold = vec3(0.98, 0.72, 0.38);
        vec3 chromeWhite = vec3(0.94, 0.97, 1.0);

        float goldMix = smoothstep(-0.2, 0.75, sin(iridPhase * 1.4 - 0.8));
        float cyanMix = smoothstep(-0.3, 0.7, cos(iridPhase * 1.2 + 0.5));
        vec3 iridColor = mix(deepSapphire, coolCyan, cyanMix);
        iridColor = mix(iridColor, warmGold, goldMix * 0.68);

        vec3 glass = vec3(0.03, 0.05, 0.09) * bodyMask;
        glass += iridColor * (fresnel * 0.92 + innerVein * 0.45) * bodyMask;
        glass += chromeWhite * (sharpEdge * 0.88 + spec1 * 0.95 + innerVein * 0.32) * smoothstep(1.45, 0.4, absD);
        glass += warmGold * spec2 * 0.72 * bodyMask;

        float halo = exp(-absD * 2.3) * 0.22;
        glass += iridColor * halo;

        return glass;
      }

      void main() {
        vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
        float t = u_time;

        vec3 col = mix(vec3(0.016, 0.032, 0.068), vec3(0.028, 0.048, 0.092), smoothstep(-0.6, 0.7, uv.y));

        vec3 r1 = glassRibbon(uv, t, -0.02, 1.05, 0.0, 1.0);
        vec3 r2 = glassRibbon(uv, t * 0.88, 0.08, 0.68, 1.9, -0.7) * 0.78;
        vec3 r3 = glassRibbon(uv, t * 1.12, -0.10, 0.52, 3.6, 0.5) * 0.62;

        col += r1 + r2 + r3;

        float titleClear = exp(-dot(uv * vec2(1.05, 2.6), uv * vec2(1.05, 2.6)) * 2.4);
        col *= (1.0 - titleClear * 0.44);

        vec2 starGrid = floor(gl_FragCoord.xy * 0.22);
        float rnd = hash(starGrid);
        if (rnd > 0.9965) {
          vec2 cellUv = fract(gl_FragCoord.xy * 0.22) - 0.5;
          float star = smoothstep(0.32, 0.0, length(cellUv));
          float twinkle = 0.55 + 0.45 * sin(t * 1.8 + rnd * 90.0);
          col += vec3(0.75, 0.86, 1.0) * star * twinkle * 0.42;
        }

        col = col / (1.0 + col * 0.42);
        gl_FragColor = vec4(col, 1.0);
      }
    `;

    function compile(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
    }

    const vs = compile(gl.VERTEX_SHADER, vertSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fragSrc);
    if (!vs || !fs) return () => {};

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return () => {};

    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const posLoc = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(prog, 'u_res');
    const uTime = gl.getUniformLocation(prog, 'u_time');
    const uMouse = gl.getUniformLocation(prog, 'u_mouse');

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let mx = 0.5;
    let my = 0.5;
    let tx = 0.5;
    let ty = 0.5;
    let rafId = null;
    const startTime = performance.now();

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
      if (reducedMotion.matches) renderFrame(0);
    }

    function renderFrame(sec) {
      mx += (tx - mx) * 0.04;
      my += (ty - my) * 0.04;
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, sec);
      gl.uniform2f(uMouse, mx, my);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    function loop(now) {
      if (document.hidden || reducedMotion.matches) {
        rafId = null;
        return;
      }
      renderFrame((now - startTime) * 0.001);
      rafId = requestAnimationFrame(loop);
    }

    function startLoop() {
      if (!rafId && !reducedMotion.matches && !document.hidden) {
        rafId = requestAnimationFrame(loop);
      }
    }

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', (e) => {
      tx = Math.max(0, Math.min(1, e.clientX / Math.max(window.innerWidth, 1)));
      ty = Math.max(0, Math.min(1, e.clientY / Math.max(window.innerHeight, 1)));
    }, { passive: true });

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) startLoop();
    });

    reducedMotion.addEventListener('change', () => {
      if (reducedMotion.matches) {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = null;
        renderFrame(0);
      } else {
        startLoop();
      }
    });

    resize();
    renderFrame(0);
    startLoop();
    return resize;
  }

  let resizePrismCanvas = () => {};

  function initHeaderScroll() {
    const onScroll = () => {
      els.header.classList.toggle('is-scrolled', window.scrollY > 18);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* -------------------- Helpers -------------------- */

  function escapeHtml(value) {
    return String(value)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  function renderInlineRichText(text) {
    return escapeHtml(String(text || ''))
      .replace(/\[([^\]]+)\]\((data\/[A-Za-z0-9_.\-/]+)\)/g, '<a class="reader-inline-link" href="$2" download>$1</a>')
      .replace(/`([^`]+)`/g, '<code class="reader-inline-code">$1</code>')
      .replace(/\*\*([^*]+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*\n]+?)\*/g, '<em>$1</em>');
  }

  function countWords(text) {
    const trimmed = String(text || '').trim();
    if (!trimmed) return 0;
    const cjkChars = (trimmed.match(/[\u4e00-\u9fff]/g) || []).length;
    const latinWords = trimmed
      .replace(/[\u4e00-\u9fff]/g, ' ')
      .split(/\s+/)
      .filter(Boolean).length;
    return cjkChars + latinWords;
  }

  function extractBlockText(b) {
    if (!b) return '';
    if (b.type === 'text' || b.type === 'heading') return b.text || '';
    if (b.type === 'image') return b.caption || '';
    if (b.type === 'image-pair') {
      return [b.caption || '', ...(b.items || []).map((it) => it.label || '')].join(' ');
    }
    if (b.type === 'list') {
      return (b.items || [])
        .map((it) => (typeof it === 'string' ? it : `${it.lead || ''} ${it.text || ''}`))
        .join(' ');
    }
    if (b.type === 'douyin-translation') {
      return [
        b.heading || '',
        b.sectionHeading || '',
        ...(b.paragraphs || []),
        b.listHeading || '',
        ...(b.categories || []),
        b.caption || ''
      ].join(' ');
    }
    if (b.type === 'table') {
      const allRows = [b.headers || [], ...(b.rows || []), b.footerRow || []];
      return `${allRows.flat().join(' ')} ${b.caption || ''}`.trim();
    }
    if (b.type === 'references') {
      return (b.items || [])
        .map((it) => `${it.before || ''} ${it.italic || ''} ${it.after || ''}`)
        .join(' ');
    }
    return '';
  }

  function countBlocksWords(blocks) {
    return (blocks || []).reduce((sum, b) => sum + countWords(extractBlockText(b)), 0);
  }

  function estimateReadMinutes(entry) {
    return Math.max(1, Math.round(countBlocksWords(entry.blocks) / 180));
  }

  function getEntryImages(entry) {
    const imgs = [];
    (entry.blocks || []).forEach((b) => {
      if (b.type === 'image' && b.dataUrl) {
        imgs.push({ dataUrl: b.dataUrl, name: b.name || '', caption: b.caption || '' });
      } else if (b.type === 'douyin-translation' && b.src) {
        imgs.push({ dataUrl: b.src, name: b.alt || 'Douyin ad settings', caption: b.caption || '' });
      } else if (b.type === 'image-pair' && Array.isArray(b.items)) {
        b.items.forEach((it) => {
          if (it && it.src) {
            imgs.push({ dataUrl: it.src, name: it.label || it.alt || 'Image', caption: b.caption || it.label || '' });
          }
        });
      }
    });
    return imgs;
  }

  function getCardCoverUrl(entry, index) {
    if (entry.defaultCover) return entry.defaultCover;
    const imgs = getEntryImages(entry);
    if (imgs.length > 0) return imgs[0].dataUrl;
    return DEFAULT_COVERS[index % DEFAULT_COVERS.length];
  }

  function formatDateDisplay(isoDate) {
    if (!isoDate) return '';
    const parts = isoDate.split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
    return new Date(parts[0], parts[1] - 1, parts[2]).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  }

  function formatWeekLabel(week) {
    const n = Number(week);
    if (!Number.isFinite(n) || n <= 0) return '';
    return `Week ${String(n).padStart(2, '0')}`;
  }

  function getFilteredEntries() {
    const q = appState.searchQuery.trim().toLowerCase();
    const list = appState.entries.filter((entry) => {
      if (!q) return true;
      const bodyText = (entry.blocks || [])
        .map((b) => extractBlockText(b))
        .join(' ');
      const haystack = [
        entry.title,
        entry.week ? `week ${entry.week}` : '',
        entry.date,
        bodyText
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

    list.sort((a, b) => ((a.week || 999) - (b.week || 999)) || a.date.localeCompare(b.date));
    return list;
  }

  let toastTimer = null;
  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('is-visible'), 3600);
  }

  /* -------------------- Rendering -------------------- */

  function renderFilterTabs() {
    els.filterTabs.innerHTML =
      '<button class="filter-tab" type="button" role="tab" aria-selected="true" data-category="All">All</button>';
  }

  function renderEntries() {
    const filtered = getFilteredEntries();

    els.entriesGrid.classList.remove('layout-two');
    if (filtered.length === 2) els.entriesGrid.classList.add('layout-two');

    if (filtered.length === 0) {
      els.entriesGrid.innerHTML = '';
      els.emptyState.hidden = false;
      return;
    }

    els.emptyState.hidden = true;
    els.entriesGrid.innerHTML = filtered
      .map((entry, idx) => {
        const imgSrc = getCardCoverUrl(entry, idx);
        const metaParts = [formatWeekLabel(entry.week), formatDateDisplay(entry.date)].filter(Boolean);

        return `
          <article class="entry-card" tabindex="0" role="button" data-entry-id="${escapeHtml(entry.id)}" aria-label="Read ${escapeHtml(entry.title)}">
            <div class="card-visual">
              <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(entry.title)}">
            </div>
            <div class="card-body">
              <p class="card-meta">${escapeHtml(metaParts.join(' · '))}</p>
              <h3 class="card-title">${escapeHtml(entry.title)}</h3>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderStudioStats() {
    const imgCount = appState.entries.reduce((sum, item) => sum + getEntryImages(item).length, 0);
    els.studioStats.textContent = `Current journal has ${appState.entries.length} ${appState.entries.length === 1 ? 'reflection' : 'reflections'} and ${imgCount} inline ${imgCount === 1 ? 'image' : 'images'}.`;
  }

  function renderAll() {
    renderFilterTabs();
    renderEntries();
    renderStudioStats();
  }

  /* -------------------- Full-Page Reflection View & Routing -------------------- */

  function resetDeleteArm() {
    appState.deleteArmedId = null;
    clearTimeout(appState.deleteArmTimer);
    els.readerDeleteBtn.classList.remove('is-armed');
    els.readerDeleteBtn.textContent = 'Delete';
  }

  function showHomeView(updateHash = true) {
    appState.currentEntryId = null;
    resetDeleteArm();
    els.entryView.hidden = true;
    els.homeView.hidden = false;
    document.title = 'Tianhe Wang | Workshop Journal';
    if (updateHash && window.location.hash.startsWith('#entry/')) {
      history.pushState(null, '', window.location.pathname + window.location.search);
    }
    requestAnimationFrame(() => resizePrismCanvas());
    window.scrollTo(0, 0);
  }

  function openReader(entryId, updateHash = true) {
    const filtered = getFilteredEntries();
    let index = filtered.findIndex((item) => item.id === entryId);
    const entry = index >= 0 ? filtered[index] : appState.entries.find((item) => item.id === entryId);
    if (!entry) return;

    const navList = index >= 0 ? filtered : appState.entries;
    if (index < 0) index = navList.findIndex((item) => item.id === entry.id);

    appState.currentEntryId = entry.id;
    resetDeleteArm();

    const metaParts = [
      formatWeekLabel(entry.week),
      formatDateDisplay(entry.date),
      `${estimateReadMinutes(entry)} min read`
    ].filter(Boolean);
    els.readerMeta.textContent = metaParts.join(' · ');
    els.readerTitle.textContent = entry.title;

    let imgCursor = 0;
    const htmlBlocks = (entry.blocks || [])
      .map((block) => {
        if (block.type === 'heading' && block.text.trim()) {
          return `<h2 class="reader-heading">${escapeHtml(block.text.trim())}</h2>`;
        }
        if (block.type === 'image' && block.dataUrl) {
          const photoIdx = imgCursor++;
          const variantClass =
            block.variant === 'centered'
              ? ' is-centered'
              : block.variant === 'narrow'
                ? ' is-narrow'
                : block.variant === 'wide'
                  ? ' is-wide'
                  : '';
          const captionHtml = block.caption && block.caption.trim()
            ? `<figcaption class="reader-figcaption">${escapeHtml(block.caption.trim())}</figcaption>`
            : '';
          return `
            <figure class="reader-figure${variantClass}">
              <button class="reader-figure-btn" type="button" data-photo-index="${photoIdx}" aria-label="Enlarge ${escapeHtml(block.name || 'image')}">
                <img src="${escapeHtml(block.dataUrl)}" alt="${escapeHtml(block.alt || block.caption || block.name || entry.title)}">
              </button>
              ${captionHtml}
            </figure>
          `;
        }
        if (block.type === 'list' && Array.isArray(block.items) && block.items.length) {
          const tag = block.ordered ? 'ol' : 'ul';
          const itemsHtml = block.items
            .map((item) => {
              if (typeof item === 'string') return `<li>${escapeHtml(item)}</li>`;
              const leadHtml = item.lead ? `<strong>${escapeHtml(item.lead)}</strong> ` : '';
              return `<li>${leadHtml}${escapeHtml(item.text || '')}</li>`;
            })
            .join('');
          return `<${tag} class="reader-list">${itemsHtml}</${tag}>`;
        }
        if (block.type === 'image-pair' && Array.isArray(block.items) && block.items.length) {
          const pairCards = block.items
            .map((item) => {
              const photoIdx = imgCursor++;
              return `
                <div class="figure-pair-col">
                  <p class="figure-pair-label">${escapeHtml(item.label || '')}</p>
                  <button class="reader-figure-btn" type="button" data-photo-index="${photoIdx}" aria-label="Enlarge ${escapeHtml(item.label || item.alt || 'image')}">
                    <img src="${escapeHtml(item.src || '')}" alt="${escapeHtml(item.alt || item.label || '')}">
                  </button>
                </div>
              `;
            })
            .join('');
          const captionHtml = block.caption && block.caption.trim()
            ? `<figcaption class="reader-figcaption">${escapeHtml(block.caption.trim())}</figcaption>`
            : '';
          return `
            <figure class="reader-figure figure-pair">
              <div class="figure-pair-grid">${pairCards}</div>
              ${captionHtml}
            </figure>
          `;
        }
        if (block.type === 'douyin-translation' && block.src) {
          const photoIdx = imgCursor++;
          const topMetaHtml = (block.topMeta || [])
            .map((m) => `<div><strong>${escapeHtml(m.label || '')}</strong> ${escapeHtml(m.value || '')}${m.em ? ` <em>${escapeHtml(m.em)}</em>` : ''}</div>`)
            .join('');
          const parasHtml = (block.paragraphs || [])
            .map((p) => `<p>${escapeHtml(p)}</p>`)
            .join('');
          const catsHtml = (block.categories || [])
            .map((c) => `<li>${escapeHtml(c)}</li>`)
            .join('');
          const bottomMetaHtml = (block.bottomMeta || [])
            .map((m) => `<div><strong>${escapeHtml(m.label || '')}</strong> ${escapeHtml(m.value || '')}${m.em ? ` <em>${escapeHtml(m.em)}</em>` : ''}</div>`)
            .join('');
          return `
            <figure class="douyin-translation-figure">
              <div class="douyin-grid">
                <div class="douyin-screenshot-col">
                  <button class="reader-figure-btn" type="button" data-photo-index="${photoIdx}" aria-label="Enlarge original Chinese Douyin screenshot">
                    <img src="${escapeHtml(block.src)}" alt="${escapeHtml(block.alt || '')}">
                  </button>
                </div>
                <div class="douyin-translation-col">
                  <h4>${escapeHtml(block.heading || '')}</h4>
                  <div class="douyin-ui-meta">${topMetaHtml}</div>
                  <p class="douyin-section-label"><strong>Section Heading:</strong> ${escapeHtml(block.sectionHeading || '')}</p>
                  ${parasHtml}
                  <p class="douyin-list-heading"><strong>${escapeHtml(block.listHeading || '')}</strong></p>
                  <ol class="douyin-category-list">${catsHtml}</ol>
                  <div class="douyin-ui-meta">${bottomMetaHtml}</div>
                </div>
              </div>
              <figcaption>${escapeHtml(block.caption || '')}</figcaption>
            </figure>
          `;
        }
        if (block.type === 'table' && Array.isArray(block.headers)) {
          const aligns = Array.isArray(block.align) ? block.align : [];
          const hasCustomAlign = aligns.length > 0;
          const alignClass = (colIdx) => {
            const dir = aligns[colIdx];
            if (dir === 'left' || dir === 'center' || dir === 'right') {
              return ` class="align-${dir}"`;
            }
            return '';
          };
          const ths = block.headers
            .map((h, colIdx) => `<th scope="col"${alignClass(colIdx)}>${escapeHtml(h)}</th>`)
            .join('');
          const rowsHtml = (block.rows || [])
            .map((row) => `<tr>${row.map((cell, colIdx) => `<td${alignClass(colIdx)}>${escapeHtml(cell)}</td>`).join('')}</tr>`)
            .join('');
          const footHtml = Array.isArray(block.footerRow) && block.footerRow.length
            ? `<tfoot><tr>${block.footerRow.map((cell, colIdx) => `<td${alignClass(colIdx)}><strong>${escapeHtml(cell)}</strong></td>`).join('')}</tr></tfoot>`
            : '';
          const tableClass = hasCustomAlign ? 'reader-table has-custom-align' : 'reader-table';
          const tableMarkup = `
            <div class="reader-table-wrap">
              <table class="${tableClass}">
                <thead><tr>${ths}</tr></thead>
                <tbody>${rowsHtml}</tbody>
                ${footHtml}
              </table>
            </div>
          `;
          if (block.caption && block.caption.trim()) {
            return `
              <figure class="reader-table-figure">
                ${tableMarkup}
                <figcaption class="reader-figcaption">${renderInlineRichText(block.caption.trim())}</figcaption>
              </figure>
            `;
          }
          return tableMarkup;
        }
        if (block.type === 'references' && Array.isArray(block.items) && block.items.length) {
          const refItems = block.items
            .map((item) => `<li>${escapeHtml(item.before || '')}<em>${escapeHtml(item.italic || '')}</em>${escapeHtml(item.after || '')}</li>`)
            .join('');
          return `<ul class="reader-references">${refItems}</ul>`;
        }
        if (block.type === 'text' && block.text.trim()) {
          return `<p class="reader-paragraph">${renderInlineRichText(block.text.trim())}</p>`;
        }
        return '';
      })
      .filter(Boolean);

    els.readerSections.innerHTML = htmlBlocks.length
      ? htmlBlocks.join('')
      : '<p class="reader-paragraph">No content yet.</p>';

    const prevEntry = index > 0 ? navList[index - 1] : null;
    const nextEntry = index >= 0 && index < navList.length - 1 ? navList[index + 1] : null;

    els.prevEntryBtn.disabled = !prevEntry;
    els.prevEntryTitle.textContent = prevEntry ? prevEntry.title : 'Beginning of journal';
    els.nextEntryBtn.disabled = !nextEntry;
    els.nextEntryTitle.textContent = nextEntry ? nextEntry.title : 'Latest entry';

    els.homeView.hidden = true;
    els.entryView.hidden = false;
    document.title = `${entry.title} | Tianhe Wang`;

    const targetHash = `#entry/${encodeURIComponent(entry.id)}`;
    if (updateHash && window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    window.scrollTo(0, 0);
  }

  function syncRouteFromHash() {
    const hash = window.location.hash || '';
    if (hash.startsWith('#entry/')) {
      const id = decodeURIComponent(hash.slice('#entry/'.length));
      if (appState.entries.some((item) => item.id === id)) {
        openReader(id, false);
        return;
      }
    }
    showHomeView(false);
  }

  /* -------------------- Free-Form Block Editor -------------------- */

  function updateEditorWordCount() {
    const words = countBlocksWords(appState.draftBlocks);
    els.editorWordCount.textContent = `${words} ${words === 1 ? 'word' : 'words'}`;
  }

  function renderBlockCanvas(focusIndex = null) {
    if (!appState.draftBlocks.length) {
      appState.draftBlocks.push({ type: 'text', text: '' });
    }

    const total = appState.draftBlocks.length;
    els.blockCanvas.innerHTML = appState.draftBlocks
      .map((block, idx) => {
        const labelMap = {
          image: 'Image',
          heading: 'Heading',
          text: 'Text',
          list: 'List',
          'image-pair': 'Figure Pair',
          'douyin-translation': 'Side-by-Side Figure',
          table: 'Summary Table',
          references: 'References'
        };
        const label = labelMap[block.type] || 'Block';

        const controls = `
          <div class="block-actions">
            <button class="block-action-btn" type="button" data-block-action="up" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''} aria-label="Move block up">&#8593;</button>
            <button class="block-action-btn" type="button" data-block-action="down" data-idx="${idx}" ${idx === total - 1 ? 'disabled' : ''} aria-label="Move block down">&#8595;</button>
            <button class="block-action-btn is-delete" type="button" data-block-action="remove" data-idx="${idx}" aria-label="Remove block">&times;</button>
          </div>
        `;

        let bodyHtml = '';
        if (block.type === 'image') {
          bodyHtml = `
            <div class="block-image-preview">
              <img src="${escapeHtml(block.dataUrl)}" alt="${escapeHtml(block.name || 'Uploaded image')}">
            </div>
            <input class="block-caption-input" type="text" data-block-field="caption" data-idx="${idx}" value="${escapeHtml(block.caption || '')}" placeholder="Optional caption">
          `;
        } else if (block.type === 'heading') {
          bodyHtml = `
            <input class="block-heading-input" type="text" data-block-field="text" data-idx="${idx}" value="${escapeHtml(block.text || '')}" placeholder="Subheading">
          `;
        } else if (block.type === 'text') {
          bodyHtml = `
            <textarea class="block-textarea" data-block-field="text" data-idx="${idx}" rows="4" placeholder="Write freely...">${escapeHtml(block.text || '')}</textarea>
          `;
        } else {
          const preview = extractBlockText(block).slice(0, 140);
          bodyHtml = `<p class="block-locked-summary">${escapeHtml(preview)}${preview.length >= 140 ? '...' : ''}</p>`;
        }

        return `
          <div class="block-item" data-idx="${idx}">
            <div class="block-item-head">
              <span class="block-type-label">${label}</span>
              ${controls}
            </div>
            ${bodyHtml}
          </div>
        `;
      })
      .join('');

    updateEditorWordCount();

    if (focusIndex !== null && focusIndex >= 0 && focusIndex < appState.draftBlocks.length) {
      const target = els.blockCanvas.querySelector(`.block-item[data-idx="${focusIndex}"] [data-block-field]`);
      if (target) target.focus();
    }
  }

  function insertImageFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;

    files.forEach((file) => {
      if (!file.type.startsWith('image/')) {
        showToast(`Skipped ${file.name}: not a supported image.`);
        return;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        showToast(`Skipped ${file.name}: exceeds 8 MB limit.`);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        // Drop trailing blank text block before appending image, then provide a fresh text block after
        const len = appState.draftBlocks.length;
        if (len > 0 && appState.draftBlocks[len - 1].type === 'text' && !appState.draftBlocks[len - 1].text.trim()) {
          appState.draftBlocks.pop();
        }
        appState.draftBlocks.push({
          type: 'image',
          dataUrl: String(reader.result),
          name: file.name || 'Image',
          caption: ''
        });
        appState.draftBlocks.push({ type: 'text', text: '' });
        renderBlockCanvas(appState.draftBlocks.length - 1);
      };
      reader.readAsDataURL(file);
    });
  }

  function openEntryEditor(entryId = null) {
    const existing = entryId ? appState.entries.find((e) => e.id === entryId) : null;
    appState.editorMode = 'entry';
    appState.editingEntryId = existing ? existing.id : null;
    appState.draftBlocks = existing
      ? existing.blocks.map((b) => ({ ...b }))
      : [{ type: 'text', text: '' }];

    els.editorTitle.textContent = existing ? 'Edit reflection' : 'New reflection';
    els.editorSubtitle.textContent = 'Mix text, headings, and images freely. Paste screenshots directly.';
    els.metaFields.hidden = false;
    els.freeformEditorWrap.hidden = false;
    els.saveEntryBtn.textContent = existing ? 'Save changes' : 'Save reflection';
    els.editorError.textContent = '';

    const nextWeek = appState.entries.reduce((max, item) => Math.max(max, Number(item.week) || 0), 0) + 1;
    els.fieldTitle.value = existing ? existing.title : '';
    els.fieldWeek.value = existing ? (existing.week || '') : nextWeek;
    els.fieldDate.value = existing ? existing.date : new Date().toISOString().slice(0, 10);

    renderBlockCanvas();

    if (els.studioDialog.open) els.studioDialog.close();
    els.editorDialog.showModal();
    els.fieldTitle.focus();
  }

  async function handleEditorSubmit(event) {
    event.preventDefault();
    els.editorError.textContent = '';

    const title = els.fieldTitle.value.trim();
    if (!title) {
      els.editorError.textContent = 'Please enter a title.';
      els.fieldTitle.focus();
      return;
    }

    const cleanedBlocks = appState.draftBlocks
      .map((b) => {
        if (b.type === 'image') return { ...b, caption: String(b.caption || '').trim() };
        if (b.type === 'text' || b.type === 'heading') return { ...b, text: String(b.text || '').trim() };
        return b;
      })
      .filter((b) => {
        if (b.type === 'image') return Boolean(b.dataUrl);
        if (b.type === 'text' || b.type === 'heading') return b.text.length > 0;
        return true;
      });

    if (!cleanedBlocks.length) {
      els.editorError.textContent = 'Add some text or at least one image before saving.';
      return;
    }

    const existing = appState.editingEntryId
      ? appState.entries.find((e) => e.id === appState.editingEntryId)
      : null;

    const rawWeek = els.fieldWeek.value.trim();
    const parsedWeek = rawWeek ? Math.max(1, Math.min(60, Number.parseInt(rawWeek, 10) || 1)) : null;

    const hasOwnImage = cleanedBlocks.some((b) => b.type === 'image' || b.type === 'douyin-translation' || b.type === 'image-pair');
    const entryData = {
      id: appState.editingEntryId || `entry-${Date.now()}`,
      title,
      week: parsedWeek,
      date: els.fieldDate.value || new Date().toISOString().slice(0, 10),
      defaultCover: existing ? existing.defaultCover : (hasOwnImage ? '' : DEFAULT_COVERS[appState.entries.length % DEFAULT_COVERS.length]),
      blocks: cleanedBlocks
    };

    if (appState.editingEntryId) {
      const idx = appState.entries.findIndex((e) => e.id === appState.editingEntryId);
      if (idx >= 0) appState.entries[idx] = entryData;
      else appState.entries.push(entryData);
    } else {
      appState.entries.push(entryData);
    }

    await persistState();
    renderAll();
    if (!els.entryView.hidden && appState.currentEntryId === entryData.id) {
      openReader(entryData.id, false);
    }
    els.editorDialog.close();
    showToast(appState.editingEntryId ? 'Reflection updated.' : 'New reflection saved.');
  }

  /* -------------------- Backup & GitHub Pages HTML Export -------------------- */

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportJsonBackup() {
    const payload = {
      exportedAt: new Date().toISOString(),
      seedVersion: Date.now(),
      intro: appState.intro,
      entries: appState.entries
    };
    downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), 'workshop-journal-backup.json');
    showToast('Downloaded workshop-journal-backup.json.');
  }

  function importJsonBackup(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const normalized = normalizeJournalData(JSON.parse(String(reader.result)));
        if (!normalized.entries.length && !normalized.intro.body) throw new Error('Empty backup');
        appState.intro = normalized.intro;
        appState.entries = normalized.entries;
        await persistState();
        renderAll();
        showToast(`Imported ${normalized.entries.length} reflections from backup.`);
      } catch {
        showToast('Could not read that JSON backup file.');
      } finally {
        els.importJsonInput.value = '';
      }
    };
    reader.readAsText(file);
  }

  function exportUpdatedHtml() {
    const exportSeed = {
      seedVersion: Date.now(),
      intro: appState.intro,
      entries: appState.entries
    };

    const clone = document.documentElement.cloneNode(true);
    const cloneBody = clone.querySelector('body');
    if (cloneBody) cloneBody.classList.remove('author-mode');
    const cloneHeader = clone.querySelector('#siteHeader');
    if (cloneHeader) cloneHeader.classList.remove('is-scrolled');
    clone.querySelectorAll('dialog').forEach((dlg) => dlg.removeAttribute('open'));

    const cloneHome = clone.querySelector('#homeView');
    if (cloneHome) cloneHome.hidden = false;
    const cloneEntryView = clone.querySelector('#entryView');
    if (cloneEntryView) cloneEntryView.hidden = true;
    const cloneHeroMedia = clone.querySelector('#readerHeroMedia');
    if (cloneHeroMedia) cloneHeroMedia.innerHTML = '';
    const cloneSections = clone.querySelector('#readerSections');
    if (cloneSections) cloneSections.innerHTML = '';
    const cloneGrid = clone.querySelector('#entriesGrid');
    if (cloneGrid) cloneGrid.innerHTML = '';
    const cloneTabs = clone.querySelector('#filterTabs');
    if (cloneTabs) cloneTabs.innerHTML = '';
    const cloneEmpty = clone.querySelector('#emptyState');
    if (cloneEmpty) cloneEmpty.hidden = true;
    const cloneSearch = clone.querySelector('#searchInput');
    if (cloneSearch) cloneSearch.setAttribute('value', '');
    const cloneCanvas = clone.querySelector('#blockCanvas');
    if (cloneCanvas) cloneCanvas.innerHTML = '';
    const cloneToast = clone.querySelector('#toast');
    if (cloneToast) {
      cloneToast.classList.remove('is-visible');
      cloneToast.textContent = '';
    }

    const cloneSeed = clone.querySelector('#journal-seed');
    if (cloneSeed) {
      cloneSeed.textContent = `\n${JSON.stringify(exportSeed, null, 2).replace(/</g, '\\u003c')}\n  `;
    }

    downloadBlob(new Blob([`<!DOCTYPE html>\n${clone.outerHTML}`], { type: 'text/html;charset=utf-8' }), 'index.html');
    showToast('Exported read-only index.html. Upload with style.css, script.js, and assets.');
  }

  /* -------------------- Events -------------------- */

  function bindEvents() {
    els.brandHomeLink.addEventListener('click', (e) => {
      if (!els.entryView.hidden) {
        e.preventDefault();
        showHomeView(true);
      }
    });

    els.backToHomeBtn.addEventListener('click', () => showHomeView(true));
    window.addEventListener('hashchange', syncRouteFromHash);

    els.openStudioBtn.addEventListener('click', () => {
      renderStudioStats();
      els.studioDialog.showModal();
    });

    els.studioNewBtn.addEventListener('click', () => openEntryEditor(null));

    els.toggleVisitorPreviewBtn.addEventListener('click', () => {
      els.studioDialog.close();
      setAuthorMode(false, 'Visitor read-only preview on. Press Ctrl+Shift+E to return to editing.');
    });

    els.searchInput.addEventListener('input', (e) => {
      appState.searchQuery = e.target.value;
      renderEntries();
    });

    els.clearFiltersBtn.addEventListener('click', () => {
      appState.searchQuery = '';
      els.searchInput.value = '';
      renderEntries();
    });

    els.entriesGrid.addEventListener('click', (e) => {
      const card = e.target.closest('.entry-card');
      if (card) openReader(card.dataset.entryId);
    });

    els.entriesGrid.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const card = e.target.closest('.entry-card');
      if (!card) return;
      e.preventDefault();
      openReader(card.dataset.entryId);
    });

    els.prevEntryBtn.addEventListener('click', () => {
      const filtered = getFilteredEntries();
      const idx = filtered.findIndex((item) => item.id === appState.currentEntryId);
      if (idx > 0) openReader(filtered[idx - 1].id);
    });

    els.nextEntryBtn.addEventListener('click', () => {
      const filtered = getFilteredEntries();
      const idx = filtered.findIndex((item) => item.id === appState.currentEntryId);
      if (idx >= 0 && idx < filtered.length - 1) openReader(filtered[idx + 1].id);
    });

    els.readerEditBtn.addEventListener('click', () => {
      if (appState.currentEntryId) openEntryEditor(appState.currentEntryId);
    });

    els.readerDeleteBtn.addEventListener('click', async () => {
      if (!appState.currentEntryId) return;
      if (appState.deleteArmedId !== appState.currentEntryId) {
        appState.deleteArmedId = appState.currentEntryId;
        els.readerDeleteBtn.classList.add('is-armed');
        els.readerDeleteBtn.textContent = 'Confirm delete';
        clearTimeout(appState.deleteArmTimer);
        appState.deleteArmTimer = setTimeout(resetDeleteArm, 4000);
        return;
      }

      appState.entries = appState.entries.filter((item) => item.id !== appState.currentEntryId);
      resetDeleteArm();
      await persistState();
      renderAll();
      showHomeView(true);
      showToast('Reflection deleted.');
    });

    els.readerSections.addEventListener('click', (e) => {
      const btn = e.target.closest('.reader-figure-btn');
      if (!btn) return;
      const entry = appState.entries.find((item) => item.id === appState.currentEntryId);
      const imgs = entry ? getEntryImages(entry) : [];
      const photo = imgs[Number(btn.dataset.photoIndex)];
      if (!photo) return;
      els.lightboxImg.src = photo.dataUrl;
      els.lightboxImg.alt = photo.caption || photo.name || 'Image';
      els.lightboxCaption.textContent = photo.caption || photo.name || '';
      els.lightboxDialog.showModal();
    });

    // Free-form block editor interactions
    els.blockCanvas.addEventListener('input', (e) => {
      const field = e.target.dataset.blockField;
      const idx = Number(e.target.dataset.idx);
      if (!field || !Number.isFinite(idx) || !appState.draftBlocks[idx]) return;
      appState.draftBlocks[idx][field] = e.target.value;
      updateEditorWordCount();
    });

    els.blockCanvas.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-block-action]');
      if (!btn) return;
      const action = btn.dataset.blockAction;
      const idx = Number(btn.dataset.idx);
      if (!Number.isFinite(idx) || !appState.draftBlocks[idx]) return;

      if (action === 'up' && idx > 0) {
        const [moved] = appState.draftBlocks.splice(idx, 1);
        appState.draftBlocks.splice(idx - 1, 0, moved);
        renderBlockCanvas(idx - 1);
      } else if (action === 'down' && idx < appState.draftBlocks.length - 1) {
        const [moved] = appState.draftBlocks.splice(idx, 1);
        appState.draftBlocks.splice(idx + 1, 0, moved);
        renderBlockCanvas(idx + 1);
      } else if (action === 'remove') {
        appState.draftBlocks.splice(idx, 1);
        renderBlockCanvas(Math.min(idx, Math.max(0, appState.draftBlocks.length - 1)));
      }
    });

    els.addTextBlockBtn.addEventListener('click', () => {
      appState.draftBlocks.push({ type: 'text', text: '' });
      renderBlockCanvas(appState.draftBlocks.length - 1);
    });

    els.addHeadingBlockBtn.addEventListener('click', () => {
      appState.draftBlocks.push({ type: 'heading', text: '' });
      renderBlockCanvas(appState.draftBlocks.length - 1);
    });

    els.insertImageInput.addEventListener('change', (e) => {
      insertImageFiles(e.target.files);
      e.target.value = '';
    });

    els.blockCanvas.addEventListener('dragover', (e) => {
      e.preventDefault();
      els.blockCanvas.classList.add('is-dragover');
    });

    els.blockCanvas.addEventListener('dragleave', () => {
      els.blockCanvas.classList.remove('is-dragover');
    });

    els.blockCanvas.addEventListener('drop', (e) => {
      e.preventDefault();
      els.blockCanvas.classList.remove('is-dragover');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        insertImageFiles(e.dataTransfer.files);
      }
    });

    // Clipboard screenshot paste directly inside editor
    els.editorDialog.addEventListener('paste', (e) => {
      if (appState.editorMode !== 'entry' || !e.clipboardData) return;
      const items = Array.from(e.clipboardData.items || []);
      const imgFiles = items
        .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
        .map((item) => item.getAsFile())
        .filter(Boolean);
      if (imgFiles.length) {
        e.preventDefault();
        insertImageFiles(imgFiles);
      }
    });

    els.editorForm.addEventListener('submit', handleEditorSubmit);

    els.exportJsonBtn.addEventListener('click', exportJsonBackup);
    els.importJsonInput.addEventListener('change', (e) => importJsonBackup(e.target.files[0]));
    els.exportHtmlBtn.addEventListener('click', exportUpdatedHtml);

    els.resetSamplesBtn.addEventListener('click', async () => {
      if (!appState.resetArmed) {
        appState.resetArmed = true;
        els.resetSamplesBtn.textContent = 'Click again to confirm reset';
        clearTimeout(appState.resetArmTimer);
        appState.resetArmTimer = setTimeout(() => {
          appState.resetArmed = false;
          els.resetSamplesBtn.textContent = 'Reset starter notes';
        }, 4000);
        return;
      }
      const seed = readEmbeddedSeed();
      appState.intro = seed.intro;
      appState.entries = seed.entries;
      appState.resetArmed = false;
      clearTimeout(appState.resetArmTimer);
      els.resetSamplesBtn.textContent = 'Reset starter notes';
      await persistState();
      renderAll();
      if (!els.entryView.hidden) {
        if (appState.entries.some((e) => e.id === appState.currentEntryId)) {
          openReader(appState.currentEntryId, false);
        } else {
          showHomeView(true);
        }
      }
      showToast('Starter notes restored.');
    });

    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const dlg = document.getElementById(btn.dataset.close);
        if (dlg && dlg.open) dlg.close();
      });
    });

    [els.studioDialog, els.editorDialog, els.lightboxDialog].forEach((dlg) => {
      dlg.addEventListener('click', (e) => {
        if (e.target === dlg) dlg.close();
      });
    });

    // Keyboard shortcuts: Ctrl+Shift+E toggles Author Mode, "/" focuses search on home
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        setAuthorMode(
          !appState.authorMode,
          appState.authorMode ? 'Visitor read-only preview on.' : 'Author mode enabled.'
        );
        return;
      }

      if (
        e.key === '/' &&
        els.entryView.hidden &&
        !els.studioDialog.open &&
        !els.editorDialog.open &&
        document.activeElement.tagName !== 'INPUT' &&
        document.activeElement.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        els.searchInput.focus();
      }
    });
  }

  /* -------------------- Boot -------------------- */

  async function init() {
    setAuthorMode(isLocalHost() || hasEditParam(), false);
    initHeaderScroll();
    resizePrismCanvas = initPrismShader() || (() => {});
    bindEvents();

    const seed = readEmbeddedSeed();
    const stored = await loadStoredState();

    if (stored && (stored.seedVersion || 0) >= seed.seedVersion && (stored.localUpdatedAt || 0) >= seed.seedVersion) {
      const normalized = normalizeJournalData(stored);
      appState.seedVersion = normalized.seedVersion;
      appState.localUpdatedAt = normalized.localUpdatedAt;
      appState.intro = normalized.intro;
      appState.entries = normalized.entries;
    } else {
      appState.seedVersion = seed.seedVersion;
      appState.intro = seed.intro;
      appState.entries = seed.entries;
      await persistState();
    }

    renderAll();
    syncRouteFromHash();
  }

  init();
})();
