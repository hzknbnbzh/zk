(function (global) {
  'use strict';

  const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

  function pickField(row, aliases) {
    const keys = Object.keys(row || {});
    for (const alias of aliases) {
      const target = alias.toLowerCase();
      for (const k of keys) {
        if (k.trim().toLowerCase() === target) {
          const val = row[k];
          if (val !== undefined && val !== null && String(val).trim() !== '') {
            return String(val).trim();
          }
        }
      }
    }
    return '';
  }

  function detectQuestionType(rawType, options, rawAnswer) {
    const s = String(rawType || '').trim().toLowerCase();
    if (/多选|multiple|multi/.test(s)) return 'multiple';
    if (/单选|single/.test(s)) return 'single';
    if (/判断|是非|judge|bool|tf|true/.test(s)) return 'judge';
    if (/填空|fill|blank/.test(s)) return 'fill';
    if (/简答|问答|主观|论述|short|essay/.test(s)) return 'short';

    // Auto-infer when type column is omitted
    const ans = String(rawAnswer || '').trim();
    if (options.length >= 2) {
      const cleanLetters = ans.toUpperCase().replace(/[^A-H]/g, '');
      return cleanLetters.length > 1 ? 'multiple' : 'single';
    }
    if (/^(对|错|正确|错误|是|否|true|false|t|f|√|×)$/i.test(ans)) {
      return 'judge';
    }
    if (ans.length > 36) return 'short';
    return 'fill';
  }

  function parseOptionsFromRow(row) {
    const options = [];
    // 1) Check individual columns: 选项A / A / optionA ...
    LETTERS.forEach((letter) => {
      const val = pickField(row, [
        `选项${letter}`,
        `选项 ${letter}`,
        `option${letter}`,
        `option_${letter}`,
        `opt${letter}`,
        letter
      ]);
      if (val) {
        options.push({ key: letter, text: val });
      }
    });
    if (options.length > 0) return options;

    // 2) Fallback: single combined 选项 / options column
    const combined = pickField(row, ['选项', '全部选项', 'options', 'choices']);
    if (!combined) return [];
    const parts = combined.split(/\r?\n|\||｜/).map((p) => p.trim()).filter(Boolean);
    parts.forEach((part, idx) => {
      const m = part.match(/^([A-Ha-h])[\.\、\)\s：:]+(.*)$/);
      if (m) {
        options.push({ key: m[1].toUpperCase(), text: m[2].trim() });
      } else if (LETTERS[idx]) {
        options.push({ key: LETTERS[idx], text: part });
      }
    });
    return options;
  }

  function rowToQuestion(row) {
    if (!row || typeof row !== 'object') return null;

    // Already normalized JSON object?
    if (row.stem && row.type && ['single', 'multiple', 'judge', 'fill', 'short'].includes(row.type)) {
      return global.QUIZ_UTILS.normalizeQuestion(row);
    }

    const stem = pickField(row, ['题干', '题目', '问题', '题目内容', '内容', 'question', 'stem', 'title']);
    if (!stem) return null;

    const rawType = pickField(row, ['题型', '类型', '题目类型', 'type']);
    const options = parseOptionsFromRow(row);
    const rawAnswer = pickField(row, ['答案', '正确答案', '参考答案', '标准答案', 'answer', 'ans']);
    const explanation = pickField(row, ['解析', '答案解析', '详解', '说明', '备注', 'explanation', 'analysis']);
    const chapter = pickField(row, ['章节', '分类', '标签', '科目', '模块', 'chapter', 'category', 'tag']) || '未分类';
    const keywords = pickField(row, ['关键词', '得分点', '要点', 'keywords']);

    const type = detectQuestionType(rawType, options, rawAnswer);

    return global.QUIZ_UTILS.normalizeQuestion({
      type,
      stem,
      options,
      answer: rawAnswer,
      explanation,
      chapter,
      keywords
    });
  }

  function decodeTextBuffer(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    // Try UTF-8 first
    const utf8Text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    if (!utf8Text.includes('\uFFFD')) {
      return utf8Text.replace(/^\uFEFF/, '');
    }
    // Fallback to GBK / GB18030 (very common on Chinese Windows Excel CSV exports)
    try {
      return new TextDecoder('gb18030', { fatal: false }).decode(bytes).replace(/^\uFEFF/, '');
    } catch (_) {
      try {
        return new TextDecoder('gbk', { fatal: false }).decode(bytes).replace(/^\uFEFF/, '');
      } catch (__) {
        return utf8Text.replace(/^\uFEFF/, '');
      }
    }
  }

  function parseCsvString(text) {
    const rows = [];
    let current = [];
    let field = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"') {
          if (text[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        current.push(field);
        field = '';
      } else if (ch === '\r') {
        if (text[i + 1] === '\n') i++;
        current.push(field);
        rows.push(current);
        current = [];
        field = '';
      } else if (ch === '\n') {
        current.push(field);
        rows.push(current);
        current = [];
        field = '';
      } else {
        field += ch;
      }
    }
    if (field.length > 0 || current.length > 0) {
      current.push(field);
      rows.push(current);
    }

    const nonEmpty = rows.filter((r) => r.some((cell) => String(cell || '').trim() !== ''));
    if (nonEmpty.length < 2) return [];
    const headers = nonEmpty[0].map((h) => String(h || '').trim());
    return nonEmpty.slice(1).map((vals) => {
      const obj = {};
      headers.forEach((h, idx) => {
        if (h) obj[h] = vals[idx] !== undefined ? vals[idx] : '';
      });
      return obj;
    });
  }

  async function parseImportFile(file) {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    const baseName = file.name.replace(/\.[^.]+$/, '');
    const buffer = await file.arrayBuffer();

    if (ext === 'json') {
      const text = decodeTextBuffer(buffer);
      const data = JSON.parse(text);
      if (data && data.type === 'qingzhou_backup' && data.state) {
        return { kind: 'backup', backup: data, suggestedName: baseName };
      }
      let rawList = [];
      let suggestedName = baseName;
      if (Array.isArray(data)) {
        rawList = data;
      } else if (data && Array.isArray(data.questions)) {
        rawList = data.questions;
        if (data.name) suggestedName = data.name;
      } else {
        throw new Error('JSON 文件应为题目数组，或包含 questions 字段的题库对象');
      }
      const questions = rawList.map(rowToQuestion).filter(Boolean);
      return { kind: 'questions', questions, suggestedName };
    }

    if (ext === 'csv') {
      const text = decodeTextBuffer(buffer);
      const rows = parseCsvString(text);
      const questions = rows.map(rowToQuestion).filter(Boolean);
      return { kind: 'questions', questions, suggestedName: baseName };
    }

    if (ext === 'xlsx' || ext === 'xls') {
      if (!global.XLSX) {
        throw new Error('Excel 解析组件未加载，请刷新页面后重试');
      }
      const workbook = global.XLSX.read(buffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) throw new Error('Excel 文件中没有工作表');
      const sheet = workbook.Sheets[firstSheetName];
      const rows = global.XLSX.utils.sheet_to_json(sheet, { defval: '' });
      const questions = rows.map(rowToQuestion).filter(Boolean);
      return { kind: 'questions', questions, suggestedName: baseName };
    }

    throw new Error('不支持的文件格式，请选择 .xlsx、.xls、.csv 或 .json 文件');
  }

  function questionToTableRow(q) {
    const optMap = {};
    LETTERS.forEach((l) => { optMap[`选项${l}`] = ''; });
    if (Array.isArray(q.options)) {
      q.options.forEach((opt) => {
        const key = String(opt.key || '').toUpperCase();
        if (LETTERS.includes(key)) {
          optMap[`选项${key}`] = opt.text || '';
        }
      });
    }

    let answerStr = '';
    if (q.type === 'single') answerStr = q.answer || '';
    else if (q.type === 'multiple') answerStr = Array.isArray(q.answer) ? q.answer.join('') : String(q.answer || '');
    else if (q.type === 'judge') answerStr = q.answer ? '正确' : '错误';
    else if (q.type === 'fill') answerStr = Array.isArray(q.answer) ? q.answer.join('|') : String(q.answer || '');
    else if (q.type === 'short') answerStr = String(q.answer || '');

    return {
      题型: global.QUIZ_UTILS.TYPE_LABELS[q.type] || '单选题',
      章节: q.chapter || '未分类',
      题干: q.stem || '',
      选项A: optMap['选项A'],
      选项B: optMap['选项B'],
      选项C: optMap['选项C'],
      选项D: optMap['选项D'],
      选项E: optMap['选项E'],
      选项F: optMap['选项F'],
      答案: answerStr,
      关键词: Array.isArray(q.keywords) ? q.keywords.join('、') : '',
      解析: q.explanation || ''
    };
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 300);
  }

  function exportQuestionsToJson(name, description, questions, filename) {
    const payload = {
      name,
      description: description || '',
      exportedAt: new Date().toISOString(),
      questions
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    triggerDownload(blob, filename || `${name}.json`);
  }

  function csvEscape(val) {
    const s = String(val === undefined || val === null ? '' : val);
    if (/[",\r\n]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  function exportQuestionsToCsv(questions, filename) {
    const rows = questions.map(questionToTableRow);
    const headers = ['题型', '章节', '题干', '选项A', '选项B', '选项C', '选项D', '选项E', '选项F', '答案', '关键词', '解析'];
    const lines = [headers.join(',')];
    rows.forEach((r) => {
      lines.push(headers.map((h) => csvEscape(r[h])).join(','));
    });
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    triggerDownload(blob, filename || '题库导出.csv');
  }

  function exportQuestionsToXlsx(questions, filename, sheetName) {
    if (!global.XLSX) {
      throw new Error('Excel 导出组件未加载');
    }
    const rows = questions.map(questionToTableRow);
    const ws = global.XLSX.utils.json_to_sheet(rows);
    ws['!cols'] = [
      { wch: 10 }, { wch: 14 }, { wch: 42 },
      { wch: 20 }, { wch: 20 }, { wch: 20 }, { wch: 20 }, { wch: 14 }, { wch: 14 },
      { wch: 20 }, { wch: 18 }, { wch: 38 }
    ];
    const wb = global.XLSX.utils.book_new();
    global.XLSX.utils.book_append_sheet(wb, ws, (sheetName || '题库').slice(0, 30));
    const wbout = global.XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([wbout], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    triggerDownload(blob, filename || '题库导出.xlsx');
  }

  function getTemplateQuestions() {
    return [
      {
        type: 'single',
        chapter: '示例章节',
        stem: '以下哪项是 HTTP 协议默认使用的端口号？',
        options: [
          { key: 'A', text: '21' },
          { key: 'B', text: '22' },
          { key: 'C', text: '80' },
          { key: 'D', text: '443' }
        ],
        answer: 'C',
        explanation: 'HTTP 默认端口是 80，HTTPS 默认端口是 443。'
      },
      {
        type: 'multiple',
        chapter: '示例章节',
        stem: '以下哪些属于前端基础三大核心技术？（多选）',
        options: [
          { key: 'A', text: 'HTML' },
          { key: 'B', text: 'CSS' },
          { key: 'C', text: 'JavaScript' },
          { key: 'D', text: 'MySQL' }
        ],
        answer: ['A', 'B', 'C'],
        explanation: 'HTML、CSS 与 JavaScript 是 Web 前端核心技术，MySQL 属于关系型数据库。'
      },
      {
        type: 'judge',
        chapter: '示例章节',
        stem: '地球围绕太阳公转一圈的时间大约是一年。',
        answer: true,
        explanation: '地球公转周期约为 365.25 天，即一年。'
      },
      {
        type: 'fill',
        chapter: '示例章节',
        stem: '水的化学式是___，由氢元素和___元素组成。',
        answer: ['H2O', '氧/氧元素'],
        explanation: '多个空请用竖线 | 分隔，同一空支持多个等价答案时用斜杠 / 分隔。'
      },
      {
        type: 'short',
        chapter: '示例章节',
        stem: '请简述定时复盘错题的好处。',
        answer: '定时复盘错题可以帮助精准定位知识盲区，避免重复犯错，并通过间隔重复加深长期记忆。',
        keywords: ['知识盲区', '避免重复犯错', '间隔重复'],
        explanation: '简答题支持填写“关键词”（用顿号或逗号分隔），查看答案时会自动高亮命中的要点。'
      }
    ];
  }

  function downloadTemplate(format) {
    const list = getTemplateQuestions();
    if (format === 'xlsx') {
      exportQuestionsToXlsx(list, '轻舟刷题-导入模板.xlsx', '导入模板');
    } else if (format === 'csv') {
      exportQuestionsToCsv(list, '轻舟刷题-导入模板.csv');
    } else {
      exportQuestionsToJson('导入模板示例题库', '包含单选、多选、判断、填空、简答五种标准题型格式', list, '轻舟刷题-导入模板.json');
    }
  }

  global.QUIZ_IO = {
    parseImportFile,
    exportQuestionsToJson,
    exportQuestionsToCsv,
    exportQuestionsToXlsx,
    downloadTemplate,
    triggerDownload
  };
})(window);
