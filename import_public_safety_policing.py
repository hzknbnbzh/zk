#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
解析两份原始复习 HTML：
1. assets/handbooks/public-safety.html（公共安全管理 · 255题）
   -> 生成 js/publicSafetyBank.js 与 exports/公共安全管理_255题.json
2. assets/handbooks/emergency-policing.html（突发事件处置警务 · 10道自测 + 21张核心考点卡 = 31题）
   -> 生成 js/emergencyPolicingBank.js 与 exports/突发事件处置警务_31题.json
"""

import json
import os
import re
from html import unescape
from html.parser import HTMLParser

APP_DIR = os.path.dirname(os.path.abspath(__file__))
SAFETY_HTML = os.path.join(APP_DIR, "assets", "handbooks", "public-safety.html")
POLICING_HTML = os.path.join(APP_DIR, "assets", "handbooks", "emergency-policing.html")

OUT_SAFETY_JS = os.path.join(APP_DIR, "js", "publicSafetyBank.js")
OUT_SAFETY_JSON = os.path.join(APP_DIR, "exports", "公共安全管理_255题.json")

OUT_POLICING_JS = os.path.join(APP_DIR, "js", "emergencyPolicingBank.js")
OUT_POLICING_JSON = os.path.join(APP_DIR, "exports", "突发事件处置警务_31题.json")


def clean_ws(s: str) -> str:
    s = unescape(s or "")
    s = re.sub(r"[ \t\r\f\v]+", " ", s)
    s = re.sub(r" *\n *", "\n", s)
    s = re.sub(r"\n{3,}", "\n\n", s)
    return s.strip()


def format_table_rows(table):
    """Format a 2D table cleanly for mobile & tablet reading."""
    if not table or not isinstance(table, list):
        return ""
    headers = [clean_ws(str(c)) for c in table[0]]
    lines = []
    for row in table[1:]:
        cells = [clean_ws(str(c)) for c in row]
        if not any(cells):
            continue
        if len(headers) >= 2 and len(cells) >= 2:
            head_title = cells[0]
            pairs = []
            for idx in range(1, min(len(headers), len(cells))):
                if cells[idx]:
                    pairs.append(f"{headers[idx]}：{cells[idx]}")
            lines.append(f"• {head_title}｜" + "；".join(pairs))
        else:
            lines.append("• " + "｜".join(c for c in cells if c))
    return "\n".join(lines)


def extract_subjective_keywords(answer: str, max_kw: int = 8):
    """Extract concise scoring keywords from a subjective answer for highlighting."""
    if not answer:
        return []
    kws = []
    seen = set()

    def add_kw(raw):
        cand = re.sub(r"[（(][^）)]*分[^）)]*[）)]", "", raw)
        cand = re.sub(r"^[（(]?\s*[一二三四五六七八九十\d]+[）).、：:\s]+", "", cand)
        cand = cand.strip(" ，。；：:、！？!?.《》“”\"'·•")
        if 2 <= len(cand) <= 18 and cand not in seen:
            # Verify substring appears in answer (case-insensitive)
            if cand.lower() in answer.lower():
                seen.add(cand)
                kws.append(cand)

    # 1. Book / law titles 《...》
    for m in re.findall(r"《[^》]{2,18}》", answer):
        add_kw(m)

    # 2. Quoted terms “...”
    for m in re.findall(r"“([^”]{2,16})”", answer):
        add_kw(m)

    # 3. Numbered item headlines like "（1）xxx：" or "1. xxx。"
    for m in re.findall(r"(?:[（(][一二三四五六七八九十\d]+[）)]|\b\d+[\.、])\s*([^。；\n：:，,（(]{2,18})", answer):
        add_kw(m)

    # 4. Key numbers / time limits / percentages
    for m in re.findall(r"\d+(?:\.\d+)?\s*(?:日|小时|年|米|毫米|公斤|分|%|J/cm²|倍|人)", answer):
        add_kw(m)

    return kws[:max_kw]


def parse_public_safety():
    with open(SAFETY_HTML, "r", encoding="utf-8") as f:
        html = f.read()

    m = re.search(r"const\s+DATA\s*=\s*(\{.*)", html, re.S)
    assert m, "Could not find const DATA = {...} in public-safety.html"
    data, _ = json.JSONDecoder().raw_decode(m.group(1))
    raw_qs = data["questions"]
    assert len(raw_qs) == 255, f"Expected 255 questions, got {len(raw_qs)}"

    out_questions = []
    type_counts = {}

    for q in raw_qs:
        qid = q["id"]
        rtype = q["type"]
        chapter = q.get("chapterName") or f"第{q.get('chapter', '')}章"
        is_wrong = bool(q.get("isWrong"))

        if is_wrong:
            section = "★ 历史错题"
        elif rtype == "essay":
            section = "论述题"
        elif rtype == "case":
            section = "案例分析题"
        elif rtype == "short":
            section = "简答题"
        else:
            section = "常规客观题"

        exp_parts = []
        if is_wrong:
            my_wrong = clean_ws(q.get("myWrongAns") or "")
            if my_wrong:
                exp_parts.append(f"【原卷历史错题】曾误选：{my_wrong}，正确答案为：{q.get('ans')}。")
            else:
                exp_parts.append("【原卷历史错题】本题曾在历史刷题中答错，建议重点复盘。")
        if q.get("diffNote"):
            exp_parts.append(f"【口径核对提示】{clean_ws(q['diffNote'])}")
        file_exp = clean_ws(q.get("fileExp") or "")
        opt_exp = clean_ws(q.get("optExp") or "")
        if file_exp:
            exp_parts.append(file_exp)
        if opt_exp and opt_exp != file_exp:
            exp_parts.append(opt_exp)
        explanation = "\n".join(exp_parts).strip()

        item = {
            "id": f"ps_{qid:03d}",
            "chapter": chapter,
            "section": section,
            "origNo": f"#{qid}",
            "explanation": explanation,
        }

        if rtype == "single":
            item["type"] = "single"
            item["stem"] = clean_ws(q.get("stem", ""))
            item["options"] = [
                {"key": o["key"].strip().upper(), "text": clean_ws(o["text"])}
                for o in q.get("options", [])
            ]
            item["answer"] = re.sub(r"[^A-H]", "", str(q.get("ans", "")).upper())[:1]
            assert item["options"] and item["answer"], f"Invalid single Q#{qid}"

        elif rtype == "multi":
            item["type"] = "multiple"
            item["stem"] = clean_ws(q.get("stem", ""))
            item["options"] = [
                {"key": o["key"].strip().upper(), "text": clean_ws(o["text"])}
                for o in q.get("options", [])
            ]
            item["answer"] = sorted(set(re.findall(r"[A-H]", str(q.get("ans", "")).upper())))
            assert item["options"] and item["answer"], f"Invalid multi Q#{qid}"

        elif rtype == "judge":
            item["type"] = "judge"
            item["stem"] = clean_ws(q.get("stem", ""))
            ans_raw = clean_ws(str(q.get("ans", ""))).lower()
            item["answer"] = ans_raw in ("正确", "对", "true", "t", "yes", "√", "1")

        elif rtype == "blank":
            item["type"] = "fill"
            item["stem"] = clean_ws(q.get("blankStem") or q.get("stem", ""))
            blanks = q.get("blanks") or [clean_ws(str(q.get("ans", "")))]
            item["answer"] = [clean_ws(str(b)) for b in blanks if clean_ws(str(b))]
            assert item["answer"], f"Invalid blank Q#{qid}"

        elif rtype in ("short", "essay", "case"):
            item["type"] = "short"
            if rtype == "case":
                mat_lines = [clean_ws(m_line) for m_line in (q.get("material") or []) if clean_ws(m_line)]
                ask_txt = clean_ws(q.get("ask") or "")
                stem_parts = []
                if q.get("stem") and clean_ws(q["stem"]):
                    stem_parts.append(clean_ws(q["stem"]))
                if mat_lines:
                    stem_parts.append("【案例材料】\n" + "\n".join(mat_lines))
                if ask_txt:
                    stem_parts.append("【案例提问】\n" + ask_txt)
                item["stem"] = "\n\n".join(stem_parts)
            elif rtype == "essay":
                base_stem = clean_ws(q.get("stem", ""))
                item["stem"] = base_stem if base_stem.startswith("【论述题】") else f"【论述题】{base_stem}"
            else:
                item["stem"] = clean_ws(q.get("stem", ""))

            ans_text = clean_ws(str(q.get("ans", "")))
            if q.get("tables"):
                tbl_blocks = [format_table_rows(t) for t in q["tables"] if t]
                tbl_str = "\n\n".join(b for b in tbl_blocks if b)
                if tbl_str:
                    ans_text = f"{ans_text}\n\n{tbl_str}".strip()
            item["answer"] = ans_text
            item["keywords"] = extract_subjective_keywords(ans_text, max_kw=8)
            assert item["stem"] and item["answer"], f"Invalid subjective Q#{qid}"
        else:
            raise ValueError(f"Unexpected question type {rtype} on Q#{qid}")

        type_counts[item["type"]] = type_counts.get(item["type"], 0) + 1
        out_questions.append(item)

    bank = {
        "id": "bank_public_safety_255",
        "name": "公共安全管理（255题）",
        "description": "收录第1~10章共 255 题（单选 160 / 多选 50 / 判断 8 / 填空 7 / 简答 18 / 论述 6 / 案例 6），含 96 道原卷历史错题标签与逐题解析。",
        "builtin": True,
        "autoActivate": True,
        "createdAt": 1735459200000,
        "questions": out_questions,
    }
    print(f"[公共安全管理] 解析完成：{len(out_questions)} 题，分布={type_counts}")
    return bank


class CardBodyTextExtractor(HTMLParser):
    """Convert rich card-body HTML into crisp, structured plain text for recitation."""

    def __init__(self):
        super().__init__()
        self.parts = []
        self.skip_depth = 0
        self.skip_tags = {"svg", "script", "style"}
        self.in_note_cue = 0
        self.in_table = False
        self.in_row = False
        self.in_cell = False
        self.table_rows = []
        self.cur_row = []
        self.cur_cell = []
        self.in_flow = False
        self.flow_items = []
        self.in_flow_node = 0
        self.cur_flow_node = []

    def _has_class(self, attrs, cls_name):
        for k, v in attrs:
            if k == "class" and v and cls_name in v.split():
                return True
        return False

    def handle_starttag(self, tag, attrs):
        if self.skip_depth > 0:
            self.skip_depth += 1
            return
        if tag in self.skip_tags:
            self.skip_depth = 1
            return
        if self._has_class(attrs, "note-cue"):
            self.in_note_cue = 1
            return
        if self.in_note_cue > 0:
            self.in_note_cue += 1
            return
        if self._has_class(attrs, "diagram-caption"):
            self.parts.append("\n[图示说明] ")
            return

        if tag == "table":
            self.in_table = True
            self.table_rows = []
            return
        if self.in_table:
            if tag == "tr":
                self.in_row = True
                self.cur_row = []
            elif tag in ("td", "th"):
                self.in_cell = True
                self.cur_cell = []
            elif tag == "br" and self.in_cell:
                self.cur_cell.append(" / ")
            return

        if self._has_class(attrs, "flow-row") or self._has_class(attrs, "flow-chain"):
            self.in_flow = True
            self.flow_items = []
            return
        if self.in_flow:
            if self._has_class(attrs, "flow-node"):
                self.in_flow_node = 1
                self.cur_flow_node = []
                return
            elif self.in_flow_node > 0:
                self.in_flow_node += 1
                return
            elif self._has_class(attrs, "flow-arrow"):
                return

        if tag in ("h3", "h4"):
            self.parts.append("\n【")
        elif tag == "summary":
            self.parts.append("\n▸ ")
        elif tag == "li":
            self.parts.append("\n• ")
        elif tag in ("p", "div"):
            if self._has_class(attrs, "motto-text"):
                self.parts.append("\n★ ")
            else:
                self.parts.append("\n")
        elif tag == "br":
            self.parts.append("\n")

    def handle_endtag(self, tag):
        if self.skip_depth > 0:
            self.skip_depth -= 1
            return
        if self.in_note_cue > 0:
            self.in_note_cue -= 1
            return

        if self.in_table:
            if tag in ("td", "th") and self.in_cell:
                self.cur_row.append(clean_ws("".join(self.cur_cell)))
                self.in_cell = False
            elif tag == "tr" and self.in_row:
                if any(self.cur_row):
                    self.table_rows.append(self.cur_row)
                self.in_row = False
            elif tag == "table":
                self.in_table = False
                if self.table_rows:
                    self.parts.append("\n" + format_table_rows(self.table_rows) + "\n")
            return

        if self.in_flow:
            if self.in_flow_node > 0:
                self.in_flow_node -= 1
                if self.in_flow_node == 0:
                    node_txt = clean_ws("".join(self.cur_flow_node))
                    if node_txt:
                        self.flow_items.append(node_txt)
                return
            if tag == "div" and self.flow_items:
                self.in_flow = False
                self.parts.append("\n【流程】" + " → ".join(self.flow_items) + "\n")
                self.flow_items = []
                return

        if tag in ("h3", "h4"):
            self.parts.append("】\n")
        elif tag == "summary":
            self.parts.append("\n")
        elif tag in ("p", "li", "blockquote"):
            self.parts.append("\n")

    def handle_data(self, data):
        if self.skip_depth > 0 or self.in_note_cue > 0:
            return
        if self.in_table:
            if self.in_cell:
                self.cur_cell.append(data)
            return
        if self.in_flow:
            if self.in_flow_node > 0:
                self.cur_flow_node.append(data)
            return
        self.parts.append(data)

    def get_text(self):
        raw = "".join(self.parts)
        lines = [re.sub(r"[ \t]+", " ", ln).strip() for ln in raw.splitlines()]
        # Remove empty lines around bullets & collapse redundant blanks
        cleaned = []
        for ln in lines:
            if not ln:
                if cleaned and cleaned[-1] != "":
                    cleaned.append("")
                continue
            if ln in ("•", "→"):
                continue
            cleaned.append(ln)
        return "\n".join(cleaned).strip()


def parse_emergency_policing():
    with open(POLICING_HTML, "r", encoding="utf-8") as f:
        html = f.read()

    out_questions = []

    # Part 1: Parse 10 quizData questions
    mq = re.search(r"const\s+quizData\s*=\s*(\[.*?\]);", html, re.S)
    assert mq, "Could not find const quizData in emergency-policing.html"
    q_js = mq.group(1)
    # Parse JS object array into Python via quick JS->JSON normalization
    # Extract each object block safely using regex on known keys
    item_blocks = re.findall(r"\{([^{}]*type:\s*'[^{}]*)\}", q_js, re.S)
    assert len(item_blocks) == 10, f"Expected 10 quizData items, got {len(item_blocks)}"

    letters = "ABCDEFGH"
    for idx, blk in enumerate(item_blocks, 1):
        is_multi = "multi: true" in blk
        qm = re.search(r"q:\s*'([^']*)'", blk)
        em = re.search(r"exp:\s*'([^']*)'", blk)
        am = re.search(r"ans:\s*\[([^\]]+)\]", blk)
        om = re.search(r"opts:\s*\[(.*?)\]", blk, re.S)
        assert qm and em and am and om, f"Failed parsing quizData item {idx}"

        stem = re.sub(r"^\d+\.\s*", "", clean_ws(qm.group(1)))
        raw_opts = re.findall(r"'([^']*)'", om.group(1))
        options = []
        for oi, opt_raw in enumerate(raw_opts):
            opt_clean = re.sub(r"^[A-H][\.、\s]+", "", clean_ws(opt_raw))
            options.append({"key": letters[oi], "text": opt_clean})

        ans_indices = [int(x.strip()) for x in am.group(1).split(",") if x.strip().isdigit()]
        if is_multi:
            q_type = "multiple"
            ans_val = sorted(letters[i] for i in ans_indices)
            sec_name = "不定项选择题"
        else:
            q_type = "single"
            ans_val = letters[ans_indices[0]]
            sec_name = "单选题"

        out_questions.append({
            "id": f"ep_q{idx:02d}",
            "type": q_type,
            "chapter": "高频易错自测题（10题）",
            "section": sec_name,
            "origNo": f"自测#{idx}",
            "stem": stem,
            "options": options,
            "answer": ans_val,
            "explanation": clean_ws(em.group(1)),
        })

    # Part 2: Parse 21 structured study cards across mod-1 .. mod-6
    mod_names = {
        "mod-1": "模块01 · 基础概述与应急体系",
        "mod-2": "模块02 · 风险评估与应急预案",
        "mod-3": "模块03 · 现场秩序维护与征用 ★",
        "mod-4": "模块04 · 核生化与涉爆专项处置",
        "mod-5": "模块05 · 信息发布与媒体管理",
        "mod-6": "模块06 · 必背拓展与书本补充",
    }
    level_labels = {
        "core": "★ 核心必背",
        "important": "重点理解",
        "know": "了解即可",
    }

    secs = re.findall(r'<section[^>]*id="(mod-\d+)"[^>]*>(.*?)</section>', html, re.S)
    card_count = 0
    for sid, sbody in secs:
        chap_name = mod_names.get(sid, sid)
        cards = re.findall(
            r'<article class="card"[^>]*data-id="([^"]+)"[^>]*data-level="([^"]+)"[^>]*>(.*?)</article>',
            sbody,
            re.S,
        )
        for cid, lvl, chtml in cards:
            card_count += 1
            tm = re.search(r'<span class="card-title"[^>]*>(.*?)</span>', chtml, re.S)
            bm = re.search(r'<span class="badge[^"]*"[^>]*>(.*?)</span>', chtml, re.S)
            title = clean_ws(re.sub(r"<[^>]+>", "", tm.group(1))) if tm else cid
            badge = clean_ws(re.sub(r"<[^>]+>", "", bm.group(1))) if bm else level_labels.get(lvl, "核心考点")

            # Extract note-cue text if present
            nc_m = re.search(r'<div class="note-cue"[^>]*>(.*?)</div>', chtml, re.S)
            note_cue = ""
            if nc_m:
                note_cue = clean_ws(re.sub(r"<[^>]+>", "", nc_m.group(1)))
                note_cue = re.sub(r"^📝\s*原笔记提示[：:]\s*", "", note_cue)

            # Extract body HTML
            body_idx = chtml.find('<div class="card-body">')
            body_html = chtml[body_idx:] if body_idx != -1 else chtml

            extractor = CardBodyTextExtractor()
            extractor.feed(body_html)
            ans_text = extractor.get_text()
            assert ans_text, f"Empty extracted body for card {cid}"

            # Extract highlighted keywords (.kw and .kw-blue)
            raw_kws = re.findall(r'<span class="kw(?:-blue)?"[^>]*>(.*?)</span>', body_html, re.S)
            kws = []
            seen_kw = set()
            for rk in raw_kws:
                k = clean_ws(re.sub(r"<[^>]+>", "", rk))
                k = re.sub(r"[（(]PPT标红[）)]", "", k).strip()
                if 2 <= len(k) <= 22 and k not in seen_kw and k.lower() in ans_text.lower():
                    seen_kw.add(k)
                    kws.append(k)
            kws = kws[:10]

            stem = f"【考点背诵】{title}"
            if note_cue:
                stem += f"\n（提示：{note_cue}）"

            exp_lines = [f"考点等级：{badge}（所属：{chap_name}）。"]
            if note_cue:
                exp_lines.append(f"课堂原笔记提示：{note_cue}。")
            exp_lines.append("可在底部「复习手册 → 突发事件处置警务笔记」中查看原版排版、流程图并使用「挖空背诵」功能。")

            out_questions.append({
                "id": f"ep_{cid.replace('-', '_')}",
                "type": "short",
                "chapter": chap_name,
                "section": level_labels.get(lvl, "核心考点"),
                "origNo": title.split(" ", 1)[0],
                "stem": stem,
                "answer": ans_text,
                "keywords": kws,
                "explanation": "\n".join(exp_lines),
            })

    assert card_count == 21, f"Expected 21 study cards, got {card_count}"
    bank = {
        "id": "bank_emergency_policing_31",
        "name": "突发事件处置警务（31题）",
        "description": "收录高频易错自测题 10 题（单选 6 + 不定项 4）与六大模块 21 张核心考点背诵卡，支持关键词高亮背诵与默写自评。",
        "builtin": True,
        "autoActivate": False,
        "createdAt": 1735459201000,
        "questions": out_questions,
    }
    print(f"[突发事件处置警务] 解析完成：{len(out_questions)} 题（10道自测 + {card_count}张考点背诵卡）")
    return bank


def write_bank_files(bank, js_path, json_path, banner_comment):
    os.makedirs(os.path.dirname(js_path), exist_ok=True)
    os.makedirs(os.path.dirname(json_path), exist_ok=True)

    bank_json = json.dumps(bank, ensure_ascii=False, indent=2)
    js_code = (
        "(function (global) {\n"
        "  'use strict';\n"
        f"  // {banner_comment}\n"
        "  global.QUIZ_IMPORTED_BANKS = global.QUIZ_IMPORTED_BANKS || [];\n"
        f"  global.QUIZ_IMPORTED_BANKS.push({bank_json});\n"
        "})(window);\n"
    )
    with open(js_path, "w", encoding="utf-8") as f:
        f.write(js_code)

    export_payload = {
        "name": bank["name"],
        "description": bank["description"],
        "questions": bank["questions"],
    }
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(export_payload, f, ensure_ascii=False, indent=2)

    print(f"  -> 写入 {js_path} ({os.path.getsize(js_path)/1024:.1f} KB)")
    print(f"  -> 写入 {json_path} ({os.path.getsize(json_path)/1024:.1f} KB)")


def main():
    safety_bank = parse_public_safety()
    write_bank_files(
        safety_bank,
        OUT_SAFETY_JS,
        OUT_SAFETY_JSON,
        "公共安全管理（255题）- 自动提取自 公共安全管理_复习与刷题系统.html",
    )

    policing_bank = parse_emergency_policing()
    write_bank_files(
        policing_bank,
        OUT_POLICING_JS,
        OUT_POLICING_JSON,
        "突发事件处置警务（31题含21核心考点卡）- 自动提取自 突发事件处置警务_考点分类整理.html",
    )
    print("全部解析与校验通过！")


if __name__ == "__main__":
    main()
