(function (global) {
  'use strict';

  const STORAGE_KEY = 'qingzhou_quiz_public_safety_v1';

  const TYPE_LABELS = {
    single: '单选题',
    multiple: '多选题',
    judge: '判断题',
    fill: '填空题',
    short: '简答题'
  };

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function todayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function toHalfWidth(str) {
    return String(str || '').replace(/[\uFF01-\uFF5E]/g, (ch) =>
      String.fromCharCode(ch.charCodeAt(0) - 0xFEE0)
    ).replace(/\u3000/g, ' ');
  }

  function normalizeTextForCompare(str, caseInsensitive) {
    let s = toHalfWidth(str).trim().replace(/\s+/g, ' ');
    if (caseInsensitive) s = s.toLowerCase();
    return s;
  }

  function normalizeQuestion(raw) {
    const type = ['single', 'multiple', 'judge', 'fill', 'short'].includes(raw.type)
      ? raw.type
      : 'single';
    const q = {
      id: raw.id ? String(raw.id) : uid('q'),
      type,
      chapter: String(raw.chapter || '未分类').trim() || '未分类',
      section: raw.section ? String(raw.section).trim() : '',
      origNo: raw.origNo ? String(raw.origNo).trim() : '',
      stem: String(raw.stem || '').trim(),
      explanation: String(raw.explanation || '').trim(),
      createdAt: raw.createdAt || Date.now()
    };

    if (type === 'single' || type === 'multiple') {
      const letters = 'ABCDEFGH';
      const rawOpts = Array.isArray(raw.options) ? raw.options : [];
      q.options = rawOpts
        .map((opt, idx) => {
          if (typeof opt === 'string') {
            return { key: letters[idx] || String(idx + 1), text: opt.trim() };
          }
          return {
            key: String(opt.key || letters[idx] || String(idx + 1)).trim().toUpperCase(),
            text: String(opt.text || '').trim()
          };
        })
        .filter((o) => o.text.length > 0);

      if (type === 'single') {
        const ansStr = Array.isArray(raw.answer) ? (raw.answer[0] || '') : String(raw.answer || '');
        q.answer = ansStr.trim().toUpperCase().replace(/[^A-H]/g, '').slice(0, 1) || (q.options[0] ? q.options[0].key : 'A');
      } else {
        let arr = [];
        if (Array.isArray(raw.answer)) {
          arr = raw.answer.map((a) => String(a).trim().toUpperCase());
        } else {
          arr = String(raw.answer || '').toUpperCase().replace(/[^A-H]/g, '').split('');
        }
        q.answer = Array.from(new Set(arr.filter(Boolean))).sort();
      }
    } else if (type === 'judge') {
      if (typeof raw.answer === 'boolean') {
        q.answer = raw.answer;
      } else {
        const s = String(raw.answer || '').trim().toLowerCase();
        q.answer = ['true', 't', '1', 'yes', 'y', '对', '正确', '是', '√'].includes(s);
      }
    } else if (type === 'fill') {
      let arr = [];
      if (Array.isArray(raw.answer)) {
        arr = raw.answer.map((a) => String(a).trim()).filter(Boolean);
      } else {
        arr = String(raw.answer || '')
          .split(/[|｜;；\n]+/)
          .map((a) => a.trim())
          .filter(Boolean);
      }
      q.answer = arr.length ? arr : [''];
    } else if (type === 'short') {
      q.answer = Array.isArray(raw.answer) ? raw.answer.join('\n') : String(raw.answer || '').trim();
      if (Array.isArray(raw.keywords)) {
        q.keywords = raw.keywords.map((k) => String(k).trim()).filter(Boolean);
      } else if (typeof raw.keywords === 'string' && raw.keywords.trim()) {
        q.keywords = raw.keywords.split(/[,，、;；|\n]+/).map((k) => k.trim()).filter(Boolean);
      } else {
        q.keywords = [];
      }
    }

    return q;
  }

  function getBundledBanks() {
    const imported = deepClone(global.QUIZ_IMPORTED_BANKS || []);
    const samples = deepClone(global.QUIZ_SAMPLE_BANKS || []);
    return [...imported, ...samples];
  }

  function createDefaultState() {
    const bundled = getBundledBanks();
    const autoBank = bundled.find((b) => b.autoActivate) || bundled[0];
    return {
      version: 1,
      activeBankId: autoBank ? autoBank.id : null,
      syncedBuiltinIds: bundled.map((b) => b.id),
      banks: bundled,
      progress: {},
      mistakes: {},
      favorites: {},
      dailyStats: {},
      settings: {
        theme: 'light',
        fontSize: 'md',
        autoNextOnCorrect: false,
        mistakeRemoveThreshold: 1,
        fillCaseInsensitive: true,
        shuffleOptions: false,
        wheelNav: true,
        asideCollapsed: false,
        reciteDualView: true
      }
    };
  }

  class QuizStore {
    constructor() {
      this.state = this.load();
      this.listeners = new Set();
    }

    load() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return createDefaultState();
        const parsed = JSON.parse(raw);
        if (!parsed || !Array.isArray(parsed.banks)) {
          return createDefaultState();
        }
        const defaults = createDefaultState();
        const merged = {
          ...defaults,
          ...parsed,
          syncedBuiltinIds: Array.isArray(parsed.syncedBuiltinIds) ? parsed.syncedBuiltinIds : [],
          settings: { ...defaults.settings, ...(parsed.settings || {}) },
          progress: parsed.progress || {},
          mistakes: parsed.mistakes || {},
          favorites: parsed.favorites || {},
          dailyStats: parsed.dailyStats || {}
        };

        // Auto-sync any newly bundled banks (such as imported C language 860-question bank)
        const bundledImported = deepClone(global.QUIZ_IMPORTED_BANKS || []);
        let didSync = false;
        bundledImported.forEach((nb) => {
          if (!merged.syncedBuiltinIds.includes(nb.id)) {
            const existsIdx = merged.banks.findIndex((b) => b.id === nb.id);
            if (existsIdx === -1) {
              merged.banks.unshift(nb);
            } else {
              merged.banks[existsIdx] = nb;
            }
            if (nb.autoActivate) {
              merged.activeBankId = nb.id;
            }
            merged.syncedBuiltinIds.push(nb.id);
            didSync = true;
          }
        });

        if (merged.banks.length === 0) {
          merged.activeBankId = null;
        } else if (!merged.banks.some((b) => b.id === merged.activeBankId)) {
          merged.activeBankId = merged.banks[0].id;
        }

        if (didSync) {
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
          } catch (_) {}
        }
        return merged;
      } catch (err) {
        console.warn('Failed to parse saved state, falling back to default:', err);
        return createDefaultState();
      }
    }

    save() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      } catch (err) {
        console.error('Failed to persist state to localStorage:', err);
      }
      this.emit();
    }

    subscribe(fn) {
      this.listeners.add(fn);
      return () => this.listeners.delete(fn);
    }

    emit() {
      this.listeners.forEach((fn) => {
        try { fn(this.state); } catch (e) { console.error(e); }
      });
    }

    getActiveBank() {
      if (!this.state.banks.length) return null;
      return this.state.banks.find((b) => b.id === this.state.activeBankId) || this.state.banks[0];
    }

    getBankById(bankId) {
      return this.state.banks.find((b) => b.id === bankId) || null;
    }

    findQuestion(questionId) {
      for (const bank of this.state.banks) {
        const q = bank.questions.find((item) => item.id === questionId);
        if (q) return { bank, question: q };
      }
      return null;
    }

    setActiveBank(bankId) {
      if (this.state.banks.some((b) => b.id === bankId)) {
        this.state.activeBankId = bankId;
        this.save();
      }
    }

    createBank(name, description) {
      const bank = {
        id: uid('bank'),
        name: String(name || '新建题库').trim() || '新建题库',
        description: String(description || '').trim(),
        builtin: false,
        createdAt: Date.now(),
        questions: []
      };
      this.state.banks.unshift(bank);
      this.state.activeBankId = bank.id;
      this.save();
      return bank;
    }

    updateBank(bankId, { name, description }) {
      const bank = this.getBankById(bankId);
      if (!bank) return;
      if (name !== undefined && String(name).trim()) bank.name = String(name).trim();
      if (description !== undefined) bank.description = String(description).trim();
      this.save();
    }

    deleteBank(bankId) {
      const bank = this.getBankById(bankId);
      if (!bank) return;
      const qIds = new Set(bank.questions.map((q) => q.id));
      qIds.forEach((id) => {
        delete this.state.mistakes[id];
        delete this.state.favorites[id];
      });
      delete this.state.progress[bankId];
      this.state.banks = this.state.banks.filter((b) => b.id !== bankId);
      if (this.state.activeBankId === bankId) {
        this.state.activeBankId = this.state.banks[0] ? this.state.banks[0].id : null;
      }
      this.save();
    }

    resetBankProgress(bankId) {
      delete this.state.progress[bankId];
      this.save();
    }

    restoreSampleBanks() {
      const samples = getBundledBanks();
      let added = 0;
      samples.forEach((sb) => {
        const existingIdx = this.state.banks.findIndex((b) => b.id === sb.id);
        if (existingIdx === -1) {
          this.state.banks.push(sb);
          added++;
        } else {
          this.state.banks[existingIdx] = sb;
          added++;
        }
      });
      if (!this.state.activeBankId && this.state.banks[0]) {
        this.state.activeBankId = this.state.banks[0].id;
      }
      this.save();
      return added;
    }

    addQuestion(bankId, rawQuestion) {
      const bank = this.getBankById(bankId) || this.getActiveBank();
      if (!bank) return null;
      const q = normalizeQuestion(rawQuestion);
      bank.questions.push(q);
      this.save();
      return q;
    }

    addQuestionsBulk(bankId, rawList) {
      const bank = this.getBankById(bankId) || this.getActiveBank();
      if (!bank) return 0;
      let count = 0;
      rawList.forEach((raw) => {
        const q = normalizeQuestion({ ...raw, id: uid('q') });
        if (q.stem) {
          bank.questions.push(q);
          count++;
        }
      });
      this.save();
      return count;
    }

    updateQuestion(bankId, questionId, rawQuestion) {
      const bank = this.getBankById(bankId);
      if (!bank) return null;
      const idx = bank.questions.findIndex((q) => q.id === questionId);
      if (idx === -1) return null;
      const updated = normalizeQuestion({
        ...rawQuestion,
        id: questionId,
        createdAt: bank.questions[idx].createdAt
      });
      bank.questions[idx] = updated;
      this.save();
      return updated;
    }

    deleteQuestion(bankId, questionId) {
      const bank = this.getBankById(bankId);
      if (!bank) return;
      bank.questions = bank.questions.filter((q) => q.id !== questionId);
      delete this.state.mistakes[questionId];
      delete this.state.favorites[questionId];
      if (this.state.progress[bankId] && this.state.progress[bankId].answered) {
        delete this.state.progress[bankId].answered[questionId];
      }
      this.save();
    }

    getBankProgress(bankId) {
      if (!this.state.progress[bankId]) {
        this.state.progress[bankId] = { lastIndex: 0, answered: {} };
      }
      return this.state.progress[bankId];
    }

    setLastIndex(bankId, index) {
      const p = this.getBankProgress(bankId);
      p.lastIndex = Math.max(0, index);
      this.save();
    }

    evaluateAnswer(question, userAnswer) {
      const ci = this.state.settings.fillCaseInsensitive;
      if (question.type === 'single') {
        const ua = String(userAnswer || '').toUpperCase();
        return { isCorrect: ua === question.answer };
      }
      if (question.type === 'multiple') {
        const ua = Array.isArray(userAnswer) ? Array.from(new Set(userAnswer.map((x) => String(x).toUpperCase()))).sort() : [];
        const std = Array.isArray(question.answer) ? [...question.answer].sort() : [];
        const isCorrect = ua.length === std.length && ua.every((v, i) => v === std[i]);
        return { isCorrect };
      }
      if (question.type === 'judge') {
        return { isCorrect: Boolean(userAnswer) === Boolean(question.answer) };
      }
      if (question.type === 'fill') {
        const inputs = Array.isArray(userAnswer) ? userAnswer : [String(userAnswer || '')];
        const expectedList = Array.isArray(question.answer) ? question.answer : [String(question.answer || '')];
        const perBlank = expectedList.map((expected, idx) => {
          const rawInput = inputs[idx] || '';
          const normInput = normalizeTextForCompare(rawInput, ci);
          const acceptedVariants = String(expected)
            .split('/')
            .map((v) => normalizeTextForCompare(v, ci))
            .filter(Boolean);
          return normInput.length > 0 && acceptedVariants.includes(normInput);
        });
        return { isCorrect: perBlank.length > 0 && perBlank.every(Boolean), perBlank };
      }
      if (question.type === 'short') {
        return { isCorrect: Boolean(userAnswer && userAnswer.selfCorrect) };
      }
      return { isCorrect: false };
    }

    recordAnswer(bankId, questionId, isCorrect, userAnswer) {
      const p = this.getBankProgress(bankId);
      p.answered[questionId] = {
        status: isCorrect ? 'correct' : 'wrong',
        userAnswer,
        updatedAt: Date.now()
      };

      const today = todayKey();
      if (!this.state.dailyStats[today]) {
        this.state.dailyStats[today] = { done: 0, correct: 0 };
      }
      this.state.dailyStats[today].done += 1;
      if (isCorrect) this.state.dailyStats[today].correct += 1;

      const threshold = Number(this.state.settings.mistakeRemoveThreshold);
      let mistakeEvent = { action: 'none' };

      if (!isCorrect) {
        const prev = this.state.mistakes[questionId];
        this.state.mistakes[questionId] = {
          bankId,
          wrongCount: prev ? prev.wrongCount + 1 : 1,
          consecutiveCorrect: 0,
          lastWrongAt: Date.now(),
          lastUserAnswer: userAnswer
        };
        mistakeEvent = {
          action: prev ? 'updated' : 'added',
          wrongCount: this.state.mistakes[questionId].wrongCount
        };
      } else if (this.state.mistakes[questionId]) {
        const rec = this.state.mistakes[questionId];
        rec.consecutiveCorrect = (rec.consecutiveCorrect || 0) + 1;
        if (threshold > 0 && rec.consecutiveCorrect >= threshold) {
          const snapshot = deepClone(rec);
          delete this.state.mistakes[questionId];
          mistakeEvent = { action: 'removed', previousRecord: snapshot };
        } else if (threshold > 0) {
          mistakeEvent = {
            action: 'progress',
            remaining: threshold - rec.consecutiveCorrect
          };
        }
      }

      this.save();
      return mistakeEvent;
    }

    restoreMistake(questionId, record) {
      if (!record) return;
      this.state.mistakes[questionId] = {
        ...record,
        consecutiveCorrect: 0
      };
      this.save();
    }

    removeMistake(questionId) {
      if (this.state.mistakes[questionId]) {
        delete this.state.mistakes[questionId];
        this.save();
      }
    }

    clearMistakes(bankIdOrAll) {
      if (!bankIdOrAll || bankIdOrAll === 'all') {
        this.state.mistakes = {};
      } else {
        Object.keys(this.state.mistakes).forEach((qId) => {
          if (this.state.mistakes[qId].bankId === bankIdOrAll) {
            delete this.state.mistakes[qId];
          }
        });
      }
      this.save();
    }

    isFavorite(questionId) {
      return Boolean(this.state.favorites[questionId]);
    }

    toggleFavorite(bankId, questionId) {
      if (this.state.favorites[questionId]) {
        delete this.state.favorites[questionId];
        this.save();
        return false;
      }
      this.state.favorites[questionId] = { bankId, addedAt: Date.now() };
      this.save();
      return true;
    }

    getMistakeItems(scope, typeFilter) {
      const activeId = this.state.activeBankId;
      const items = [];
      Object.entries(this.state.mistakes).forEach(([qId, meta]) => {
        if (scope === 'current' && meta.bankId !== activeId) return;
        const found = this.findQuestion(qId);
        if (!found) return;
        if (typeFilter && typeFilter !== 'all' && found.question.type !== typeFilter) return;
        items.push({ ...found, meta });
      });
      items.sort((a, b) => (b.meta.lastWrongAt || 0) - (a.meta.lastWrongAt || 0));
      return items;
    }

    getFavoriteItems(scope, typeFilter) {
      const activeId = this.state.activeBankId;
      const items = [];
      Object.entries(this.state.favorites).forEach(([qId, meta]) => {
        if (scope === 'current' && meta.bankId !== activeId) return;
        const found = this.findQuestion(qId);
        if (!found) return;
        if (typeFilter && typeFilter !== 'all' && found.question.type !== typeFilter) return;
        items.push({ ...found, meta });
      });
      items.sort((a, b) => (b.meta.addedAt || 0) - (a.meta.addedAt || 0));
      return items;
    }

    getBankStats(bankId) {
      const bank = this.getBankById(bankId);
      if (!bank) return { total: 0, done: 0, correct: 0, wrong: 0, accuracy: 0, mistakes: 0, favorites: 0 };
      const p = this.state.progress[bankId] || { answered: {} };
      const qIds = new Set(bank.questions.map((q) => q.id));
      let done = 0;
      let correct = 0;
      let wrong = 0;
      qIds.forEach((id) => {
        const rec = p.answered[id];
        if (rec) {
          done++;
          if (rec.status === 'correct') correct++;
          else wrong++;
        }
      });
      const mistakes = Object.keys(this.state.mistakes).filter((id) => qIds.has(id)).length;
      const favorites = Object.keys(this.state.favorites).filter((id) => qIds.has(id)).length;
      const accuracy = done > 0 ? Math.round((correct / done) * 100) : 0;
      return { total: bank.questions.length, done, correct, wrong, accuracy, mistakes, favorites };
    }

    getTodayStats() {
      return this.state.dailyStats[todayKey()] || { done: 0, correct: 0 };
    }

    updateSettings(patch) {
      this.state.settings = { ...this.state.settings, ...patch };
      this.save();
    }

    exportFullBackup() {
      return {
        app: 'qingzhou-quiz',
        type: 'qingzhou_backup',
        exportedAt: new Date().toISOString(),
        state: deepClone(this.state)
      };
    }

    importFullBackup(backupObj) {
      if (!backupObj || !backupObj.state || !Array.isArray(backupObj.state.banks)) {
        throw new Error('备份文件格式无效');
      }
      const defaults = createDefaultState();
      this.state = {
        ...defaults,
        ...backupObj.state,
        settings: { ...defaults.settings, ...(backupObj.state.settings || {}) }
      };
      this.save();
    }
  }

  global.QuizStore = QuizStore;
  global.QUIZ_UTILS = {
    TYPE_LABELS,
    uid,
    deepClone,
    normalizeQuestion,
    normalizeTextForCompare
  };
})(window);
