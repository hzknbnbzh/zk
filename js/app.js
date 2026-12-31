(function (global) {
  'use strict';

  const { TYPE_LABELS } = global.QUIZ_UTILS;
  const store = new global.QuizStore();

  // UI transient state
  const ui = {
    activeTab: 'home',
    homeTypeFilter: 'all',
    homeChapterFilter: 'all',
    homeSectionFilter: 'all',
    mistakesScope: 'current',
    mistakesType: 'all',
    favScope: 'current',
    favType: 'all',
    manageSearch: '',
    manageType: 'all',
    manageLimit: 50,
    activeReader: 'online15',
    readerLoaded: { online15: false, motion: false, plc: false },
    atlasFullscreen: false,
    session: null,
    autoNextTimer: null
  };

  // Cached DOM references
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function escapeHtml(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function highlightCCode(rawCode) {
    const tokenRe = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|^\s*#\s*[a-zA-Z_]+|\b(?:auto|break|case|char|const|continue|default|do|double|else|enum|extern|float|for|goto|if|int|long|register|return|short|signed|sizeof|static|struct|switch|typedef|union|unsigned|void|volatile|while|NULL|EOF|FILE)\b|\b0[xX][0-9a-fA-F]+\b|\b\d+(?:\.\d+)?\b)/gm;
    let out = '';
    let last = 0;
    let m;
    while ((m = tokenRe.exec(rawCode)) !== null) {
      if (m.index > last) {
        out += escapeHtml(rawCode.slice(last, m.index));
      }
      const tok = m[0];
      let cls = 'tok-kw';
      if (tok.startsWith('//') || tok.startsWith('/*')) cls = 'tok-com';
      else if (tok.startsWith('"') || tok.startsWith("'")) cls = 'tok-str';
      else if (tok.trimStart().startsWith('#')) cls = 'tok-prep';
      else if (/^\d/.test(tok)) cls = 'tok-num';
      out += `<span class="${cls}">${escapeHtml(tok)}</span>`;
      last = tokenRe.lastIndex;
    }
    if (last < rawCode.length) {
      out += escapeHtml(rawCode.slice(last));
    }
    return out;
  }

  function formatInlineProse(str) {
    // Support $$formula$$ blocks, ![caption](src) diagrams, `inline code`, and **bold**
    let html = escapeHtml(str);
    html = html.replace(/\$\$([^$\n]+)\$\$/g, (_, f) => `<div class="formula-block">${f.trim()}</div>`);
    html = html.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, src) => {
      const cap = alt || '点击放大查看';
      return `<figure class="q-figure" data-zoom-src="${src}" data-zoom-cap="${cap}"><img class="q-img" src="${src}" alt="${cap}" loading="lazy"><figcaption>${cap}（点击放大）</figcaption></figure>`;
    });
    html = html
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    return html;
  }

  function formatRichText(str) {
    const src = String(str === undefined || str === null ? '' : str);
    if (!src.includes('```')) {
      return formatInlineProse(src);
    }
    const fenceRe = /```[a-zA-Z0-9_-]*\r?\n([\s\S]*?)```/g;
    let out = '';
    let last = 0;
    let m;
    while ((m = fenceRe.exec(src)) !== null) {
      const before = src.slice(last, m.index).replace(/\n+$/, '');
      if (before) {
        out += formatInlineProse(before);
      }
      const codeBody = m[1].replace(/\r?\n$/, '');
      out += `<pre class="code-block"><code>${highlightCCode(codeBody)}</code></pre>`;
      last = fenceRe.lastIndex;
      // Consume a single trailing newline right after closing fence so <pre> margin handles spacing cleanly
      if (src[last] === '\r' && src[last + 1] === '\n') last += 2;
      else if (src[last] === '\n') last += 1;
    }
    if (last < src.length) {
      const tail = src.slice(last).replace(/^\n+/, '');
      if (tail) out += formatInlineProse(tail);
    }
    return out;
  }

  function formatFillStem(stem, expectedArr, userArr, revealed) {
    let idx = 0;
    const escaped = formatRichText(stem);
    return escaped.replace(/_{3,}|（\s*）|\(\s*\)/g, () => {
      const i = idx++;
      let label = `第${i + 1}空`;
      if (revealed && expectedArr && expectedArr[i]) {
        label = escapeHtml(expectedArr[i].split('/')[0]);
      } else if (userArr && userArr[i] && userArr[i].trim()) {
        label = escapeHtml(userArr[i].trim());
      }
      return `<span class="blank-slot">${label}</span>`;
    });
  }

  function formatStandardAnswer(q) {
    if (q.type === 'single') {
      const opt = (q.options || []).find((o) => o.key === q.answer);
      if (!opt) return String(q.answer || '');
      if (opt.text.includes('```') || opt.text.includes('\n')) {
        return `选项 ${q.answer}`;
      }
      return `${q.answer}. ${opt.text}`;
    }
    if (q.type === 'multiple') {
      const ans = Array.isArray(q.answer) ? q.answer : [];
      return ans.join('、');
    }
    if (q.type === 'judge') {
      return q.answer ? '✓ 正确' : '✗ 错误';
    }
    if (q.type === 'fill') {
      const arr = Array.isArray(q.answer) ? q.answer : [q.answer];
      return arr.map((item, i) => (arr.length > 1 ? `(${i + 1}) ${item}` : item)).join('   ');
    }
    const shortStr = String(q.answer || '');
    if (shortStr.includes('![')) {
      const plain = shortStr.replace(/!\[([^\]]*)\]\([^)]+\)/g, '[图:$1]').replace(/\$\$/g, '').replace(/\*\*/g, '');
      return plain.length > 120 ? plain.slice(0, 120) + '…' : plain;
    }
    return shortStr;
  }

  function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function showToast(message, variant) {
    const container = $('#toast-container');
    const el = document.createElement('div');
    el.className = `toast ${variant || ''}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(-8px)';
      el.style.transition = 'all 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 2300);
  }

  /* ============================================================
     THEME & FONT SETTINGS
     ============================================================ */
  function applyPreferences() {
    const { theme, fontSize } = store.state.settings;
    let resolvedTheme = theme;
    if (theme === 'auto') {
      resolvedTheme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark' : 'light';
    }
    document.documentElement.setAttribute('data-theme', resolvedTheme);
    document.documentElement.setAttribute('data-font', fontSize || 'md');
    const metaTheme = $('#meta-theme-color');
    if (metaTheme) {
      metaTheme.setAttribute('content', resolvedTheme === 'dark' ? '#0D111A' : '#4263EB');
    }
    const fontLabels = { sm: 'A-', md: 'A', lg: 'A+' };
    const fontBtnLbl = $('.font-btn-label');
    if (fontBtnLbl) fontBtnLbl.textContent = fontLabels[fontSize] || 'A';
  }

  function toggleThemeQuick() {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    store.updateSettings({ theme: current === 'dark' ? 'light' : 'dark' });
    applyPreferences();
  }

  function cycleFontSize() {
    const order = ['sm', 'md', 'lg'];
    const cur = store.state.settings.fontSize || 'md';
    const next = order[(order.indexOf(cur) + 1) % order.length];
    store.updateSettings({ fontSize: next });
    applyPreferences();
    const names = { sm: '较小字号', md: '标准字号', lg: '大号护眼字号' };
    showToast(`已切换为${names[next]}`);
  }

  /* ============================================================
     TAB NAVIGATION & RENDER ORCHESTRATION
     ============================================================ */
  function switchTab(tab) {
    ui.activeTab = tab;
    $$('.nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    $$('.tab-view').forEach((view) => {
      view.classList.toggle('active', view.id === `view-${tab}`);
    });
    window.scrollTo({ top: 0, behavior: 'instant' });
    renderActiveTab();
  }

  function updateGlobalChrome() {
    const activeBank = store.getActiveBank();
    $('#header-bank-name').textContent = activeBank ? activeBank.name : '暂无题库（点击新建）';

    const totalMistakes = Object.keys(store.state.mistakes).length;
    const totalFavs = Object.keys(store.state.favorites).length;

    const mBadge = $('#nav-badge-mistakes');
    mBadge.textContent = totalMistakes > 99 ? '99+' : String(totalMistakes);
    mBadge.classList.toggle('hidden', totalMistakes === 0);

    const fBadge = $('#nav-badge-favorites');
    fBadge.textContent = totalFavs > 99 ? '99+' : String(totalFavs);
    fBadge.classList.toggle('hidden', totalFavs === 0);
  }

  function renderAll() {
    applyPreferences();
    updateGlobalChrome();
    renderActiveTab();
  }

  function renderActiveTab() {
    if (ui.activeTab === 'home') renderHome();
    else if (ui.activeTab === 'mistakes') renderMistakesView();
    else if (ui.activeTab === 'favorites') renderFavoritesView();
    else if (ui.activeTab === 'banks') renderBanksView();
    else if (ui.activeTab === 'atlas') ensureAtlasLoaded();
  }

  const READER_CONFIG = {
    online15: {
      iframeId: '#reader-iframe-online15',
      btnId: '#btn-reader-online15',
      url: './assets/knowledge/motion-online15-doc.html'
    },
    motion: {
      iframeId: '#reader-iframe-motion',
      btnId: '#btn-reader-motion',
      url: './assets/knowledge/motion-control-doc.html'
    },
    plc: {
      iframeId: '#reader-iframe-plc',
      btnId: '#btn-reader-plc',
      url: './assets/plc-atlas/index.html'
    }
  };

  function ensureAtlasLoaded(targetKey) {
    const key = targetKey && READER_CONFIG[targetKey] ? targetKey : ui.activeReader;
    ui.activeReader = key;

    Object.keys(READER_CONFIG).forEach((k) => {
      const cfg = READER_CONFIG[k];
      const iframe = $(cfg.iframeId);
      const btn = $(cfg.btnId);
      const isActive = k === key;
      if (btn) {
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
      }
      if (iframe) {
        iframe.classList.toggle('hidden', !isActive);
      }
    });

    const activeCfg = READER_CONFIG[key];
    const activeIframe = $(activeCfg.iframeId);
    if (activeIframe && !ui.readerLoaded[key]) {
      const inlineMap = global.__INLINE_READERS__;
      if (inlineMap && typeof inlineMap[key] === 'string' && inlineMap[key].length > 0) {
        activeIframe.srcdoc = inlineMap[key];
      } else {
        activeIframe.src = activeCfg.url;
      }
      ui.readerLoaded[key] = true;
    }
  }

  function setAtlasFullscreen(flag) {
    ui.atlasFullscreen = Boolean(flag);
    const view = $('#view-atlas');
    const exitBtn = $('#btn-atlas-exit-fs');
    const fsBtn = $('#btn-atlas-fullscreen');
    if (view) view.classList.toggle('is-fullscreen', ui.atlasFullscreen);
    if (exitBtn) exitBtn.classList.toggle('hidden', !ui.atlasFullscreen);
    if (fsBtn) {
      fsBtn.textContent = ui.atlasFullscreen ? '退出全屏' : '全屏查看';
      fsBtn.setAttribute('aria-pressed', ui.atlasFullscreen ? 'true' : 'false');
    }
    document.body.style.overflow = ui.atlasFullscreen ? 'hidden' : '';
  }

  /* ============================================================
     TAB 1: HOME / PRACTICE HUB
     ============================================================ */
  function getFilteredHomeQuestions(bank) {
    if (!bank) return [];
    return bank.questions.filter((q) => {
      if (ui.homeTypeFilter !== 'all' && q.type !== ui.homeTypeFilter) return false;
      if (ui.homeChapterFilter !== 'all' && (q.chapter || '未分类') !== ui.homeChapterFilter) return false;
      if (ui.homeSectionFilter !== 'all' && (q.section || '') !== ui.homeSectionFilter) return false;
      return true;
    });
  }

  function renderHome() {
    const bank = store.getActiveBank();
    const hero = $('#home-hero-card');

    if (!bank) {
      hero.innerHTML = `
        <div class="hero-top">
          <div>
            <h1 class="hero-bank-title">还没有题库</h1>
            <p class="hero-bank-desc">点击下方按钮新建题库、手动录题或导入 Excel / CSV / JSON 题库。</p>
          </div>
        </div>`;
      $('#home-type-filters').innerHTML = '';
      $('#home-chapter-filters').classList.add('hidden');
      $('#home-filter-count').textContent = '0 题';
      $('#home-mistakes-count').textContent = '0';
      $('#home-favorites-count').textContent = '0';
      return;
    }

    const stats = store.getBankStats(bank.id);
    const today = store.getTodayStats();
    const pct = stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0;
    const radius = 27;
    const circumference = 2 * Math.PI * radius;
    const dashOffset = circumference * (1 - pct / 100);

    hero.innerHTML = `
      <div class="hero-top">
        <div style="min-width:0;flex:1;">
          <h1 class="hero-bank-title">${escapeHtml(bank.name)}</h1>
          <p class="hero-bank-desc">${escapeHtml(bank.description || '支持顺序、随机、背题模式与错题自动收录')}</p>
        </div>
        <div class="hero-ring-wrap" title="刷题进度 ${pct}%">
          <svg width="68" height="68" viewBox="0 0 68 68">
            <circle cx="34" cy="34" r="${radius}" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="6"/>
            <circle cx="34" cy="34" r="${radius}" fill="none" stroke="#63E6BE" stroke-width="6"
              stroke-linecap="round" stroke-dasharray="${circumference.toFixed(1)}" stroke-dashoffset="${dashOffset.toFixed(1)}"/>
          </svg>
          <span class="hero-ring-text">${pct}%</span>
        </div>
      </div>
      <div class="hero-stats">
        <div class="hero-stat-item">
          <span class="hero-stat-val">${stats.total}</span>
          <span class="hero-stat-lbl">总题数</span>
        </div>
        <div class="hero-stat-item">
          <span class="hero-stat-val">${stats.done}</span>
          <span class="hero-stat-lbl">已练习</span>
        </div>
        <div class="hero-stat-item">
          <span class="hero-stat-val">${stats.done ? stats.accuracy + '%' : '--'}</span>
          <span class="hero-stat-lbl">正确率</span>
        </div>
        <div class="hero-stat-item">
          <span class="hero-stat-val">${today.done}</span>
          <span class="hero-stat-lbl">今日刷题</span>
        </div>
      </div>
    `;

    // Type Filter Chips
    const typeCounts = { all: bank.questions.length, single: 0, multiple: 0, judge: 0, fill: 0, short: 0 };
    const chapterMap = {};
    bank.questions.forEach((q) => {
      if (typeCounts[q.type] !== undefined) typeCounts[q.type]++;
      const ch = q.chapter || '未分类';
      chapterMap[ch] = (chapterMap[ch] || 0) + 1;
    });

    if (ui.homeTypeFilter !== 'all' && !typeCounts[ui.homeTypeFilter]) {
      ui.homeTypeFilter = 'all';
    }
    const chapters = Object.keys(chapterMap);
    if (ui.homeChapterFilter !== 'all' && !chapterMap[ui.homeChapterFilter]) {
      ui.homeChapterFilter = 'all';
    }

    const typeItems = [
      { key: 'all', label: '全部题型' },
      { key: 'single', label: '单选' },
      { key: 'multiple', label: '多选' },
      { key: 'judge', label: '判断' },
      { key: 'fill', label: '填空' },
      { key: 'short', label: '简答' }
    ].filter((item) => item.key === 'all' || typeCounts[item.key] > 0);

    const typeWrap = $('#home-type-filters');
    if (typeItems.length > 2) {
      typeWrap.classList.remove('hidden');
      typeWrap.innerHTML = typeItems.map((item) => `
        <button class="filter-chip ${ui.homeTypeFilter === item.key ? 'active' : ''}" data-home-type="${item.key}" type="button">
          <span>${item.label}</span>
          <span class="chip-count">${typeCounts[item.key]}</span>
        </button>
      `).join('');
    } else {
      typeWrap.classList.add('hidden');
      typeWrap.innerHTML = '';
    }

    const chWrap = $('#home-chapter-filters');
    if (chapters.length > 1) {
      chWrap.classList.remove('hidden');
      chWrap.innerHTML = [
        `<button class="filter-chip ${ui.homeChapterFilter === 'all' ? 'active' : ''}" data-home-chapter="all" type="button">全部章节 <span class="chip-count">${bank.questions.length}</span></button>`,
        ...chapters.map((ch) => `
          <button class="filter-chip ${ui.homeChapterFilter === ch ? 'active' : ''}" data-home-chapter="${escapeHtml(ch)}" type="button">
            <span>${escapeHtml(ch)}</span>
            <span class="chip-count">${chapterMap[ch]}</span>
          </button>`)
      ].join('');
    } else {
      chWrap.classList.add('hidden');
    }

    // Second-level subsection filter when a chapter with multiple sections is chosen
    const secWrap = $('#home-section-filters');
    if (ui.homeChapterFilter !== 'all') {
      const secMap = {};
      bank.questions.forEach((q) => {
        if ((q.chapter || '未分类') === ui.homeChapterFilter && q.section) {
          secMap[q.section] = (secMap[q.section] || 0) + 1;
        }
      });
      const sections = Object.keys(secMap);
      if (ui.homeSectionFilter !== 'all' && !secMap[ui.homeSectionFilter]) {
        ui.homeSectionFilter = 'all';
      }
      if (sections.length > 1) {
        secWrap.classList.remove('hidden');
        secWrap.innerHTML = [
          `<button class="filter-chip ${ui.homeSectionFilter === 'all' ? 'active' : ''}" data-home-section="all" type="button">本章全部小节</button>`,
          ...sections.map((sec) => `
            <button class="filter-chip ${ui.homeSectionFilter === sec ? 'active' : ''}" data-home-section="${escapeHtml(sec)}" type="button">
              <span>${escapeHtml(sec)}</span>
              <span class="chip-count">${secMap[sec]}</span>
            </button>`)
        ].join('');
      } else {
        ui.homeSectionFilter = 'all';
        secWrap.classList.add('hidden');
      }
    } else {
      ui.homeSectionFilter = 'all';
      secWrap.classList.add('hidden');
    }

    const filtered = getFilteredHomeQuestions(bank);
    const p = store.getBankProgress(bank.id);
    const unansweredCount = filtered.filter((q) => !p.answered[q.id]).length;
    $('#home-filter-count').textContent = `当前命中 ${filtered.length} 题`;
    const isFullUnfiltered = ui.homeTypeFilter === 'all' && ui.homeChapterFilter === 'all' && ui.homeSectionFilter === 'all';
    $('#mode-seq-desc').textContent = (isFullUnfiltered && p.lastIndex > 0 && p.lastIndex < bank.questions.length)
      ? `续刷第 ${p.lastIndex + 1} / ${bank.questions.length} 题`
      : `按序练习 ${filtered.length} 题`;
    $('#mode-unanswered-desc').textContent = unansweredCount > 0 ? `剩余 ${unansweredCount} 题未练` : '当前范围已全部练完';

    $('#home-mistakes-count').textContent = String(stats.mistakes);
    $('#home-mistakes-sub').textContent = stats.mistakes > 0 ? '答对自动移出，逐个击破' : '当前题库暂无错题';
    $('#home-favorites-count').textContent = String(stats.favorites);
    $('#home-favorites-sub').textContent = stats.favorites > 0 ? `已收藏 ${stats.favorites} 道重点题` : '刷题时点右上角星标收藏';
  }

  /* ============================================================
     TAB 2: MISTAKES BOOK
     ============================================================ */
  function renderMistakesView() {
    $('#select-mistake-threshold').value = String(store.state.settings.mistakeRemoveThreshold);
    $('#filter-mistakes-scope').value = ui.mistakesScope;
    $('#filter-mistakes-type').value = ui.mistakesType;

    const items = store.getMistakeItems(ui.mistakesScope, ui.mistakesType);
    const threshold = Number(store.state.settings.mistakeRemoveThreshold);
    const ruleText = threshold > 0 ? `连续答对 ${threshold} 次自动移出` : '当前为仅手动移出';
    $('#mistakes-summary').textContent = `共 ${items.length} 道错题 · ${ruleText}`;

    const listEl = $('#mistakes-list');
    if (items.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">🎯</div>
          <h3>太棒了，当前没有错题！</h3>
          <p>刷题时答错的题目会自动收录到这里，方便反复攻克。</p>
          <button class="btn btn-primary btn-sm" data-action="go-home" type="button">去刷几道题</button>
        </div>`;
      return;
    }

    listEl.innerHTML = items.map(({ bank, question, meta }, idx) => `
      <article class="q-list-item">
        <div class="q-item-head">
          <div class="q-item-badges">
            <span class="type-badge type-${question.type}">${TYPE_LABELS[question.type]}</span>
            <span class="meta-pill meta-pill-danger">错 ${meta.wrongCount} 次</span>
            ${meta.consecutiveCorrect > 0 ? `<span class="meta-pill">已连对 ${meta.consecutiveCorrect} 次</span>` : ''}
            ${ui.mistakesScope === 'all' ? `<span class="meta-pill">${escapeHtml(bank.name)}</span>` : ''}
            <span class="meta-pill">${escapeHtml(question.chapter || '未分类')}</span>
            ${question.section && question.section !== question.chapter ? `<span class="meta-pill">${escapeHtml(question.section)}</span>` : ''}
          </div>
        </div>
        <div class="q-item-stem">${formatRichText(question.stem)}</div>
        <div class="q-item-answer-preview">
          <strong>标准答案：</strong>${formatInlineProse(formatStandardAnswer(question))}
        </div>
        <div class="q-item-actions">
          <button class="link-btn" data-action="practice-mistake-at" data-idx="${idx}" type="button">立即重做</button>
          <button class="link-btn link-btn-success" data-action="remove-mistake" data-qid="${question.id}" type="button">已掌握移出</button>
        </div>
      </article>
    `).join('');
  }

  /* ============================================================
     TAB 3: FAVORITES
     ============================================================ */
  function renderFavoritesView() {
    $('#filter-fav-scope').value = ui.favScope;
    $('#filter-fav-type').value = ui.favType;

    const items = store.getFavoriteItems(ui.favScope, ui.favType);
    $('#favorites-summary').textContent = `已收藏 ${items.length} 道题目，支持专项重刷与快速背诵`;

    const listEl = $('#favorites-list');
    if (items.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">⭐</div>
          <h3>收藏夹还是空的</h3>
          <p>刷题或背题时点击右上角星标，即可把高频考点加入收藏夹。</p>
          <button class="btn btn-primary btn-sm" data-action="go-home" type="button">返回刷题</button>
        </div>`;
      return;
    }

    listEl.innerHTML = items.map(({ bank, question }, idx) => `
      <article class="q-list-item">
        <div class="q-item-head">
          <div class="q-item-badges">
            <span class="type-badge type-${question.type}">${TYPE_LABELS[question.type]}</span>
            ${ui.favScope === 'all' ? `<span class="meta-pill">${escapeHtml(bank.name)}</span>` : ''}
            <span class="meta-pill">${escapeHtml(question.chapter || '未分类')}</span>
            ${question.section && question.section !== question.chapter ? `<span class="meta-pill">${escapeHtml(question.section)}</span>` : ''}
          </div>
        </div>
        <div class="q-item-stem">${formatRichText(question.stem)}</div>
        <div class="q-item-answer-preview">
          <strong>参考答案：</strong>${formatInlineProse(formatStandardAnswer(question))}
        </div>
        <div class="q-item-actions">
          <button class="link-btn" data-action="practice-fav-at" data-idx="${idx}" type="button">查看 / 练习</button>
          <button class="link-btn link-btn-danger" data-action="unfav" data-qid="${question.id}" data-bid="${bank.id}" type="button">取消收藏</button>
        </div>
      </article>
    `).join('');
  }

  /* ============================================================
     TAB 4: BANKS & QUESTION MANAGER
     ============================================================ */
  function renderBanksView() {
    const activeBank = store.getActiveBank();
    const banksEl = $('#banks-list');

    if (store.state.banks.length === 0) {
      banksEl.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">📚</div>
          <h3>暂无题库</h3>
          <p>你可以新建题库、导入 Excel/CSV/JSON 文件，或恢复内置示例题库。</p>
          <button class="btn btn-primary btn-sm" data-action="restore-samples" type="button">恢复内置示例题库</button>
        </div>`;
    } else {
      banksEl.innerHTML = store.state.banks.map((b) => {
        const st = store.getBankStats(b.id);
        const isActive = activeBank && b.id === activeBank.id;
        return `
          <div class="bank-card ${isActive ? 'active' : ''}" data-bid="${b.id}" data-bank-name="${escapeHtml(b.name)}">
            <div class="bank-card-top">
              <div style="min-width:0;flex:1;">
                <h3 class="bank-card-name">
                  ${escapeHtml(b.name)}
                  ${isActive ? '<span class="type-badge type-single">当前使用</span>' : ''}
                </h3>
                <p class="bank-card-desc">${escapeHtml(b.description || '自定义题库')}</p>
              </div>
            </div>
            <div class="bank-card-meta">
              <span>共 ${st.total} 题</span>
              <span>已练 ${st.done} 题</span>
              <span>正确率 ${st.done ? st.accuracy + '%' : '--'}</span>
              <span>错题 ${st.mistakes}</span>
            </div>
            <div class="bank-card-actions">
              ${!isActive ? `<button class="link-btn" data-action="select-bank" data-bid="${b.id}" aria-label="切换使用 ${escapeHtml(b.name)}" type="button">切换使用</button>` : ''}
              <button class="link-btn" data-action="edit-bank" data-bid="${b.id}" aria-label="重命名 ${escapeHtml(b.name)}" type="button">重命名</button>
              <button class="link-btn" data-action="reset-bank" data-bid="${b.id}" aria-label="重置进度 ${escapeHtml(b.name)}" type="button">重置进度</button>
              <button class="link-btn link-btn-danger" data-action="delete-bank" data-bid="${b.id}" aria-label="删除 ${escapeHtml(b.name)}" type="button">删除</button>
            </div>
          </div>`;
      }).join('');
    }

    const qListEl = $('#manage-q-list');
    if (!activeBank) {
      $('#manage-q-heading').textContent = '题目列表';
      $('#manage-q-count').textContent = '0 题';
      qListEl.innerHTML = '';
      return;
    }

    $('#manage-q-heading').textContent = `《${activeBank.name}》题目列表`;
    const kw = ui.manageSearch.trim().toLowerCase();
    const filtered = activeBank.questions.filter((q) => {
      if (ui.manageType !== 'all' && q.type !== ui.manageType) return false;
      if (!kw) return true;
      const hay = `${q.stem} ${q.chapter || ''} ${q.explanation || ''} ${formatStandardAnswer(q)}`.toLowerCase();
      return hay.includes(kw);
    });
    $('#manage-q-count').textContent = `${filtered.length} / ${activeBank.questions.length} 题`;

    if (filtered.length === 0) {
      qListEl.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">📝</div>
          <h3>没有匹配的题目</h3>
          <p>点击上方“+ 手动录题”或“导入题库”快速添加题目。</p>
        </div>`;
      return;
    }

    const visibleList = filtered.slice(0, ui.manageLimit);
    qListEl.innerHTML = visibleList.map((q, idx) => `
      <article class="q-list-item">
        <div class="q-item-head">
          <div class="q-item-badges">
            <span class="meta-pill">#${idx + 1}</span>
            <span class="type-badge type-${q.type}">${TYPE_LABELS[q.type]}</span>
            <span class="meta-pill">${escapeHtml(q.chapter || '未分类')}</span>
            ${q.section && q.section !== q.chapter ? `<span class="meta-pill">${escapeHtml(q.section)}</span>` : ''}
          </div>
        </div>
        <div class="q-item-stem">${formatRichText(q.stem)}</div>
        <div class="q-item-answer-preview">
          <strong>答案：</strong>${formatInlineProse(formatStandardAnswer(q))}
        </div>
        <div class="q-item-actions">
          <button class="link-btn" data-action="edit-question" data-bid="${activeBank.id}" data-qid="${q.id}" type="button">编辑</button>
          <button class="link-btn link-btn-danger" data-action="delete-question" data-bid="${activeBank.id}" data-qid="${q.id}" type="button">删除</button>
        </div>
      </article>
    `).join('') + (filtered.length > visibleList.length
      ? `<button class="btn btn-soft btn-block" data-action="load-more-manage" type="button">加载更多题目（已显示 ${visibleList.length} / ${filtered.length}）</button>`
      : '');
  }

  /* ============================================================
     PRACTICE / RECITE ENGINE
     ============================================================ */
  function buildQueueEntries(items) {
    const letters = 'ABCDEFGH';
    const shouldShuffleOpts = Boolean(store.state.settings.shuffleOptions);
    return items.map(({ bankId, question }) => {
      let displayOptions = null;
      if (question.type === 'single' || question.type === 'multiple') {
        const base = (question.options || []).map((o) => ({ origKey: o.key, text: o.text }));
        const ordered = shouldShuffleOpts ? shuffleArray(base) : base;
        displayOptions = ordered.map((o, i) => ({
          displayKey: shouldShuffleOpts ? (letters[i] || o.origKey) : o.origKey,
          origKey: o.origKey,
          text: o.text
        }));
      }
      return { bankId, question, displayOptions };
    });
  }

  function startPracticeSession({ source, viewMode, title, items, startIndex, persistSeqBankId }) {
    if (!items || items.length === 0) {
      showToast('当前筛选范围内没有可练习的题目', 'danger');
      return;
    }
    clearAutoNextTimer();
    const queue = buildQueueEntries(items);
    const safeIdx = Math.max(0, Math.min(startIndex || 0, queue.length - 1));
    ui.session = {
      source,
      viewMode: viewMode || 'quiz',
      title: title || '刷题练习',
      persistSeqBankId: persistSeqBankId || null,
      queue,
      index: safeIdx,
      results: {},
      pendingMulti: {},
      pendingFill: {},
      pendingShort: {},
      statsAddedMistakes: 0,
      statsRemovedMistakes: 0
    };

    $('#practice-view').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    renderPracticeQuestion();
  }

  function closePracticeSession() {
    clearAutoNextTimer();
    ui.session = null;
    $('#practice-view').classList.add('hidden');
    document.body.style.overflow = '';
    renderAll();
  }

  function clearAutoNextTimer() {
    if (ui.autoNextTimer) {
      clearTimeout(ui.autoNextTimer);
      ui.autoNextTimer = null;
    }
  }

  function getCurrentEntry() {
    if (!ui.session) return null;
    return ui.session.queue[ui.session.index] || null;
  }

  function isDualReciteActive() {
    return Boolean(
      ui.session &&
      ui.session.viewMode === 'recite' &&
      window.innerWidth >= 960 &&
      store.state.settings.reciteDualView !== false
    );
  }

  function getPracticeStep() {
    return isDualReciteActive() ? 2 : 1;
  }

  function stepPractice(deltaDir) {
    const s = ui.session;
    if (!s) return;
    const step = getPracticeStep();
    if (deltaDir > 0) {
      const next = s.index + step;
      if (next >= s.queue.length) {
        openSessionSummaryModal();
      } else {
        goToPracticeIndex(next, 1);
      }
    } else {
      if (s.index <= 0) {
        showToast('已经是第一题了');
      } else {
        goToPracticeIndex(Math.max(0, s.index - step), -1);
      }
    }
  }

  function toggleTabletAside() {
    const next = !store.state.settings.asideCollapsed;
    store.updateSettings({ asideCollapsed: next });
    if (ui.session) {
      syncPracticeChromeControls();
      renderPracticeTabletAside();
    }
  }

  function toggleReciteDualView() {
    const next = store.state.settings.reciteDualView === false;
    store.updateSettings({ reciteDualView: next });
    if (ui.session) {
      renderPracticeQuestion();
      showToast(next ? '已切换为双题并排背题' : '已切换为单题聚焦背题');
    }
  }

  function syncPracticeChromeControls() {
    const s = ui.session;
    if (!s) return;
    const isRecite = s.viewMode === 'recite';
    const isWide = window.innerWidth >= 960;
    const dualBtn = $('#btn-toggle-dual');
    if (dualBtn) {
      const showDualToggle = isRecite && isWide;
      dualBtn.classList.toggle('hidden', !showDualToggle);
      const dualOn = store.state.settings.reciteDualView !== false;
      dualBtn.classList.toggle('active', dualOn);
      dualBtn.textContent = dualOn ? '双题并排' : '单题模式';
    }

    const collapsed = Boolean(store.state.settings.asideCollapsed);
    const aside = $('#practice-tablet-aside');
    if (aside) aside.classList.toggle('collapsed', collapsed);

    const asideBtn = $('#btn-toggle-aside');
    const asideLbl = $('#label-toggle-aside');
    if (asideBtn) asideBtn.classList.toggle('active', !collapsed);
    if (asideLbl) asideLbl.textContent = collapsed ? '展开答题卡' : '收起答题卡';
  }

  function buildReciteCardHtml(entry, idx, total) {
    const { bankId, question: q, displayOptions } = entry;
    const isFav = store.isFavorite(q.id);
    const mistakeRec = store.state.mistakes[q.id];
    const mistakeBadgeHtml = mistakeRec
      ? `<span class="meta-pill meta-pill-danger">错 ${mistakeRec.wrongCount} 次</span>`
      : '';

    let stemHtml = formatRichText(q.stem);
    if (q.type === 'fill') {
      stemHtml = formatFillStem(q.stem, q.answer, [], true);
    }

    let bodyHtml = '';
    if (q.type === 'single' && displayOptions) {
      bodyHtml = `<div class="options-list">
        ${displayOptions.map((opt) => {
          const isStd = opt.origKey === q.answer;
          return `
            <button class="option-btn ${isStd ? 'correct' : ''}" disabled type="button">
              <span class="option-key">${escapeHtml(opt.displayKey)}</span>
              <span class="option-text">${formatRichText(opt.text)}</span>
              ${isStd ? '<span class="option-status-tag">✓ 正确</span>' : ''}
            </button>`;
        }).join('')}
      </div>`;
    } else if (q.type === 'multiple' && displayOptions) {
      const stdSet = new Set(Array.isArray(q.answer) ? q.answer : []);
      bodyHtml = `<div class="options-list">
        ${displayOptions.map((opt) => {
          const isStd = stdSet.has(opt.origKey);
          return `
            <button class="option-btn is-multiple ${isStd ? 'correct' : ''}" disabled type="button">
              <span class="option-key">${escapeHtml(opt.displayKey)}</span>
              <span class="option-text">${formatRichText(opt.text)}</span>
              ${isStd ? '<span class="option-status-tag">✓ 正确答案</span>' : ''}
            </button>`;
        }).join('')}
      </div>`;
    } else if (q.type === 'judge') {
      const items = [
        { val: true, symbol: '✓', label: '正确' },
        { val: false, symbol: '✗', label: '错误' }
      ];
      bodyHtml = `<div class="judge-grid">
        ${items.map((it) => `
          <button class="judge-btn ${it.val === q.answer ? 'correct' : ''}" disabled type="button">
            <span class="judge-symbol">${it.symbol}</span>
            <span>${it.label}</span>
          </button>`).join('')}
      </div>`;
    }

    let stdAnswerDisplay = formatStandardAnswer(q);
    if ((q.type === 'single' || q.type === 'multiple') && displayOptions) {
      const keyMap = {};
      displayOptions.forEach((o) => { keyMap[o.origKey] = o.displayKey; });
      if (q.type === 'single') {
        const match = displayOptions.find((o) => o.origKey === q.answer);
        if (match) {
          stdAnswerDisplay = (match.text.includes('```') || match.text.includes('\n'))
            ? `选项 ${match.displayKey}`
            : `${match.displayKey}. ${match.text}`;
        }
      } else {
        const mapped = (Array.isArray(q.answer) ? q.answer : []).map((k) => keyMap[k] || k).sort();
        stdAnswerDisplay = mapped.join('、');
      }
    }

    let shortAnsHtml = formatInlineProse(stdAnswerDisplay);
    let kwChipsHtml = '';
    if (q.type === 'short') {
      const kwRes = highlightKeywords(q.answer || '', q.keywords || [], '');
      shortAnsHtml = kwRes.html;
      if (kwRes.chipsHtml) {
        kwChipsHtml = `<div class="feedback-row">
          <span class="feedback-label">核心得分点</span>
          <div class="keyword-chips">${kwRes.chipsHtml}</div>
        </div>`;
      }
    }

    return `
      <article class="question-card">
        <div class="q-meta-bar">
          <div class="q-meta-left">
            <span class="meta-pill" style="font-weight:750;color:var(--primary);border-color:var(--primary-border);background:var(--primary-soft);">第 ${idx + 1} / ${total} 题</span>
            <span class="type-badge type-${q.type}">${TYPE_LABELS[q.type]}</span>
            <span class="meta-pill">${escapeHtml(q.chapter || '未分类')}</span>
            ${q.section && q.section !== q.chapter ? `<span class="meta-pill">${escapeHtml(q.section)}</span>` : ''}
            ${mistakeBadgeHtml}
          </div>
          <button class="card-fav-mini ${isFav ? 'starred' : ''}" data-card-fav-qid="${q.id}" data-card-fav-bid="${bankId}" title="${isFav ? '取消收藏' : '收藏本题'}" type="button">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
            </svg>
          </button>
        </div>
        <div class="q-stem">${stemHtml}</div>
        ${bodyHtml}
        <div class="feedback-panel">
          <div class="feedback-banner is-recite">
            <span>📖 参考答案与解析</span>
          </div>
          <div class="feedback-content">
            <div class="feedback-row">
              <span class="feedback-label">参考答案</span>
              <div class="std-answer-text">${shortAnsHtml}</div>
            </div>
            ${kwChipsHtml}
            <div class="feedback-row">
              <span class="feedback-label">答案解析</span>
              <div class="explanation-text">${q.explanation ? formatRichText(q.explanation) : '暂无解析（可在题库管理中编辑补充）'}</div>
            </div>
          </div>
        </div>
      </article>`;
  }

  function renderPracticeQuestion(slideDirection) {
    const s = ui.session;
    const entry = getCurrentEntry();
    if (!s || !entry) return;

    const { bankId, question: q, displayOptions } = entry;
    const isRecite = s.viewMode === 'recite';
    const dualActive = isDualReciteActive();
    const res = s.results[q.id] || null;
    const showAnswer = isRecite || Boolean(res && res.submitted);

    // Header controls
    $('#btn-seg-quiz').classList.toggle('active', !isRecite);
    $('#btn-seg-quiz').setAttribute('aria-pressed', !isRecite ? 'true' : 'false');
    $('#btn-seg-recite').classList.toggle('active', isRecite);
    $('#btn-seg-recite').setAttribute('aria-pressed', isRecite ? 'true' : 'false');
    syncPracticeChromeControls();

    const isFav = store.isFavorite(q.id);
    $('#btn-practice-fav').classList.toggle('starred', isFav);

    const hasSecond = dualActive && s.index + 1 < s.queue.length;
    const visibleEnd = hasSecond ? s.index + 2 : s.index + 1;
    const pct = (visibleEnd / s.queue.length) * 100;
    $('#practice-progress-fill').style.width = `${pct}%`;
    $('#practice-counter').textContent = hasSecond
      ? `${s.index + 1}-${s.index + 2} / ${s.queue.length}`
      : `${s.index + 1} / ${s.queue.length}`;

    $('#btn-prev-q').disabled = s.index === 0;
    const isLast = visibleEnd >= s.queue.length;
    $('#btn-prev-q').textContent = dualActive ? '上两题' : '上一题';
    $('#btn-next-q').textContent = isLast
      ? (isRecite ? '完成背诵' : '完成结算')
      : (dualActive ? '下两题' : '下一题');

    if (dualActive) {
      const pair = [entry];
      if (hasSecond) pair.push(s.queue[s.index + 1]);
      const wrap = $('#practice-card-wrap');
      wrap.innerHTML = `
        <div class="dual-recite-grid ${pair.length === 1 ? 'is-single' : ''}">
          ${pair.map((item, offset) => buildReciteCardHtml(item, s.index + offset, s.queue.length)).join('')}
        </div>
      `;

      if (slideDirection) {
        wrap.style.transition = 'none';
        wrap.style.opacity = '0.35';
        wrap.style.transform = `translateX(${slideDirection > 0 ? 22 : -22}px)`;
        requestAnimationFrame(() => {
          wrap.style.transition = 'transform 0.18s ease, opacity 0.18s ease';
          wrap.style.opacity = '1';
          wrap.style.transform = 'translateX(0)';
        });
      }

      $('#practice-swipe-area').scrollTop = 0;
      if (s.persistSeqBankId) store.setLastIndex(s.persistSeqBankId, s.index);

      wrap.querySelectorAll('[data-card-fav-qid]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const qid = btn.dataset.cardFavQid;
          const bid = btn.dataset.cardFavBid;
          const nowFav = store.toggleFavorite(bid, qid);
          btn.classList.toggle('starred', nowFav);
          if (qid === q.id) $('#btn-practice-fav').classList.toggle('starred', nowFav);
          updateGlobalChrome();
          showToast(nowFav ? '⭐ 已加入收藏夹' : '已取消收藏');
        });
      });

      renderPracticeTabletAside();
      return;
    }

    // Mistake meta badge
    const mistakeRec = store.state.mistakes[q.id];
    const threshold = Number(store.state.settings.mistakeRemoveThreshold);
    let mistakeBadgeHtml = '';
    if (mistakeRec) {
      const rem = threshold > 0 ? Math.max(1, threshold - (mistakeRec.consecutiveCorrect || 0)) : 0;
      const tip = rem > 0 ? `错 ${mistakeRec.wrongCount} 次 · 再对 ${rem} 次移出` : `错 ${mistakeRec.wrongCount} 次`;
      mistakeBadgeHtml = `<span class="meta-pill meta-pill-danger">${tip}</span>`;
    }

    // Stem rendering
    let stemHtml = formatRichText(q.stem);
    if (q.type === 'fill') {
      const fillDraft = s.pendingFill[q.id] || [];
      stemHtml = formatFillStem(q.stem, q.answer, res ? res.userAnswer : fillDraft, showAnswer);
    }

    // Interactive Body by Question Type
    let bodyHtml = '';

    if (q.type === 'single') {
      const userChoice = res ? res.userAnswer : null;
      bodyHtml = `<div class="options-list">
        ${displayOptions.map((opt) => {
          let cls = 'option-btn';
          let tag = '';
          if (showAnswer) {
            const isStd = opt.origKey === q.answer;
            const isChosen = userChoice === opt.origKey;
            if (isStd) {
              cls += ' correct';
              tag = '<span class="option-status-tag">✓ 正确</span>';
            } else if (isChosen && !isStd) {
              cls += ' wrong';
              tag = '<span class="option-status-tag">✗ 你的选择</span>';
            }
          }
          return `
            <button class="${cls}" data-opt-key="${opt.origKey}" ${showAnswer ? 'disabled' : ''} type="button">
              <span class="option-key">${escapeHtml(opt.displayKey)}</span>
              <span class="option-text">${formatRichText(opt.text)}</span>
              ${tag}
            </button>`;
        }).join('')}
      </div>`;
    } else if (q.type === 'multiple') {
      const selectedSet = res
        ? new Set(res.userAnswer || [])
        : (s.pendingMulti[q.id] || new Set());
      const stdSet = new Set(Array.isArray(q.answer) ? q.answer : []);

      bodyHtml = `<div class="options-list">
        ${displayOptions.map((opt) => {
          let cls = 'option-btn is-multiple';
          let tag = '';
          const isChosen = selectedSet.has(opt.origKey);
          const isStd = stdSet.has(opt.origKey);

          if (showAnswer) {
            if (isRecite) {
              if (isStd) {
                cls += ' correct';
                tag = '<span class="option-status-tag">✓ 正确答案</span>';
              }
            } else if (isChosen && isStd) {
              cls += ' correct';
              tag = '<span class="option-status-tag">✓ 选对</span>';
            } else if (isChosen && !isStd) {
              cls += ' wrong';
              tag = '<span class="option-status-tag">✗ 错选</span>';
            } else if (!isChosen && isStd) {
              cls += ' missed';
              tag = '<span class="option-status-tag">! 漏选</span>';
            }
          } else if (isChosen) {
            cls += ' selected';
          }

          return `
            <button class="${cls}" data-multi-key="${opt.origKey}" ${showAnswer ? 'disabled' : ''} type="button">
              <span class="option-key">${escapeHtml(opt.displayKey)}</span>
              <span class="option-text">${formatRichText(opt.text)}</span>
              ${tag}
            </button>`;
        }).join('')}
      </div>
      ${!showAnswer ? `
        <div class="submit-action-row">
          <button class="btn btn-primary btn-block" id="btn-submit-multi" ${selectedSet.size === 0 ? 'disabled' : ''} type="button">
            确认提交（已选 ${selectedSet.size} 项）
          </button>
        </div>` : ''}`;
    } else if (q.type === 'judge') {
      const userVal = res ? res.userAnswer : null;
      const items = [
        { val: true, symbol: '✓', label: '正确' },
        { val: false, symbol: '✗', label: '错误' }
      ];
      bodyHtml = `<div class="judge-grid">
        ${items.map((it) => {
          let cls = 'judge-btn';
          if (showAnswer) {
            if (it.val === q.answer) cls += ' correct';
            else if (res && userVal === it.val && it.val !== q.answer) cls += ' wrong';
          }
          return `
            <button class="${cls}" data-judge-val="${it.val}" ${showAnswer ? 'disabled' : ''} type="button">
              <span class="judge-symbol">${it.symbol}</span>
              <span>${it.label}</span>
            </button>`;
        }).join('')}
      </div>`;
    } else if (q.type === 'fill') {
      const blanks = Array.isArray(q.answer) ? q.answer : [String(q.answer || '')];
      const draft = s.pendingFill[q.id] || blanks.map(() => '');
      const vals = res ? (res.userAnswer || []) : draft;

      if (!isRecite) {
        bodyHtml = `<div class="fill-inputs-wrap">
          ${blanks.map((_, i) => {
            let inputCls = 'text-input';
            if (res && res.submitted) {
              const blankOk = res.overridden || (res.perBlank && res.perBlank[i]);
              inputCls += blankOk ? ' is-correct' : ' is-wrong';
            }
            return `
              <div class="fill-input-row">
                <span class="fill-index-badge">第 ${i + 1} 空</span>
                <input type="text" class="${inputCls}" data-fill-idx="${i}"
                  value="${escapeHtml(vals[i] || '')}"
                  placeholder="请输入第 ${i + 1} 空答案..."
                  ${showAnswer ? 'disabled' : ''}>
              </div>`;
          }).join('')}
        </div>
        ${!showAnswer ? `
          <div class="submit-action-row">
            <button class="btn btn-primary btn-block" id="btn-submit-fill" type="button">提交核对答案</button>
          </div>` : ''}`;
      }
    } else if (q.type === 'short') {
      const draftText = s.pendingShort[q.id] || '';
      const revealedShort = Boolean(res && res.revealedShort);
      if (!isRecite) {
        bodyHtml = `<div class="short-answer-wrap">
          <textarea class="text-area" id="input-short-answer" rows="4"
            placeholder="可选：写下你的答题要点，或心算后直接点下方查看参考答案..."
            ${showAnswer ? 'disabled' : ''}>${escapeHtml(draftText)}</textarea>
          ${!showAnswer && !revealedShort ? `
            <button class="btn btn-primary btn-block" id="btn-reveal-short" type="button">查看参考答案并自评</button>` : ''}
          ${!showAnswer && revealedShort ? renderShortRevealBox(q, draftText) : ''}
        </div>`;
      }
    }

    // Answer & Explanation Feedback Panel
    let feedbackHtml = '';
    if (showAnswer) {
      let bannerCls = 'is-recite';
      let bannerTitle = '📖 背题模式 · 参考答案与解析';
      let bannerExtra = '';

      if (!isRecite && res) {
        if (res.isCorrect) {
          bannerCls = 'is-correct';
          bannerTitle = res.overridden ? '✅ 已自判为正确' : '✅ 回答正确！';
        } else {
          bannerCls = 'is-wrong';
          bannerTitle = '❌ 回答有误';
          if (q.type === 'fill') {
            bannerExtra = `<button class="link-btn link-btn-success" id="btn-override-fill-ok" type="button">同义表达 · 判我对</button>`;
          }
        }
      }

      // Display formatted standard answer (with remapped letters if options were shuffled)
      let stdAnswerDisplay = formatStandardAnswer(q);
      if ((q.type === 'single' || q.type === 'multiple') && displayOptions) {
        const keyMap = {};
        displayOptions.forEach((o) => { keyMap[o.origKey] = o.displayKey; });
        if (q.type === 'single') {
          const match = displayOptions.find((o) => o.origKey === q.answer);
          if (match) {
            stdAnswerDisplay = (match.text.includes('```') || match.text.includes('\n'))
              ? `选项 ${match.displayKey}`
              : `${match.displayKey}. ${match.text}`;
          }
        } else {
          const mapped = (Array.isArray(q.answer) ? q.answer : []).map((k) => keyMap[k] || k).sort();
          stdAnswerDisplay = mapped.join('、');
        }
      }

      let shortAnsHtml = formatInlineProse(stdAnswerDisplay);
      let kwChipsHtml = '';
      if (q.type === 'short') {
        const draftText = s.pendingShort[q.id] || '';
        const kwRes = highlightKeywords(q.answer || '', q.keywords || [], draftText);
        shortAnsHtml = kwRes.html;
        if (kwRes.chipsHtml) {
          kwChipsHtml = `<div class="feedback-row">
            <span class="feedback-label">核心得分点${draftText.trim() ? '（绿色为已命中）' : ''}</span>
            <div class="keyword-chips">${kwRes.chipsHtml}</div>
          </div>`;
        }
      }

      let mistakeNoticeHtml = '';
      if (!isRecite && res && res.mistakeEvent) {
        const ev = res.mistakeEvent;
        if (ev.action === 'removed') {
          mistakeNoticeHtml = `
            <div class="mistake-notice cleared">
              <span>🎉 恭喜掌握！本题已自动移出错题本</span>
              <button class="link-btn" id="btn-undo-mistake-remove" type="button">仍需巩固</button>
            </div>`;
        } else if (ev.action === 'progress') {
          mistakeNoticeHtml = `
            <div class="mistake-notice progress">
              <span>💪 错题复刷正确！再连续答对 ${ev.remaining} 次将自动移出错题本</span>
            </div>`;
        } else if (ev.action === 'added' || ev.action === 'updated') {
          mistakeNoticeHtml = `
            <div class="mistake-notice added">
              <span>📌 已自动收录到错题本（累计错 ${ev.wrongCount} 次）</span>
            </div>`;
        }
      }

      feedbackHtml = `
        <div class="feedback-panel">
          <div class="feedback-banner ${bannerCls}">
            <span>${bannerTitle}</span>
            ${bannerExtra}
          </div>
          <div class="feedback-content">
            <div class="feedback-row">
              <span class="feedback-label">参考答案</span>
              <div class="std-answer-text">${shortAnsHtml}</div>
            </div>
            ${kwChipsHtml}
            <div class="feedback-row">
              <span class="feedback-label">答案解析</span>
              <div class="explanation-text">${q.explanation ? formatRichText(q.explanation) : '暂无解析（可在题库管理中编辑补充）'}</div>
            </div>
            ${mistakeNoticeHtml}
          </div>
        </div>`;
    }

    const wrap = $('#practice-card-wrap');
    wrap.innerHTML = `
      <article class="question-card">
        <div class="q-meta-bar">
          <div class="q-meta-left">
            <span class="type-badge type-${q.type}">${TYPE_LABELS[q.type]}</span>
            <span class="meta-pill">${escapeHtml(q.chapter || '未分类')}</span>
            ${q.section && q.section !== q.chapter ? `<span class="meta-pill">${escapeHtml(q.section)}</span>` : ''}
            ${mistakeBadgeHtml}
          </div>
          ${s.title !== q.section && s.title !== q.chapter ? `<span class="q-mode-tag">${escapeHtml(s.title)}</span>` : ''}
        </div>
        <div class="q-stem">${stemHtml}</div>
        ${bodyHtml}
        ${feedbackHtml}
      </article>
      <p class="swipe-tip">提示：手机端可左右滑动切题 · 点顶部可随时切换做题/背题</p>
    `;

    if (slideDirection) {
      wrap.style.transition = 'none';
      wrap.style.opacity = '0.35';
      wrap.style.transform = `translateX(${slideDirection > 0 ? 22 : -22}px)`;
      requestAnimationFrame(() => {
        wrap.style.transition = 'transform 0.18s ease, opacity 0.18s ease';
        wrap.style.opacity = '1';
        wrap.style.transform = 'translateX(0)';
      });
    }

    $('#practice-swipe-area').scrollTop = 0;

    if (s.persistSeqBankId) {
      store.setLastIndex(s.persistSeqBankId, s.index);
    }

    bindPracticeCardEvents();
    renderPracticeTabletAside();
  }

  function renderPracticeTabletAside() {
    const aside = $('#practice-tablet-aside');
    const s = ui.session;
    if (!aside || !s) return;
    if (window.innerWidth < 960) {
      aside.innerHTML = '';
      return;
    }

    let correct = 0;
    let wrong = 0;
    s.queue.forEach((entry) => {
      const r = s.results[entry.question.id];
      if (r && r.submitted) {
        if (r.isCorrect) correct++;
        else wrong++;
      }
    });
    const unanswered = s.queue.length - correct - wrong;

    const dualActive = isDualReciteActive();
    const hasSecond = dualActive && s.index + 1 < s.queue.length;
    const countLabel = hasSecond
      ? `${s.index + 1}-${s.index + 2} / ${s.queue.length}`
      : `${s.index + 1} / ${s.queue.length}`;

    aside.classList.toggle('collapsed', Boolean(store.state.settings.asideCollapsed));
    aside.innerHTML = `
      <div class="aside-head">
        <div class="aside-title-row">
          <strong>答题卡</strong>
          <div style="display:flex;align-items:center;gap:8px;">
            <span>${countLabel}</span>
            <button class="aside-collapse-btn" id="btn-aside-collapse" type="button" title="收起答题卡">»</button>
          </div>
        </div>
        <div class="aside-stats">
          <div class="aside-stat-pill" style="color:var(--success-text);">✓ ${correct}</div>
          <div class="aside-stat-pill" style="color:var(--danger-text);">✗ ${wrong}</div>
          <div class="aside-stat-pill" style="color:var(--text-muted);">○ ${unanswered}</div>
        </div>
      </div>
      <div class="aside-grid-wrap">
        <div class="answer-sheet-grid">
          ${s.queue.map((entry, idx) => {
            const r = s.results[entry.question.id];
            let cls = 'sheet-cell';
            if (idx === s.index || (hasSecond && idx === s.index + 1)) cls += ' current';
            if (r && r.submitted) cls += r.isCorrect ? ' correct' : ' wrong';
            return `<button class="${cls}" data-aside-jump="${idx}" type="button">${idx + 1}</button>`;
          }).join('')}
        </div>
      </div>
      <div class="aside-foot">
        <button class="btn btn-primary btn-block btn-sm" id="btn-aside-finish" type="button">查看本次练习结算</button>
      </div>
    `;

    const curCell = aside.querySelector('.sheet-cell.current');
    if (curCell && typeof curCell.scrollIntoView === 'function') {
      curCell.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
    const collapseBtn = aside.querySelector('#btn-aside-collapse');
    if (collapseBtn) collapseBtn.addEventListener('click', toggleTabletAside);
    aside.querySelectorAll('[data-aside-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = Number(btn.dataset.asideJump);
        goToPracticeIndex(target, target >= s.index ? 1 : -1);
      });
    });
    const finishBtn = aside.querySelector('#btn-aside-finish');
    if (finishBtn) finishBtn.addEventListener('click', openSessionSummaryModal);
  }

  function highlightKeywords(answerText, keywords, userText) {
    const cleanUser = (userText || '').toLowerCase();
    let html = formatRichText(answerText);
    if (!keywords || !keywords.length) return { html, chipsHtml: '' };

    const hitSet = new Set();
    const escapedList = [];
    keywords.forEach((kw) => {
      if (cleanUser && cleanUser.includes(kw.toLowerCase())) {
        hitSet.add(kw);
      }
      const escapedKw = escapeHtml(kw).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (escapedKw) escapedList.push(escapedKw);
    });

    if (escapedList.length) {
      // Single-pass longest-first regex avoids nested spans when one keyword is a substring of another
      escapedList.sort((a, b) => b.length - a.length);
      const kwRe = new RegExp(escapedList.join('|'), 'gi');
      html = html.split(/(<[^>]+>)/g).map((part) => {
        if (part.startsWith('<')) return part;
        return part.replace(kwRe, (m) => `<span class="kw-highlight">${m}</span>`);
      }).join('');
    }

    const chipsHtml = keywords.map((kw) => {
      const hit = hitSet.has(kw);
      return `<span class="kw-chip ${hit ? 'hit' : ''}">${hit ? '✓ ' : ''}${escapeHtml(kw)}</span>`;
    }).join('');

    return { html, chipsHtml };
  }

  function renderShortRevealBox(q, draftText) {
    const kwRes = highlightKeywords(q.answer || '', q.keywords || [], draftText);
    return `
      <div class="feedback-panel" style="margin-top:4px;">
        <div class="feedback-banner is-recite">
          <span>请对照参考答案自评掌握情况</span>
        </div>
        <div class="feedback-content">
          <div class="feedback-row">
            <span class="feedback-label">参考答案</span>
            <div class="std-answer-text">${kwRes.html}</div>
          </div>
          ${kwRes.chipsHtml ? `
            <div class="feedback-row">
              <span class="feedback-label">核心得分点${draftText.trim() ? '（绿色为已命中）' : ''}</span>
              <div class="keyword-chips">${kwRes.chipsHtml}</div>
            </div>` : ''}
          ${q.explanation ? `
            <div class="feedback-row">
              <span class="feedback-label">补充解析</span>
              <div class="explanation-text">${formatRichText(q.explanation)}</div>
            </div>` : ''}
          <div class="self-grade-bar" style="margin-top:14px;">
            <button class="btn btn-success" id="btn-short-pass" type="button">✅ 已掌握（答对）</button>
            <button class="btn btn-danger" id="btn-short-fail" type="button">❌ 未掌握（入错题）</button>
          </div>
        </div>
      </div>`;
  }

  function submitCurrentAnswer(userAnswer, overrideCorrect) {
    const s = ui.session;
    const entry = getCurrentEntry();
    if (!s || !entry) return;
    const { bankId, question: q } = entry;

    const evalRes = overrideCorrect !== undefined
      ? { isCorrect: Boolean(overrideCorrect), perBlank: null }
      : store.evaluateAnswer(q, userAnswer);

    const mistakeEvent = store.recordAnswer(bankId, q.id, evalRes.isCorrect, userAnswer);
    if (mistakeEvent.action === 'added') s.statsAddedMistakes++;
    if (mistakeEvent.action === 'removed') s.statsRemovedMistakes++;

    s.results[q.id] = {
      submitted: true,
      isCorrect: evalRes.isCorrect,
      userAnswer,
      perBlank: evalRes.perBlank || null,
      mistakeEvent,
      overridden: overrideCorrect !== undefined
    };

    renderPracticeQuestion();

    if (evalRes.isCorrect && store.state.settings.autoNextOnCorrect && (q.type === 'single' || q.type === 'judge')) {
      clearAutoNextTimer();
      ui.autoNextTimer = setTimeout(() => {
        if (ui.session && ui.session.viewMode === 'quiz' && ui.session.index < ui.session.queue.length - 1) {
          goToPracticeIndex(ui.session.index + 1, 1);
        }
      }, 720);
    }
  }

  function bindPracticeCardEvents() {
    const s = ui.session;
    const entry = getCurrentEntry();
    if (!s || !entry) return;
    const { bankId, question: q } = entry;

    // Single choice
    $$('[data-opt-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        submitCurrentAnswer(btn.dataset.optKey);
      });
    });

    // Multiple choice toggle
    $$('[data-multi-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!s.pendingMulti[q.id]) s.pendingMulti[q.id] = new Set();
        const set = s.pendingMulti[q.id];
        const key = btn.dataset.multiKey;
        if (set.has(key)) set.delete(key);
        else set.add(key);
        renderPracticeQuestion();
      });
    });

    const submitMultiBtn = $('#btn-submit-multi');
    if (submitMultiBtn) {
      submitMultiBtn.addEventListener('click', () => {
        const chosen = Array.from(s.pendingMulti[q.id] || []);
        if (chosen.length === 0) return;
        submitCurrentAnswer(chosen);
      });
    }

    // Judge choice
    $$('[data-judge-val]').forEach((btn) => {
      btn.addEventListener('click', () => {
        submitCurrentAnswer(btn.dataset.judgeVal === 'true');
      });
    });

    // Fill inputs
    const fillInputs = $$('[data-fill-idx]');
    if (fillInputs.length) {
      if (!s.pendingFill[q.id]) {
        s.pendingFill[q.id] = (Array.isArray(q.answer) ? q.answer : ['']).map(() => '');
      }
      fillInputs.forEach((inp) => {
        inp.addEventListener('input', () => {
          s.pendingFill[q.id][Number(inp.dataset.fillIdx)] = inp.value;
        });
        inp.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            submitCurrentAnswer([...(s.pendingFill[q.id] || [])]);
          }
        });
      });
    }

    const submitFillBtn = $('#btn-submit-fill');
    if (submitFillBtn) {
      submitFillBtn.addEventListener('click', () => {
        submitCurrentAnswer([...(s.pendingFill[q.id] || [])]);
      });
    }

    // Override fill as correct
    const overrideBtn = $('#btn-override-fill-ok');
    if (overrideBtn) {
      overrideBtn.addEventListener('click', () => {
        const prevRes = s.results[q.id];
        // Remove newly added mistake if it was just added on this attempt, and re-record as correct
        if (prevRes && prevRes.mistakeEvent && prevRes.mistakeEvent.action === 'added') {
          store.removeMistake(q.id);
        }
        submitCurrentAnswer(prevRes ? prevRes.userAnswer : [], true);
        showToast('已手动判定为正确', 'success');
      });
    }

    // Short answer
    const shortArea = $('#input-short-answer');
    if (shortArea) {
      shortArea.addEventListener('input', () => {
        s.pendingShort[q.id] = shortArea.value;
      });
    }

    const revealShortBtn = $('#btn-reveal-short');
    if (revealShortBtn) {
      revealShortBtn.addEventListener('click', () => {
        s.results[q.id] = { submitted: false, revealedShort: true };
        renderPracticeQuestion();
      });
    }

    const shortPassBtn = $('#btn-short-pass');
    if (shortPassBtn) {
      shortPassBtn.addEventListener('click', () => {
        submitCurrentAnswer({ text: s.pendingShort[q.id] || '', selfCorrect: true }, true);
      });
    }

    const shortFailBtn = $('#btn-short-fail');
    if (shortFailBtn) {
      shortFailBtn.addEventListener('click', () => {
        submitCurrentAnswer({ text: s.pendingShort[q.id] || '', selfCorrect: false }, false);
      });
    }

    // Undo mistake removal
    const undoRemoveBtn = $('#btn-undo-mistake-remove');
    if (undoRemoveBtn) {
      undoRemoveBtn.addEventListener('click', () => {
        const res = s.results[q.id];
        if (res && res.mistakeEvent && res.mistakeEvent.previousRecord) {
          store.restoreMistake(q.id, res.mistakeEvent.previousRecord);
          res.mistakeEvent = { action: 'none' };
          showToast('已保留在错题本中以便继续巩固');
          renderPracticeQuestion();
        }
      });
    }
  }

  function goToPracticeIndex(nextIdx, direction) {
    if (!ui.session) return;
    clearAutoNextTimer();
    const max = ui.session.queue.length - 1;
    if (nextIdx < 0) {
      showToast('已经是第一题了');
      return;
    }
    if (nextIdx > max) {
      openSessionSummaryModal();
      return;
    }
    ui.session.index = nextIdx;
    renderPracticeQuestion(direction);
  }

  function openImageLightbox(src, caption) {
    const box = $('#img-lightbox');
    const img = $('#lightbox-img');
    const cap = $('#lightbox-caption');
    if (!box || !img) return;
    img.src = src;
    img.alt = caption || '';
    if (cap) cap.textContent = caption || '查看大图（可双指缩放）';
    box.classList.remove('hidden');
  }

  function closeImageLightbox() {
    const box = $('#img-lightbox');
    if (box) box.classList.add('hidden');
  }

  /* ============================================================
     MODAL / BOTTOM SHEET INFRASTRUCTURE
     ============================================================ */
  function openModal(title, bodyHtml, onReady) {
    $('#modal-title').textContent = title;
    $('#modal-body').innerHTML = bodyHtml;
    const backdrop = $('#modal-backdrop');
    backdrop.classList.remove('hidden');
    backdrop.setAttribute('aria-hidden', 'false');
    if (typeof onReady === 'function') onReady($('#modal-body'));
  }

  function closeModal() {
    const backdrop = $('#modal-backdrop');
    backdrop.classList.add('hidden');
    backdrop.setAttribute('aria-hidden', 'true');
    $('#modal-body').innerHTML = '';
  }

  /* ---- Answer Sheet Drawer ---- */
  function openAnswerSheetModal() {
    const s = ui.session;
    if (!s) return;
    let correct = 0;
    let wrong = 0;
    s.queue.forEach((entry) => {
      const r = s.results[entry.question.id];
      if (r && r.submitted) {
        if (r.isCorrect) correct++;
        else wrong++;
      }
    });
    const unanswered = s.queue.length - correct - wrong;

    const html = `
      <div class="answer-sheet-stats">
        <span style="color:var(--success-text);">✓ 正确 ${correct}</span>
        <span style="color:var(--danger-text);">✗ 错误 ${wrong}</span>
        <span style="color:var(--text-muted);">○ 未答 ${unanswered}</span>
      </div>
      <div class="answer-sheet-grid">
        ${s.queue.map((entry, idx) => {
          const r = s.results[entry.question.id];
          let cls = 'sheet-cell';
          if (idx === s.index) cls += ' current';
          if (r && r.submitted) cls += r.isCorrect ? ' correct' : ' wrong';
          return `<button class="${cls}" data-jump-idx="${idx}" type="button">${idx + 1}</button>`;
        }).join('')}
      </div>
      <div style="margin-top:16px;">
        <button class="btn btn-primary btn-block" id="btn-sheet-finish" type="button">查看本次练习结算</button>
      </div>
    `;

    openModal(`答题卡（共 ${s.queue.length} 题）`, html, (body) => {
      const curCell = body.querySelector('.sheet-cell.current');
      if (curCell && typeof curCell.scrollIntoView === 'function') {
        requestAnimationFrame(() => curCell.scrollIntoView({ block: 'center', behavior: 'instant' }));
      }
      body.querySelectorAll('[data-jump-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const target = Number(btn.dataset.jumpIdx);
          closeModal();
          goToPracticeIndex(target, target >= s.index ? 1 : -1);
        });
      });
      body.querySelector('#btn-sheet-finish').addEventListener('click', () => {
        closeModal();
        openSessionSummaryModal();
      });
    });
  }

  /* ---- Session Summary Modal ---- */
  function openSessionSummaryModal() {
    const s = ui.session;
    if (!s) return;
    let correct = 0;
    let wrong = 0;
    const wrongEntries = [];

    s.queue.forEach((entry) => {
      const r = s.results[entry.question.id];
      if (r && r.submitted) {
        if (r.isCorrect) correct++;
        else {
          wrong++;
          wrongEntries.push({ bankId: entry.bankId, question: entry.question });
        }
      }
    });
    const attempted = correct + wrong;
    const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;

    const html = `
      <div class="summary-hero">
        <div class="summary-score">${s.viewMode === 'recite' && attempted === 0 ? `${s.queue.length} 题` : `${accuracy}%`}</div>
        <p style="margin:6px 0 0;color:var(--text-secondary);font-size:13.5px;">
          ${s.viewMode === 'recite' && attempted === 0 ? '已完成本轮背诵浏览' : `本次作答 ${attempted} / ${s.queue.length} 题`}
        </p>
      </div>
      <div class="summary-grid">
        <div class="summary-stat">
          <strong style="color:var(--success-text);">${correct}</strong>
          <span>答对</span>
        </div>
        <div class="summary-stat">
          <strong style="color:var(--danger-text);">${wrong}</strong>
          <span>答错</span>
        </div>
        <div class="summary-stat">
          <strong style="color:var(--primary);">${s.statsRemovedMistakes}</strong>
          <span>移出错题</span>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:9px;">
        ${wrongEntries.length > 0 ? `<button class="btn btn-danger btn-block" id="btn-sum-retry-wrong" type="button">立即重刷本次 ${wrongEntries.length} 道错题</button>` : ''}
        <button class="btn btn-primary btn-block" id="btn-sum-again" type="button">再来一轮</button>
        <button class="btn btn-soft btn-block" id="btn-sum-exit" type="button">返回主界面</button>
      </div>
    `;

    openModal('练习结算', html, (body) => {
      const retryBtn = body.querySelector('#btn-sum-retry-wrong');
      if (retryBtn) {
        retryBtn.addEventListener('click', () => {
          closeModal();
          startPracticeSession({
            source: 'mistakes',
            viewMode: 'quiz',
            title: '本次错题重练',
            items: wrongEntries,
            startIndex: 0
          });
        });
      }
      body.querySelector('#btn-sum-again').addEventListener('click', () => {
        const origItems = s.queue.map((e) => ({ bankId: e.bankId, question: e.question }));
        const nextItems = s.source === 'random' ? shuffleArray(origItems) : origItems;
        closeModal();
        startPracticeSession({
          source: s.source,
          viewMode: s.viewMode,
          title: s.title,
          items: nextItems,
          startIndex: 0,
          persistSeqBankId: s.persistSeqBankId
        });
      });
      body.querySelector('#btn-sum-exit').addEventListener('click', () => {
        closeModal();
        closePracticeSession();
      });
    });
  }

  /* ---- Bank Switcher Modal ---- */
  function openBankSwitcherModal() {
    const active = store.getActiveBank();
    const html = `
      <div style="display:flex;flex-direction:column;gap:9px;">
        ${store.state.banks.map((b) => {
          const isCur = active && b.id === active.id;
          return `
            <button class="bank-card ${isCur ? 'active' : ''}" data-pick-bank="${b.id}" type="button" style="text-align:left;width:100%;">
              <div class="bank-card-top">
                <strong style="font-size:15px;">${escapeHtml(b.name)}</strong>
                <span class="meta-pill">${b.questions.length} 题</span>
              </div>
              <p class="bank-card-desc">${escapeHtml(b.description || '点击切换为此题库')}</p>
            </button>`;
        }).join('')}
        <button class="btn btn-primary btn-block" id="btn-switcher-create" type="button" style="margin-top:6px;">+ 新建自定义题库</button>
      </div>
    `;
    openModal('切换题库', html, (body) => {
      body.querySelectorAll('[data-pick-bank]').forEach((btn) => {
        btn.addEventListener('click', () => {
          store.setActiveBank(btn.dataset.pickBank);
          ui.homeTypeFilter = 'all';
          ui.homeChapterFilter = 'all';
          ui.homeSectionFilter = 'all';
          ui.manageLimit = 50;
          closeModal();
          renderAll();
          showToast('已切换题库');
        });
      });
      body.querySelector('#btn-switcher-create').addEventListener('click', () => {
        closeModal();
        openBankFormModal(null);
      });
    });
  }

  /* ---- Create / Rename Bank Modal ---- */
  function openBankFormModal(bank) {
    const isEdit = Boolean(bank);
    const html = `
      <form id="bank-form">
        <div class="form-group">
          <label class="form-label" for="bf-name">题库名称 *</label>
          <input class="text-input" id="bf-name" required maxlength="40" value="${escapeHtml(isEdit ? bank.name : '')}" placeholder="例如：驾考科目一、前端面试八股文、考研政治">
        </div>
        <div class="form-group">
          <label class="form-label" for="bf-desc">题库简介（选填）</label>
          <textarea class="text-area" id="bf-desc" rows="3" placeholder="简单备注题库来源或复习目标">${escapeHtml(isEdit ? bank.description : '')}</textarea>
        </div>
        <button class="btn btn-primary btn-block" type="submit">${isEdit ? '保存修改' : '创建并切换'}</button>
      </form>
    `;
    openModal(isEdit ? '编辑题库信息' : '新建题库', html, (body) => {
      body.querySelector('#bank-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const name = body.querySelector('#bf-name').value.trim();
        const desc = body.querySelector('#bf-desc').value.trim();
        if (!name) return;
        if (isEdit) {
          store.updateBank(bank.id, { name, description: desc });
          showToast('题库信息已更新', 'success');
        } else {
          store.createBank(name, desc);
          showToast(`已创建题库《${name}》`, 'success');
        }
        closeModal();
        renderAll();
      });
    });
  }

  /* ---- Manual Question Add / Edit Modal ---- */
  function openQuestionEditorModal(bankId, existingQuestion) {
    const bank = store.getBankById(bankId) || store.getActiveBank();
    if (!bank) {
      showToast('请先新建一个题库', 'danger');
      openBankFormModal(null);
      return;
    }

    const isEdit = Boolean(existingQuestion);
    const draft = isEdit
      ? global.QUIZ_UTILS.deepClone(existingQuestion)
      : {
          type: 'single',
          chapter: '默认章节',
          stem: '',
          options: [
            { key: 'A', text: '' },
            { key: 'B', text: '' },
            { key: 'C', text: '' },
            { key: 'D', text: '' }
          ],
          answer: 'A',
          keywords: [],
          explanation: ''
        };

    const letters = 'ABCDEFGH';

    function renderEditorContent(container) {
      const t = draft.type;
      let answerBlock = '';

      if (t === 'single' || t === 'multiple') {
        if (!Array.isArray(draft.options) || draft.options.length < 2) {
          draft.options = [
            { key: 'A', text: '' }, { key: 'B', text: '' },
            { key: 'C', text: '' }, { key: 'D', text: '' }
          ];
        }
        const selectedAnswers = t === 'single'
          ? new Set([String(draft.answer || 'A')])
          : new Set(Array.isArray(draft.answer) ? draft.answer : []);

        answerBlock = `
          <div class="form-group">
            <label class="form-label">选项内容（点击左侧字母标为正确答案）</label>
            <div id="qe-options-wrap">
              ${draft.options.map((opt, idx) => {
                const key = letters[idx] || String(idx + 1);
                opt.key = key;
                const isAns = selectedAnswers.has(key);
                return `
                  <div class="option-editor-row">
                    <button type="button" class="option-editor-check ${isAns ? 'is-answer' : ''}" data-toggle-ans="${key}" title="设为正确答案">${key}</button>
                    <input type="text" class="text-input" data-opt-input="${idx}" value="${escapeHtml(opt.text)}" placeholder="输入选项 ${key} 的内容">
                    ${draft.options.length > 2 ? `<button type="button" class="icon-btn" data-del-opt="${idx}" title="删除选项" style="flex-shrink:0;">✕</button>` : ''}
                  </div>`;
              }).join('')}
            </div>
            ${draft.options.length < 8 ? `<button type="button" class="btn btn-soft btn-sm" id="btn-qe-add-opt" style="margin-top:4px;">+ 增加一个选项</button>` : ''}
          </div>`;
      } else if (t === 'judge') {
        const isTrue = draft.answer !== false;
        answerBlock = `
          <div class="form-group">
            <label class="form-label">正确答案</label>
            <div class="judge-grid">
              <button type="button" class="judge-btn ${isTrue ? 'correct' : ''}" data-qe-judge="true">✓ 正确</button>
              <button type="button" class="judge-btn ${!isTrue ? 'correct' : ''}" data-qe-judge="false">✗ 错误</button>
            </div>
          </div>`;
      } else if (t === 'fill') {
        const val = Array.isArray(draft.answer) ? draft.answer.join('|') : String(draft.answer || '');
        answerBlock = `
          <div class="form-group">
            <label class="form-label" for="qe-fill-ans">标准答案 *</label>
            <input type="text" class="text-input" id="qe-fill-ans" value="${escapeHtml(val)}" placeholder="例：二氧化碳/CO2|氧气/O2">
            <p class="form-hint">多个空用 <code>|</code> 分隔；同一个空接受多种写法时用 <code>/</code> 分隔（如 <code>3/三</code>）。</p>
          </div>`;
      } else if (t === 'short') {
        const kwVal = Array.isArray(draft.keywords) ? draft.keywords.join('、') : String(draft.keywords || '');
        answerBlock = `
          <div class="form-group">
            <label class="form-label" for="qe-short-ans">参考答案 *</label>
            <textarea class="text-area" id="qe-short-ans" rows="4" placeholder="输入完整参考答案...">${escapeHtml(typeof draft.answer === 'string' ? draft.answer : '')}</textarea>
          </div>
          <div class="form-group">
            <label class="form-label" for="qe-short-kw">核心关键词（选填，自测时自动高亮核对）</label>
            <input type="text" class="text-input" id="qe-short-kw" value="${escapeHtml(kwVal)}" placeholder="多个关键词用顿号或逗号隔开，如：DNS、TCP、DOM">
          </div>`;
      }

      container.innerHTML = `
        <form id="question-editor-form">
          <div class="form-group">
            <label class="form-label">所属题库：${escapeHtml(bank.name)}</label>
            <div class="filter-row" style="margin-top:0;">
              <select class="compact-select" id="qe-type" aria-label="选择题型">
                <option value="single" ${t === 'single' ? 'selected' : ''}>单选题</option>
                <option value="multiple" ${t === 'multiple' ? 'selected' : ''}>多选题</option>
                <option value="judge" ${t === 'judge' ? 'selected' : ''}>判断题</option>
                <option value="fill" ${t === 'fill' ? 'selected' : ''}>填空题</option>
                <option value="short" ${t === 'short' ? 'selected' : ''}>简答题</option>
              </select>
              <input type="text" class="text-input" id="qe-chapter" value="${escapeHtml(draft.chapter || '')}" placeholder="章节 / 标签">
            </div>
          </div>

          <div class="form-group">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <label class="form-label" for="qe-stem" style="margin:0;">题干内容 *</label>
              ${t === 'fill' ? `<button type="button" class="link-btn" id="btn-insert-blank">插入填空符 ___</button>` : ''}
            </div>
            <textarea class="text-area" id="qe-stem" rows="3" required placeholder="输入题目描述...">${escapeHtml(draft.stem || '')}</textarea>
          </div>

          ${answerBlock}

          <div class="form-group">
            <label class="form-label" for="qe-exp">答案解析（选填）</label>
            <textarea class="text-area" id="qe-exp" rows="3" placeholder="输入解题思路或知识点讲解...">${escapeHtml(draft.explanation || '')}</textarea>
          </div>

          <button class="btn btn-primary btn-block" type="submit">${isEdit ? '保存题目修改' : '添加到题库'}</button>
        </form>
      `;

      // Sync live inputs before re-renders
      const syncCommon = () => {
        draft.stem = container.querySelector('#qe-stem').value;
        draft.chapter = container.querySelector('#qe-chapter').value;
        draft.explanation = container.querySelector('#qe-exp').value;
        container.querySelectorAll('[data-opt-input]').forEach((inp) => {
          const i = Number(inp.dataset.optInput);
          if (draft.options[i]) draft.options[i].text = inp.value;
        });
        const fillInp = container.querySelector('#qe-fill-ans');
        if (fillInp) draft.answer = fillInp.value;
        const shortInp = container.querySelector('#qe-short-ans');
        if (shortInp) draft.answer = shortInp.value;
        const kwInp = container.querySelector('#qe-short-kw');
        if (kwInp) draft.keywords = kwInp.value;
      };

      container.querySelector('#qe-type').addEventListener('change', (e) => {
        syncCommon();
        draft.type = e.target.value;
        if (draft.type === 'single') draft.answer = 'A';
        else if (draft.type === 'multiple') draft.answer = ['A', 'B'];
        else if (draft.type === 'judge') draft.answer = true;
        else if (draft.type === 'fill') draft.answer = [''];
        else draft.answer = '';
        renderEditorContent(container);
      });

      const insertBlankBtn = container.querySelector('#btn-insert-blank');
      if (insertBlankBtn) {
        insertBlankBtn.addEventListener('click', () => {
          const ta = container.querySelector('#qe-stem');
          const pos = ta.selectionStart || ta.value.length;
          ta.value = ta.value.slice(0, pos) + '___' + ta.value.slice(pos);
          draft.stem = ta.value;
          ta.focus();
        });
      }

      container.querySelectorAll('[data-toggle-ans]').forEach((btn) => {
        btn.addEventListener('click', () => {
          syncCommon();
          const key = btn.dataset.toggleAns;
          if (draft.type === 'single') {
            draft.answer = key;
          } else {
            const set = new Set(Array.isArray(draft.answer) ? draft.answer : []);
            if (set.has(key)) set.delete(key);
            else set.add(key);
            draft.answer = Array.from(set).sort();
          }
          renderEditorContent(container);
        });
      });

      container.querySelectorAll('[data-del-opt]').forEach((btn) => {
        btn.addEventListener('click', () => {
          syncCommon();
          const idx = Number(btn.dataset.delOpt);
          draft.options.splice(idx, 1);
          renderEditorContent(container);
        });
      });

      const addOptBtn = container.querySelector('#btn-qe-add-opt');
      if (addOptBtn) {
        addOptBtn.addEventListener('click', () => {
          syncCommon();
          draft.options.push({ key: letters[draft.options.length] || 'H', text: '' });
          renderEditorContent(container);
        });
      }

      container.querySelectorAll('[data-qe-judge]').forEach((btn) => {
        btn.addEventListener('click', () => {
          syncCommon();
          draft.answer = btn.dataset.qeJudge === 'true';
          renderEditorContent(container);
        });
      });

      container.querySelector('#question-editor-form').addEventListener('submit', (e) => {
        e.preventDefault();
        syncCommon();
        if (!draft.stem.trim()) {
          showToast('请填写题干内容', 'danger');
          return;
        }
        if (draft.type === 'single' || draft.type === 'multiple') {
          const validOpts = draft.options.filter((o) => o.text.trim());
          if (validOpts.length < 2) {
            showToast('选择题至少需要填写 2 个非空选项', 'danger');
            return;
          }
          if (draft.type === 'multiple' && (!Array.isArray(draft.answer) || draft.answer.length === 0)) {
            showToast('请点击左侧字母选择至少 1 个正确答案', 'danger');
            return;
          }
        }
        if (draft.type === 'fill' && !String(draft.answer || '').trim()) {
          showToast('请填写填空题的标准答案', 'danger');
          return;
        }
        if (draft.type === 'short' && !String(draft.answer || '').trim()) {
          showToast('请填写简答题的参考答案', 'danger');
          return;
        }

        if (isEdit) {
          store.updateQuestion(bank.id, existingQuestion.id, draft);
          showToast('题目已保存修改', 'success');
        } else {
          store.addQuestion(bank.id, draft);
          showToast('已成功添加到题库', 'success');
        }
        closeModal();
        renderAll();
      });
    }

    openModal(isEdit ? '编辑题目' : '手动录题', '', (body) => renderEditorContent(body));
  }

  /* ---- Import Modal (Excel / CSV / JSON) ---- */
  function openImportModal() {
    const activeBank = store.getActiveBank();
    let parsedResult = null;

    const html = `
      <div>
        <div class="dropzone" id="import-dropzone">
          <div class="dropzone-icon">📂</div>
          <strong style="display:block;font-size:15px;">点击选择文件，或拖拽到此处</strong>
          <p style="margin:5px 0 0;font-size:12.5px;color:var(--text-muted);">
            支持 Excel（.xlsx / .xls）、CSV（自动识别 UTF-8/GBK）、JSON 题库与全量备份
          </p>
          <input type="file" id="import-file-input" accept=".xlsx,.xls,.csv,.json" class="hidden">
        </div>

        <div style="margin-top:12px;">
          <span class="form-label" style="margin-bottom:4px;">不知道表格怎么写？一键下载标准导入模板：</span>
          <div class="template-btns">
            <button class="btn btn-soft btn-sm" id="btn-tpl-xlsx" type="button">Excel 模板</button>
            <button class="btn btn-soft btn-sm" id="btn-tpl-csv" type="button">CSV 模板</button>
            <button class="btn btn-soft btn-sm" id="btn-tpl-json" type="button">JSON 模板</button>
          </div>
        </div>

        <div id="import-preview-area" class="hidden"></div>
      </div>
    `;

    openModal('导入题库（Excel / CSV / JSON）', html, (body) => {
      const dropzone = body.querySelector('#import-dropzone');
      const fileInput = body.querySelector('#import-file-input');
      const previewArea = body.querySelector('#import-preview-area');

      body.querySelector('#btn-tpl-xlsx').addEventListener('click', () => {
        global.QUIZ_IO.downloadTemplate('xlsx');
        showToast('已下载 Excel 标准模板');
      });
      body.querySelector('#btn-tpl-csv').addEventListener('click', () => {
        global.QUIZ_IO.downloadTemplate('csv');
        showToast('已下载 CSV 标准模板');
      });
      body.querySelector('#btn-tpl-json').addEventListener('click', () => {
        global.QUIZ_IO.downloadTemplate('json');
        showToast('已下载 JSON 标准模板');
      });

      dropzone.addEventListener('click', () => fileInput.click());
      dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.classList.add('dragover');
      });
      dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
      dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('dragover');
        const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (file) handleFile(file);
      });
      fileInput.addEventListener('change', () => {
        if (fileInput.files && fileInput.files[0]) {
          handleFile(fileInput.files[0]);
        }
      });

      async function handleFile(file) {
        try {
          parsedResult = await global.QUIZ_IO.parseImportFile(file);
          previewArea.classList.remove('hidden');

          if (parsedResult.kind === 'backup') {
            const bankCount = parsedResult.backup.state.banks.length;
            previewArea.innerHTML = `
              <div class="preview-box">
                <strong>检测到全量数据备份文件</strong>
                <p style="margin:6px 0 12px;font-size:13px;color:var(--text-secondary);">
                  包含 ${bankCount} 个题库以及对应的学习进度、错题本和收藏夹。确认恢复将覆盖当前本地数据。
                </p>
                <button class="btn btn-primary btn-block" id="btn-confirm-backup" type="button">恢复全量备份</button>
              </div>`;
            previewArea.querySelector('#btn-confirm-backup').addEventListener('click', () => {
              store.importFullBackup(parsedResult.backup);
              closeModal();
              renderAll();
              showToast('全量备份恢复成功！', 'success');
            });
            return;
          }

          const qs = parsedResult.questions || [];
          if (qs.length === 0) {
            previewArea.innerHTML = `<div class="preview-box" style="color:var(--danger-text);">未从文件中解析出有效题目，请检查表头是否包含“题干/题目”和“答案”列，或下载模板对照。</div>`;
            return;
          }

          const counts = {};
          qs.forEach((q) => { counts[q.type] = (counts[q.type] || 0) + 1; });
          const summaryStr = Object.entries(counts).map(([k, v]) => `${TYPE_LABELS[k]} ${v}`).join(' · ');

          previewArea.innerHTML = `
            <div class="preview-box">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                <strong style="color:var(--success-text);">成功解析 ${qs.length} 道题目</strong>
                <span style="font-size:12px;color:var(--text-muted);">${summaryStr}</span>
              </div>
              <div style="margin-bottom:10px;">
                ${qs.slice(0, 4).map((q, i) => `
                  <div class="preview-item">
                    <span class="type-badge type-${q.type}" style="margin-right:6px;">${TYPE_LABELS[q.type]}</span>
                    <span>${i + 1}. ${escapeHtml(q.stem.slice(0, 60))}${q.stem.length > 60 ? '...' : ''}</span>
                  </div>`).join('')}
                ${qs.length > 4 ? `<div style="font-size:12px;color:var(--text-muted);padding-top:6px;">…… 还有 ${qs.length - 4} 道题目</div>` : ''}
              </div>

              <div class="form-group" style="margin-bottom:10px;">
                <label class="form-label" for="import-target-mode">导入目标</label>
                <select class="compact-select" id="import-target-mode" style="width:100%;">
                  <option value="new">新建一个题库并导入</option>
                  ${activeBank ? `<option value="current">追加到当前题库《${escapeHtml(activeBank.name)}》</option>` : ''}
                </select>
              </div>
              <div class="form-group" id="import-new-name-wrap">
                <label class="form-label" for="import-new-name">新题库名称</label>
                <input class="text-input" id="import-new-name" value="${escapeHtml(parsedResult.suggestedName || '导入题库')}">
              </div>
              <button class="btn btn-primary btn-block" id="btn-confirm-import" type="button">确认导入 ${qs.length} 道题目</button>
            </div>
          `;

          const modeSel = previewArea.querySelector('#import-target-mode');
          const nameWrap = previewArea.querySelector('#import-new-name-wrap');
          modeSel.addEventListener('change', () => {
            nameWrap.classList.toggle('hidden', modeSel.value !== 'new');
          });

          previewArea.querySelector('#btn-confirm-import').addEventListener('click', () => {
            let targetBankId = activeBank ? activeBank.id : null;
            if (modeSel.value === 'new' || !targetBankId) {
              const name = previewArea.querySelector('#import-new-name').value.trim() || '导入题库';
              const created = store.createBank(name, `从文件 ${file.name} 导入`);
              targetBankId = created.id;
            }
            const added = store.addQuestionsBulk(targetBankId, qs);
            closeModal();
            renderAll();
            showToast(`成功导入 ${added} 道题目！`, 'success');
          });
        } catch (err) {
          previewArea.classList.remove('hidden');
          previewArea.innerHTML = `<div class="preview-box" style="color:var(--danger-text);">解析失败：${escapeHtml(err.message || String(err))}</div>`;
        }
      }
    });
  }

  /* ---- Export & Backup Modal ---- */
  function openExportModal() {
    const bank = store.getActiveBank();
    const mistakes = store.getMistakeItems('all', 'all').map((x) => x.question);

    const html = `
      <div style="display:flex;flex-direction:column;gap:14px;">
        ${bank ? `
          <div class="preview-box" style="margin-top:0;">
            <strong>导出当前题库：《${escapeHtml(bank.name)}》（${bank.questions.length} 题）</strong>
            <div class="template-btns" style="margin-top:10px;">
              <button class="btn btn-primary btn-sm" id="exp-bank-xlsx" type="button">导出 Excel</button>
              <button class="btn btn-soft btn-sm" id="exp-bank-csv" type="button">导出 CSV</button>
              <button class="btn btn-soft btn-sm" id="exp-bank-json" type="button">导出 JSON</button>
            </div>
          </div>` : ''}

        <div class="preview-box" style="margin-top:0;">
          <strong>导出全部错题本（${mistakes.length} 题）</strong>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px;">
            <button class="btn btn-soft btn-sm" id="exp-mistakes-xlsx" ${mistakes.length === 0 ? 'disabled' : ''} type="button">错题导出 Excel</button>
            <button class="btn btn-soft btn-sm" id="exp-mistakes-json" ${mistakes.length === 0 ? 'disabled' : ''} type="button">错题导出 JSON</button>
          </div>
        </div>

        <div class="preview-box" style="margin-top:0;">
          <strong>完整数据备份（换手机 / 跨浏览器迁移）</strong>
          <p style="margin:4px 0 10px;font-size:12.5px;color:var(--text-muted);">打包全部题库、刷题进度、错题本与收藏夹为一个 JSON 文件，可在另一台手机的“导入题库”中一键恢复。</p>
          <button class="btn btn-primary btn-block" id="exp-full-backup" type="button">下载全量备份 (.json)</button>
        </div>
      </div>
    `;

    openModal('导出题库与备份', html, (body) => {
      if (bank) {
        body.querySelector('#exp-bank-xlsx').addEventListener('click', () => {
          global.QUIZ_IO.exportQuestionsToXlsx(bank.questions, `${bank.name}.xlsx`, bank.name);
          showToast('已导出 Excel 题库', 'success');
        });
        body.querySelector('#exp-bank-csv').addEventListener('click', () => {
          global.QUIZ_IO.exportQuestionsToCsv(bank.questions, `${bank.name}.csv`);
          showToast('已导出 CSV 题库', 'success');
        });
        body.querySelector('#exp-bank-json').addEventListener('click', () => {
          global.QUIZ_IO.exportQuestionsToJson(bank.name, bank.description, bank.questions, `${bank.name}.json`);
          showToast('已导出 JSON 题库', 'success');
        });
      }
      body.querySelector('#exp-mistakes-xlsx').addEventListener('click', () => {
        global.QUIZ_IO.exportQuestionsToXlsx(mistakes, '我的错题本.xlsx', '错题本');
        showToast('已导出错题 Excel', 'success');
      });
      body.querySelector('#exp-mistakes-json').addEventListener('click', () => {
        global.QUIZ_IO.exportQuestionsToJson('我的错题本', '错题本导出合集', mistakes, '我的错题本.json');
        showToast('已导出错题 JSON', 'success');
      });
      body.querySelector('#exp-full-backup').addEventListener('click', () => {
        const backup = store.exportFullBackup();
        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json;charset=utf-8' });
        global.QUIZ_IO.triggerDownload(blob, `轻舟刷题-全量备份-${new Date().toISOString().slice(0, 10)}.json`);
        showToast('全量备份已下载', 'success');
      });
    });
  }

  /* ---- Phone QR Code Access Modal ---- */
  async function openPhoneQrModal() {
    let urls = [];
    let primaryUrl = '';

    if (location.protocol === 'http:' || location.protocol === 'https:') {
      try {
        const res = await fetch('/api/server-info', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          urls = data.urls || [];
          primaryUrl = data.primaryUrl || urls[0] || location.href;
        }
      } catch (_) {
        // Not running behind server.py; fallback to current origin
      }
      if (!primaryUrl) {
        primaryUrl = location.href;
        urls = [location.href];
      }
    }

    const renderQrInto = (container, text) => {
      container.innerHTML = '';
      if (!text || typeof global.qrcode !== 'function') {
        container.innerHTML = '<div style="padding:24px;color:var(--text-muted);font-size:13px;">无法生成二维码</div>';
        return;
      }
      const qr = global.qrcode(0, 'M');
      qr.addData(text);
      qr.make();
      container.innerHTML = qr.createSvgTag({ cellSize: 5, margin: 2, scalable: true });
      const svg = container.querySelector('svg');
      if (svg) {
        svg.style.width = '188px';
        svg.style.height = '188px';
        svg.style.display = 'block';
      }
    };

    if (!primaryUrl) {
      openModal('📱 手机端打开方式', `
        <div class="qr-tips">
          <strong>当前是以本地文件（file://）方式打开的：</strong><br><br>
          1. <b>局域网扫码（推荐）：</b>双击软件目录里的 <code>启动手机访问服务.bat</code>，手机和电脑连同一 Wi-Fi，扫码即可直接打开并支持 PWA 添加到主屏幕！<br><br>
          2. <b>直接发到手机离线打开：</b>把 <code>dist/轻舟刷题-单文件离线版.html</code> 通过微信文件传输助手发到手机，用手机浏览器打开即可随时刷题（含 Excel 导入导出）。
        </div>
      `);
      return;
    }

    const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(primaryUrl);
    const html = `
      <div class="qr-panel">
        <p style="margin:0 0 6px;font-size:13.5px;color:var(--text-secondary);">
          用手机相机或微信扫描下方二维码即可打开
        </p>
        <div class="qr-canvas-box" id="qr-svg-box"></div>

        ${urls.length > 1 ? `
          <div class="form-group" style="text-align:left;">
            <label class="form-label" for="qr-url-select">若有多张网卡，可切换局域网地址：</label>
            <select class="compact-select" id="qr-url-select" style="width:100%;">
              ${urls.map((u) => `<option value="${escapeHtml(u)}" ${u === primaryUrl ? 'selected' : ''}>${escapeHtml(u)}</option>`).join('')}
            </select>
          </div>` : ''}

        <div class="qr-url-box">
          <span id="qr-url-text">${escapeHtml(primaryUrl)}</span>
          <button class="link-btn" id="btn-copy-qr-url" type="button">复制</button>
        </div>

        ${isLocalhost ? `<p style="color:var(--danger-text);font-size:12.5px;margin:0 0 10px;">检测到当前为 localhost 地址，手机无法访问 localhost。请通过 <code>启动手机访问服务.bat</code> 启动以自动获取局域网 IP。</p>` : ''}

        <div class="qr-tips">
          <strong>手机使用小贴士：</strong><br>
          • 确认手机与电脑连接在<b>同一个 Wi-Fi / 局域网</b>下。<br>
          • <b>iPhone Safari：</b>点击底部分享图标 →「添加到主屏幕」，即可像原生 App 一样全屏刷题。<br>
          • <b>安卓浏览器：</b>菜单中选择「添加到主屏幕 / 安装应用」，支持离线缓存。
        </div>
      </div>
    `;

    openModal('📱 手机扫码打开', html, (body) => {
      const svgBox = body.querySelector('#qr-svg-box');
      const urlText = body.querySelector('#qr-url-text');
      let currentUrl = primaryUrl;
      renderQrInto(svgBox, currentUrl);

      const sel = body.querySelector('#qr-url-select');
      if (sel) {
        sel.addEventListener('change', () => {
          currentUrl = sel.value;
          urlText.textContent = currentUrl;
          renderQrInto(svgBox, currentUrl);
        });
      }

      body.querySelector('#btn-copy-qr-url').addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(currentUrl);
          showToast('已复制链接到剪贴板', 'success');
        } catch (_) {
          showToast('请长按或手动复制上方链接');
        }
      });
    });
  }

  /* ---- Settings Modal ---- */
  function openSettingsModal() {
    const st = store.state.settings;
    const html = `
      <div>
        <div class="setting-row">
          <div class="setting-info">
            <strong>界面主题</strong>
            <span>夜间刷题可切换为深色护眼模式</span>
          </div>
          <select class="compact-select" id="set-theme">
            <option value="light" ${st.theme === 'light' ? 'selected' : ''}>浅色</option>
            <option value="dark" ${st.theme === 'dark' ? 'selected' : ''}>深色</option>
            <option value="auto" ${st.theme === 'auto' ? 'selected' : ''}>跟随系统</option>
          </select>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <strong>题目字号</strong>
            <span>适配不同手机屏幕阅读习惯</span>
          </div>
          <select class="compact-select" id="set-font">
            <option value="sm" ${st.fontSize === 'sm' ? 'selected' : ''}>紧凑</option>
            <option value="md" ${st.fontSize === 'md' ? 'selected' : ''}>标准</option>
            <option value="lg" ${st.fontSize === 'lg' ? 'selected' : ''}>大号</option>
          </select>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <strong>错题自动移出规则</strong>
            <span>错题重刷答对后自动移出错题本</span>
          </div>
          <select class="compact-select" id="set-mistake-th">
            <option value="1" ${Number(st.mistakeRemoveThreshold) === 1 ? 'selected' : ''}>答对 1 次移出</option>
            <option value="2" ${Number(st.mistakeRemoveThreshold) === 2 ? 'selected' : ''}>连对 2 次移出</option>
            <option value="3" ${Number(st.mistakeRemoveThreshold) === 3 ? 'selected' : ''}>连对 3 次移出</option>
            <option value="0" ${Number(st.mistakeRemoveThreshold) === 0 ? 'selected' : ''}>仅手动移出</option>
          </select>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <strong>答对自动切下一题</strong>
            <span>单选/判断题答对后自动跳转，刷题更连贯</span>
          </div>
          <label class="toggle-switch">
            <input type="checkbox" id="set-autonext" ${st.autoNextOnCorrect ? 'checked' : ''}>
            <span class="toggle-slider"></span>
          </label>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <strong>选择题选项乱序</strong>
            <span>防止只背“选 C”位置记忆，真正记住选项内容</span>
          </div>
          <label class="toggle-switch">
            <input type="checkbox" id="set-shuffle-opt" ${st.shuffleOptions ? 'checked' : ''}>
            <span class="toggle-slider"></span>
          </label>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <strong>鼠标滚轮上下切题</strong>
            <span>刷题/背题时上下滚动滚轮快速切换上一题/下一题（长题滚到底部或顶部再切）</span>
          </div>
          <label class="toggle-switch">
            <input type="checkbox" id="set-wheel-nav" ${st.wheelNav !== false ? 'checked' : ''}>
            <span class="toggle-slider"></span>
          </label>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <strong>填空题忽略英文字母大小写</strong>
            <span>例如输入 co2 与 CO2 均判为正确</span>
          </div>
          <label class="toggle-switch">
            <input type="checkbox" id="set-fill-ci" ${st.fillCaseInsensitive ? 'checked' : ''}>
            <span class="toggle-slider"></span>
          </label>
        </div>

        <div style="margin-top:16px;display:flex;flex-direction:column;gap:8px;">
          <button class="btn btn-soft btn-block" id="btn-set-restore-samples" type="button">恢复 / 更新内置示例题库</button>
        </div>
      </div>
    `;

    openModal('偏好设置', html, (body) => {
      body.querySelector('#set-theme').addEventListener('change', (e) => {
        store.updateSettings({ theme: e.target.value });
        applyPreferences();
      });
      body.querySelector('#set-font').addEventListener('change', (e) => {
        store.updateSettings({ fontSize: e.target.value });
        applyPreferences();
      });
      body.querySelector('#set-mistake-th').addEventListener('change', (e) => {
        store.updateSettings({ mistakeRemoveThreshold: Number(e.target.value) });
        renderActiveTab();
      });
      body.querySelector('#set-autonext').addEventListener('change', (e) => {
        store.updateSettings({ autoNextOnCorrect: e.target.checked });
      });
      body.querySelector('#set-shuffle-opt').addEventListener('change', (e) => {
        store.updateSettings({ shuffleOptions: e.target.checked });
      });
      body.querySelector('#set-wheel-nav').addEventListener('change', (e) => {
        store.updateSettings({ wheelNav: e.target.checked });
      });
      body.querySelector('#set-fill-ci').addEventListener('change', (e) => {
        store.updateSettings({ fillCaseInsensitive: e.target.checked });
      });
      body.querySelector('#btn-set-restore-samples').addEventListener('click', () => {
        store.restoreSampleBanks();
        closeModal();
        renderAll();
        showToast('已恢复内置示例题库', 'success');
      });
    });
  }

  /* ============================================================
     GLOBAL EVENT LISTENERS, SWIPE & KEYBOARD SHORTCUTS
     ============================================================ */
  function setupEventListeners() {
    // Bottom / Sidebar nav
    $$('.nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Header actions
    $('#btn-switch-bank').addEventListener('click', openBankSwitcherModal);
    $('#btn-top-theme').addEventListener('click', toggleThemeQuick);
    $('#btn-top-qr').addEventListener('click', openPhoneQrModal);
    $('#btn-nav-qr').addEventListener('click', openPhoneQrModal);
    $('#btn-top-settings').addEventListener('click', openSettingsModal);
    $('#btn-nav-settings').addEventListener('click', openSettingsModal);

    // Home filter delegations
    $('#home-type-filters').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-home-type]');
      if (!btn) return;
      ui.homeTypeFilter = btn.dataset.homeType;
      renderHome();
    });
    $('#home-chapter-filters').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-home-chapter]');
      if (!btn) return;
      ui.homeChapterFilter = btn.dataset.homeChapter;
      ui.homeSectionFilter = 'all';
      renderHome();
    });
    $('#home-section-filters').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-home-section]');
      if (!btn) return;
      ui.homeSectionFilter = btn.dataset.homeSection;
      renderHome();
    });

    // Home practice launch buttons
    $('#btn-mode-sequential').addEventListener('click', () => {
      const bank = store.getActiveBank();
      if (!bank) return showToast('请先创建或导入题库', 'danger');
      const list = getFilteredHomeQuestions(bank);
      const isFullBank = ui.homeTypeFilter === 'all' && ui.homeChapterFilter === 'all' && ui.homeSectionFilter === 'all';
      const p = store.getBankProgress(bank.id);
      const startIdx = isFullBank && p.lastIndex < list.length ? p.lastIndex : 0;
      startPracticeSession({
        source: 'sequential',
        viewMode: 'quiz',
        title: ui.homeSectionFilter !== 'all' ? ui.homeSectionFilter : (ui.homeChapterFilter !== 'all' ? ui.homeChapterFilter : '顺序刷题'),
        items: list.map((q) => ({ bankId: bank.id, question: q })),
        startIndex: startIdx,
        persistSeqBankId: isFullBank ? bank.id : null
      });
    });

    $('#btn-mode-random').addEventListener('click', () => {
      const bank = store.getActiveBank();
      if (!bank) return showToast('请先创建或导入题库', 'danger');
      const list = shuffleArray(getFilteredHomeQuestions(bank));
      startPracticeSession({
        source: 'random',
        viewMode: 'quiz',
        title: '随机刷题',
        items: list.map((q) => ({ bankId: bank.id, question: q })),
        startIndex: 0
      });
    });

    $('#btn-mode-recite').addEventListener('click', () => {
      const bank = store.getActiveBank();
      if (!bank) return showToast('请先创建或导入题库', 'danger');
      const list = getFilteredHomeQuestions(bank);
      startPracticeSession({
        source: 'recite',
        viewMode: 'recite',
        title: '背题模式',
        items: list.map((q) => ({ bankId: bank.id, question: q })),
        startIndex: 0
      });
    });

    $('#btn-mode-unanswered').addEventListener('click', () => {
      const bank = store.getActiveBank();
      if (!bank) return showToast('请先创建或导入题库', 'danger');
      const p = store.getBankProgress(bank.id);
      const list = getFilteredHomeQuestions(bank).filter((q) => !p.answered[q.id]);
      if (list.length === 0) {
        showToast('当前范围内的题目已全部练习过啦！', 'success');
        return;
      }
      startPracticeSession({
        source: 'unanswered',
        viewMode: 'quiz',
        title: '只刷未做题',
        items: list.map((q) => ({ bankId: bank.id, question: q })),
        startIndex: 0
      });
    });

    $('#btn-quick-mistakes').addEventListener('click', () => switchTab('mistakes'));
    $('#btn-quick-favorites').addEventListener('click', () => switchTab('favorites'));
    $('#btn-home-add-q').addEventListener('click', () => openQuestionEditorModal(store.state.activeBankId, null));
    $('#btn-home-import').addEventListener('click', openImportModal);
    const openOnline15ReaderBtn = $('#btn-home-open-reader-online15');
    if (openOnline15ReaderBtn) {
      openOnline15ReaderBtn.addEventListener('click', () => {
        ui.activeReader = 'online15';
        switchTab('atlas');
        ensureAtlasLoaded('online15');
        setAtlasFullscreen(true);
      });
    }
    const openMotionReaderBtn = $('#btn-home-open-reader-motion');
    if (openMotionReaderBtn) {
      openMotionReaderBtn.addEventListener('click', () => {
        ui.activeReader = 'motion';
        switchTab('atlas');
        ensureAtlasLoaded('motion');
        setAtlasFullscreen(true);
      });
    }
    const openPlcReaderBtn = $('#btn-home-open-reader-plc');
    if (openPlcReaderBtn) {
      openPlcReaderBtn.addEventListener('click', () => {
        ui.activeReader = 'plc';
        switchTab('atlas');
        ensureAtlasLoaded('plc');
        setAtlasFullscreen(true);
      });
    }
    const readerOnline15TabBtn = $('#btn-reader-online15');
    if (readerOnline15TabBtn) {
      readerOnline15TabBtn.addEventListener('click', () => ensureAtlasLoaded('online15'));
    }
    const readerMotionTabBtn = $('#btn-reader-motion');
    if (readerMotionTabBtn) {
      readerMotionTabBtn.addEventListener('click', () => ensureAtlasLoaded('motion'));
    }
    const readerPlcTabBtn = $('#btn-reader-plc');
    if (readerPlcTabBtn) {
      readerPlcTabBtn.addEventListener('click', () => ensureAtlasLoaded('plc'));
    }
    const atlasFsBtn = $('#btn-atlas-fullscreen');
    if (atlasFsBtn) {
      atlasFsBtn.addEventListener('click', () => setAtlasFullscreen(!ui.atlasFullscreen));
    }
    const atlasExitFsBtn = $('#btn-atlas-exit-fs');
    if (atlasExitFsBtn) {
      atlasExitFsBtn.addEventListener('click', () => setAtlasFullscreen(false));
    }

    // Mistakes tab controls
    $('#select-mistake-threshold').addEventListener('change', (e) => {
      store.updateSettings({ mistakeRemoveThreshold: Number(e.target.value) });
      renderMistakesView();
      showToast('已更新错题自动移出规则');
    });
    $('#filter-mistakes-scope').addEventListener('change', (e) => {
      ui.mistakesScope = e.target.value;
      renderMistakesView();
    });
    $('#filter-mistakes-type').addEventListener('change', (e) => {
      ui.mistakesType = e.target.value;
      renderMistakesView();
    });

    const launchMistakes = (shuffle, viewMode) => {
      const items = store.getMistakeItems(ui.mistakesScope, ui.mistakesType)
        .map(({ bank, question }) => ({ bankId: bank.id, question }));
      startPracticeSession({
        source: shuffle ? 'random' : 'mistakes',
        viewMode: viewMode || 'quiz',
        title: viewMode === 'recite' ? '背错题' : '错题本专项',
        items: shuffle ? shuffleArray(items) : items,
        startIndex: 0
      });
    };
    $('#btn-practice-mistakes-seq').addEventListener('click', () => launchMistakes(false, 'quiz'));
    $('#btn-practice-mistakes-rand').addEventListener('click', () => launchMistakes(true, 'quiz'));
    $('#btn-practice-mistakes-recite').addEventListener('click', () => launchMistakes(false, 'recite'));
    $('#btn-clear-mistakes').addEventListener('click', () => {
      const items = store.getMistakeItems(ui.mistakesScope, 'all');
      if (items.length === 0) return showToast('当前没有可清空的错题');
      const scopeLabel = ui.mistakesScope === 'all' ? '全部题库' : '当前题库';
      if (confirm(`确定要清空${scopeLabel}的 ${items.length} 道错题吗？`)) {
        store.clearMistakes(ui.mistakesScope === 'all' ? 'all' : store.state.activeBankId);
        renderAll();
        showToast('错题本已清空');
      }
    });

    // Favorites tab controls
    $('#filter-fav-scope').addEventListener('change', (e) => {
      ui.favScope = e.target.value;
      renderFavoritesView();
    });
    $('#filter-fav-type').addEventListener('change', (e) => {
      ui.favType = e.target.value;
      renderFavoritesView();
    });
    const launchFavs = (viewMode) => {
      const items = store.getFavoriteItems(ui.favScope, ui.favType)
        .map(({ bank, question }) => ({ bankId: bank.id, question }));
      startPracticeSession({
        source: 'favorites',
        viewMode,
        title: viewMode === 'recite' ? '背诵收藏' : '收藏夹复习',
        items,
        startIndex: 0
      });
    };
    $('#btn-practice-fav-seq').addEventListener('click', () => launchFavs('quiz'));
    $('#btn-practice-fav-recite').addEventListener('click', () => launchFavs('recite'));

    // Banks tab controls
    $('#btn-bank-add-q').addEventListener('click', () => openQuestionEditorModal(store.state.activeBankId, null));
    $('#btn-bank-import').addEventListener('click', openImportModal);
    $('#btn-bank-export').addEventListener('click', openExportModal);
    $('#btn-bank-new').addEventListener('click', () => openBankFormModal(null));
    $('#manage-q-search').addEventListener('input', (e) => {
      ui.manageSearch = e.target.value;
      ui.manageLimit = 50;
      renderBanksView();
    });
    $('#manage-q-type').addEventListener('change', (e) => {
      ui.manageType = e.target.value;
      ui.manageLimit = 50;
      renderBanksView();
    });

    // Delegated actions inside views container
    $('.views-container').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;

      if (action === 'go-home') {
        switchTab('home');
      } else if (action === 'restore-samples') {
        store.restoreSampleBanks();
        renderAll();
        showToast('已恢复内置示例题库', 'success');
      } else if (action === 'practice-mistake-at') {
        const items = store.getMistakeItems(ui.mistakesScope, ui.mistakesType)
          .map(({ bank, question }) => ({ bankId: bank.id, question }));
        startPracticeSession({
          source: 'mistakes',
          viewMode: 'quiz',
          title: '错题本重做',
          items,
          startIndex: Number(btn.dataset.idx) || 0
        });
      } else if (action === 'remove-mistake') {
        store.removeMistake(btn.dataset.qid);
        renderAll();
        showToast('已移出错题本', 'success');
      } else if (action === 'practice-fav-at') {
        const items = store.getFavoriteItems(ui.favScope, ui.favType)
          .map(({ bank, question }) => ({ bankId: bank.id, question }));
        startPracticeSession({
          source: 'favorites',
          viewMode: 'quiz',
          title: '收藏夹复习',
          items,
          startIndex: Number(btn.dataset.idx) || 0
        });
      } else if (action === 'unfav') {
        store.toggleFavorite(btn.dataset.bid, btn.dataset.qid);
        renderAll();
        showToast('已取消收藏');
      } else if (action === 'select-bank') {
        store.setActiveBank(btn.dataset.bid);
        ui.homeTypeFilter = 'all';
        ui.homeChapterFilter = 'all';
        ui.homeSectionFilter = 'all';
        ui.manageLimit = 50;
        renderAll();
        showToast('已切换当前题库', 'success');
      } else if (action === 'load-more-manage') {
        ui.manageLimit += 50;
        renderBanksView();
      } else if (action === 'edit-bank') {
        const b = store.getBankById(btn.dataset.bid);
        if (b) openBankFormModal(b);
      } else if (action === 'reset-bank') {
        const b = store.getBankById(btn.dataset.bid);
        if (b && confirm(`确定重置《${b.name}》的刷题进度记录吗？（题目与收藏不会被删除）`)) {
          store.resetBankProgress(b.id);
          renderAll();
          showToast('进度已重置');
        }
      } else if (action === 'delete-bank') {
        const b = store.getBankById(btn.dataset.bid);
        if (b && confirm(`确定永久删除题库《${b.name}》及其 ${b.questions.length} 道题目吗？`)) {
          store.deleteBank(b.id);
          renderAll();
          showToast('已删除题库');
        }
      } else if (action === 'edit-question') {
        const b = store.getBankById(btn.dataset.bid);
        const q = b && b.questions.find((item) => item.id === btn.dataset.qid);
        if (q) openQuestionEditorModal(b.id, q);
      } else if (action === 'delete-question') {
        if (confirm('确定删除这道题目吗？')) {
          store.deleteQuestion(btn.dataset.bid, btn.dataset.qid);
          renderAll();
          showToast('题目已删除');
        }
      }
    });

    // Practice view controls
    $('#btn-practice-back').addEventListener('click', closePracticeSession);
    $('#btn-seg-quiz').addEventListener('click', () => {
      if (!ui.session || ui.session.viewMode === 'quiz') return;
      clearAutoNextTimer();
      ui.session.viewMode = 'quiz';
      renderPracticeQuestion();
    });
    $('#btn-seg-recite').addEventListener('click', () => {
      if (!ui.session || ui.session.viewMode === 'recite') return;
      clearAutoNextTimer();
      ui.session.viewMode = 'recite';
      renderPracticeQuestion();
    });
    $('#btn-practice-font').addEventListener('click', cycleFontSize);
    $('#btn-practice-fav').addEventListener('click', () => {
      const entry = getCurrentEntry();
      if (!entry) return;
      const nowFav = store.toggleFavorite(entry.bankId, entry.question.id);
      $('#btn-practice-fav').classList.toggle('starred', nowFav);
      updateGlobalChrome();
      showToast(nowFav ? '⭐ 已加入收藏夹' : '已取消收藏');
    });
    $('#btn-toggle-aside').addEventListener('click', toggleTabletAside);
    $('#btn-toggle-dual').addEventListener('click', toggleReciteDualView);
    $('#btn-prev-q').addEventListener('click', () => stepPractice(-1));
    $('#btn-next-q').addEventListener('click', () => stepPractice(1));
    $('#btn-open-sheet').addEventListener('click', () => {
      if (window.innerWidth >= 960) toggleTabletAside();
      else openAnswerSheetModal();
    });

    // Touch swipe navigation on mobile practice screen
    const swipeArea = $('#practice-swipe-area');
    let touchStartX = 0;
    let touchStartY = 0;
    let touchTracking = false;

    swipeArea.addEventListener('touchstart', (e) => {
      if (!ui.session || e.touches.length !== 1) return;
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      if (e.target.closest && e.target.closest('pre.code-block')) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      touchTracking = true;
    }, { passive: true });

    swipeArea.addEventListener('touchend', (e) => {
      if (!touchTracking || !ui.session) return;
      touchTracking = false;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) > 58 && Math.abs(dx) > Math.abs(dy) * 1.45) {
        if (dx < 0) stepPractice(1);
        else stepPractice(-1);
      }
    }, { passive: true });

    // Mouse wheel up/down question switching (respects internal scrolling on long questions)
    let lastWheelSwitchAt = 0;
    let lastInnerScrollAt = 0;
    swipeArea.addEventListener('wheel', (e) => {
      if (!ui.session || store.state.settings.wheelNav === false) return;
      const lb = $('#img-lightbox');
      if (lb && !lb.classList.contains('hidden')) return;
      if (!$('#modal-backdrop').classList.contains('hidden')) return;
      if (e.ctrlKey || e.metaKey) return;
      if (Math.abs(e.deltaY) < 12 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;

      const targetTag = (e.target && e.target.tagName || '').toLowerCase();
      if (targetTag === 'textarea' || targetTag === 'select') return;

      const now = Date.now();
      const canScroll = swipeArea.scrollHeight > swipeArea.clientHeight + 6;
      const atTop = swipeArea.scrollTop <= 2;
      const atBottom = swipeArea.scrollTop + swipeArea.clientHeight >= swipeArea.scrollHeight - 4;

      if (canScroll) {
        if (e.deltaY > 0 && !atBottom) {
          lastInnerScrollAt = now;
          return;
        }
        if (e.deltaY < 0 && !atTop) {
          lastInnerScrollAt = now;
          return;
        }
        // Brief pause after reaching top/bottom edge so scroll momentum doesn't skip accidentally
        if (now - lastInnerScrollAt < 260) {
          return;
        }
      }

      if (now - lastWheelSwitchAt < 360) {
        e.preventDefault();
        return;
      }

      e.preventDefault();
      lastWheelSwitchAt = now;
      if (e.deltaY > 0) {
        stepPractice(1);
      } else {
        stepPractice(-1);
      }
    }, { passive: false });

    // Modal backdrop close
    $('#btn-modal-close').addEventListener('click', closeModal);
    $('#modal-backdrop').addEventListener('click', (e) => {
      if (e.target === $('#modal-backdrop')) closeModal();
    });

    // Global click delegation for zoomable diagram images + lightbox close
    document.addEventListener('click', (e) => {
      const fig = e.target.closest('[data-zoom-src]');
      if (fig) {
        openImageLightbox(fig.dataset.zoomSrc, fig.dataset.zoomCap);
      }
    });
    const lbClose = $('#btn-lightbox-close');
    if (lbClose) lbClose.addEventListener('click', closeImageLightbox);
    const lbStage = $('#lightbox-stage');
    if (lbStage) {
      lbStage.addEventListener('click', (e) => {
        if (e.target === lbStage) closeImageLightbox();
      });
    }

    // Keyboard shortcuts (desktop convenience)
    document.addEventListener('keydown', (e) => {
      if (ui.atlasFullscreen && e.key === 'Escape') {
        setAtlasFullscreen(false);
        return;
      }
      const lb = $('#img-lightbox');
      if (lb && !lb.classList.contains('hidden')) {
        if (e.key === 'Escape') closeImageLightbox();
        return;
      }
      if (!$('#modal-backdrop').classList.contains('hidden')) {
        if (e.key === 'Escape') closeModal();
        return;
      }
      if (!ui.session) return;
      const tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepPractice(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepPractice(-1);
      } else if (e.key === 'Escape') {
        closePracticeSession();
      }
    });

    // System theme change watcher
    if (window.matchMedia) {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
        if (store.state.settings.theme === 'auto') applyPreferences();
      });
    }

    // Re-sync layout when rotating tablet portrait <-> landscape across 960px breakpoint
    let wasWide = window.innerWidth >= 960;
    window.addEventListener('resize', () => {
      if (!ui.session) return;
      const isNowWide = window.innerWidth >= 960;
      if (isNowWide !== wasWide) {
        wasWide = isNowWide;
        renderPracticeQuestion();
      } else {
        renderPracticeTabletAside();
      }
    });
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator && (location.protocol === 'http:' || location.protocol === 'https:')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  function setupNativeAppEnhancements() {
    const cap = global.Capacitor;
    const isNative = Boolean(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
    if (!isNative) return;

    // Hide PC-to-phone LAN QR buttons inside the native Android APK
    ['#btn-top-qr', '#btn-nav-qr'].forEach((sel) => {
      const el = $(sel);
      if (el) el.classList.add('hidden');
    });

    // Handle Android / Huawei edge-swipe Back button smoothly
    const appPlugin = cap.Plugins && cap.Plugins.App;
    if (appPlugin && typeof appPlugin.addListener === 'function') {
      let lastBackAt = 0;
      appPlugin.addListener('backButton', () => {
        if (ui.atlasFullscreen) {
          setAtlasFullscreen(false);
          return;
        }
        const lb = $('#img-lightbox');
        if (lb && !lb.classList.contains('hidden')) {
          closeImageLightbox();
          return;
        }
        if (!$('#modal-backdrop').classList.contains('hidden')) {
          closeModal();
          return;
        }
        if (ui.session) {
          closePracticeSession();
          return;
        }
        if (ui.activeTab !== 'home') {
          switchTab('home');
          return;
        }
        const now = Date.now();
        if (now - lastBackAt < 2000) {
          appPlugin.exitApp();
        } else {
          lastBackAt = now;
          showToast('再滑一次返回退出轻舟刷题');
        }
      });
    }
  }

  /* ============================================================
     BOOTSTRAP
     ============================================================ */
  function init() {
    setupEventListeners();
    setupNativeAppEnhancements();
    renderAll();
    registerServiceWorker();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
