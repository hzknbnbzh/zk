#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
解析 D:\策未来_C语言专项训练 下全部 13 章 Markdown 题库，
校验总题数是否为 860 题、每题均有题干/选项/答案，并生成前端内置题库 JS + 标准 JSON 文件。
"""

import json
import os
import re
import sys

APP_DIR = os.path.dirname(os.path.abspath(__file__))
SRC_DIR = r"D:\策未来_C语言专项训练"
OUT_JS = os.path.join(APP_DIR, "js", "ceweilaiCBank.js")
OUT_JSON = os.path.join(APP_DIR, "exports", "策未来_C语言专项训练_860题.json")

CHAPTER_FILES = [
    ("第1章 程序设计", "第1章_程序设计.md", 56),
    ("第2章 C语言基础知识", "第2章_C语言基础知识.md", 105),
    ("第3章 顺序结构程序设计", "第3章_顺序结构程序设计.md", 52),
    ("第4章 选择结构程序设计", "第4章_选择结构程序设计.md", 65),
    ("第5章 循环结构程序设计", "第5章_循环结构程序设计.md", 75),
    ("第6章 数组", "第6章_数组.md", 69),
    ("第7章 函数", "第7章_函数.md", 68),
    ("第8章 指针", "第8章_指针.md", 145),
    ("第9章 变量的作用域和存储类别", "第9章_变量的作用域和存储类别.md", 42),
    ("第10章 编译预处理", "第10章_编译预处理.md", 26),
    ("第11章 结构体、共用体和用户定义类型", "第11章_结构体共用体和用户定义类型.md", 80),
    ("第12章 位运算", "第12章_位运算.md", 27),
    ("第13章 文件", "第13章_文件.md", 50),
]


def dedent_option_body(lines):
    """Strip common 2-space markdown list continuation indent while preserving code indentation."""
    cleaned = []
    for ln in lines:
        if ln.startswith("  "):
            cleaned.append(ln[2:])
        elif ln.startswith("\t"):
            cleaned.append(ln[1:])
        else:
            cleaned.append(ln)
    return "\n".join(cleaned).strip()


def parse_chapter_file(chapter_name, filepath, chapter_idx):
    with open(filepath, "r", encoding="utf-8") as f:
        content = f.read().replace("\r\n", "\n")

    lines = content.split("\n")
    questions = []
    current_section = chapter_name

    # Split into section & question blocks using line scan (respecting fenced code blocks!)
    i = 0
    n = len(lines)
    in_fence = False

    # Collect raw question chunks with their section
    raw_blocks = []
    cur_header = None
    cur_section = chapter_name
    cur_lines = []

    while i < n:
        line = lines[i]
        stripped = line.strip()
        if stripped.startswith("```"):
            in_fence = not in_fence
            if cur_header is not None:
                cur_lines.append(line)
            i += 1
            continue

        if not in_fence:
            m_sec = re.match(r"^##\s+(.+)$", line)
            if m_sec:
                if cur_header is not None:
                    raw_blocks.append((cur_section, cur_header, cur_lines))
                    cur_header = None
                    cur_lines = []
                # Clean trailing count like "（29 题）"
                sec_title = re.sub(r"[（(]\s*\d+\s*题\s*[）)]\s*$", "", m_sec.group(1)).strip()
                cur_section = sec_title
                i += 1
                continue

            m_q = re.match(r"^###\s+(.+)$", line)
            if m_q:
                if cur_header is not None:
                    raw_blocks.append((cur_section, cur_header, cur_lines))
                cur_header = m_q.group(1).strip()
                cur_lines = []
                i += 1
                continue

        if cur_header is not None:
            cur_lines.append(line)
        i += 1

    if cur_header is not None:
        raw_blocks.append((cur_section, cur_header, cur_lines))

    for q_idx, (section, header, block_lines) in enumerate(raw_blocks, start=1):
        # Trim trailing --- separators
        while block_lines and block_lines[-1].strip() in ("", "---"):
            block_lines.pop()

        # Find **正确答案：** and **题目解析：** (outside code fences)
        ans_line_idx = -1
        exp_line_idx = -1
        fence = False
        for idx, ln in enumerate(block_lines):
            if ln.strip().startswith("```"):
                fence = not fence
                continue
            if not fence:
                if ans_line_idx == -1 and re.match(r"^\*\*正确答案[：:]\*\*", ln.strip()):
                    ans_line_idx = idx
                elif exp_line_idx == -1 and re.match(r"^\*\*题目解析[：:]\*\*", ln.strip()):
                    exp_line_idx = idx

        if ans_line_idx == -1:
            raise ValueError(f"[{chapter_name}] 缺少正确答案行: {header}")

        # Extract answer
        ans_raw = re.sub(r"^\*\*正确答案[：:]\*\*\s*", "", block_lines[ans_line_idx].strip()).strip()
        ans_letters = re.findall(r"[A-H]", ans_raw.upper())

        # Extract explanation
        explanation = ""
        if exp_line_idx != -1:
            first_exp = re.sub(r"^\*\*题目解析[：:]\*\*\s*", "", block_lines[exp_line_idx].strip()).strip()
            rest_exp = block_lines[exp_line_idx + 1 :]
            exp_parts = ([first_exp] if first_exp else []) + rest_exp
            explanation = "\n".join(exp_parts).strip()

        # Extract stem and options from lines before ans_line_idx
        pre_lines = block_lines[:ans_line_idx]
        stem_lines = []
        options = []
        cur_opt_key = None
        cur_opt_lines = []
        fence = False

        for ln in pre_lines:
            if ln.strip().startswith("```"):
                fence = not fence
                if cur_opt_key is not None:
                    cur_opt_lines.append(ln)
                else:
                    stem_lines.append(ln)
                continue

            if not fence:
                m_opt = re.match(r"^-\s+\*\*([A-H])[\.．、]\*\*\s*(.*)$", ln)
                if m_opt:
                    if cur_opt_key is not None:
                        options.append({"key": cur_opt_key, "text": dedent_option_body(cur_opt_lines)})
                    cur_opt_key = m_opt.group(1).upper()
                    first_txt = m_opt.group(2)
                    cur_opt_lines = [first_txt] if first_txt != "" else []
                    continue

            if cur_opt_key is not None:
                cur_opt_lines.append(ln)
            else:
                stem_lines.append(ln)

        if cur_opt_key is not None:
            options.append({"key": cur_opt_key, "text": dedent_option_body(cur_opt_lines)})

        stem = "\n".join(stem_lines).strip()

        # Determine question type
        if len(options) >= 2:
            if len(ans_letters) > 1:
                q_type = "multiple"
                answer = sorted(set(ans_letters))
            elif len(ans_letters) == 1:
                q_type = "single"
                answer = ans_letters[0]
            else:
                raise ValueError(f"[{chapter_name}] 无法解析选项答案 {ans_raw!r}: {header}")
        else:
            # Check judge/fill/short fallback
            if re.match(r"^(对|错|正确|错误|true|false|√|×)$", ans_raw, re.I):
                q_type = "judge"
                answer = bool(re.match(r"^(对|正确|true|√)$", ans_raw, re.I))
            else:
                raise ValueError(f"[{chapter_name}] 选项数不足 ({len(options)}): {header} | ans={ans_raw!r}")

        # Extract original numbering badge if present
        m_orig = re.search(r"\[原编号\s*([^\]]+)\]", header)
        orig_no = m_orig.group(1).strip() if m_orig else f"{q_idx}"

        q_obj = {
            "id": f"cwl_c{chapter_idx:02d}_{q_idx:03d}",
            "type": q_type,
            "chapter": chapter_name,
            "section": section,
            "origNo": orig_no,
            "stem": stem,
            "options": options,
            "answer": answer,
            "explanation": explanation,
        }
        questions.append(q_obj)

    return questions


def main():
    all_questions = []
    type_stats = {}
    code_stem_count = 0
    code_opt_count = 0
    empty_opt_issues = []
    missing_exp = []

    for idx, (chap_name, fname, expected_cnt) in enumerate(CHAPTER_FILES, start=1):
        fpath = os.path.join(SRC_DIR, fname)
        if not os.path.isfile(fpath):
            raise FileNotFoundError(f"找不到章节文件: {fpath}")
        qs = parse_chapter_file(chap_name, fpath, idx)
        status = "OK" if len(qs) == expected_cnt else f"MISMATCH (expected {expected_cnt})"
        print(f"  [{idx:02d}] {chap_name}: {len(qs)} 题 -> {status}")
        if len(qs) != expected_cnt:
            raise AssertionError(f"{chap_name} 题数不匹配: got {len(qs)}, expected {expected_cnt}")

        for q in qs:
            type_stats[q["type"]] = type_stats.get(q["type"], 0) + 1
            if "```" in q["stem"]:
                code_stem_count += 1
            if any("```" in o["text"] for o in q["options"]):
                code_opt_count += 1
            if any(not o["text"].strip() for o in q["options"]):
                empty_opt_issues.append((q["id"], q["chapter"], q["origNo"]))
            if not q["explanation"]:
                missing_exp.append((q["id"], q["chapter"], q["section"], q["origNo"]))
            # Verify answer key exists in options
            opt_keys = {o["key"] for o in q["options"]}
            if q["type"] == "single" and q["answer"] not in opt_keys:
                raise AssertionError(f"{q['id']} 答案 {q['answer']} 不在选项 {opt_keys} 中")
            if q["type"] == "multiple" and not set(q["answer"]).issubset(opt_keys):
                raise AssertionError(f"{q['id']} 多选答案 {q['answer']} 不在选项 {opt_keys} 中")

        all_questions.extend(qs)

    print("-" * 56)
    print(f"总计解析成功: {len(all_questions)} / 860 题")
    print(f"题型分布: {type_stats}")
    print(f"含代码块的题干: {code_stem_count} 题 | 含代码块的选项: {code_opt_count} 题")
    print(f"空选项异常: {len(empty_opt_issues)} 题 {empty_opt_issues[:5]}")
    print(f"无解析题目: {len(missing_exp)} 题 {missing_exp}")

    assert len(all_questions) == 860, f"期望 860 题，实际 {len(all_questions)} 题"
    assert len(empty_opt_issues) == 0, f"存在空选项: {empty_opt_issues}"

    bank = {
        "id": "bank_ceweilai_c_860",
        "name": "策未来 · C语言专项训练（860题）",
        "description": "完整收录策未来 C 语言教程第 1~13 章全部 860 道真题与官方解析，支持按章/小节刷题、背题、错题自动移出与代码高亮排版。",
        "builtin": True,
        "autoActivate": True,
        "createdAt": 1735100000000,
        "questions": all_questions,
    }

    os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)
    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(bank, f, ensure_ascii=False, indent=2)

    js_payload = (
        "(function (global) {\n"
        "  'use strict';\n"
        "  global.QUIZ_IMPORTED_BANKS = global.QUIZ_IMPORTED_BANKS || [];\n"
        "  global.QUIZ_IMPORTED_BANKS.push("
        + json.dumps(bank, ensure_ascii=False, separators=(",", ":"))
        + ");\n"
        "})(window);\n"
    )
    with open(OUT_JS, "w", encoding="utf-8") as f:
        f.write(js_payload)

    print(f"已写入内置题库 JS: {OUT_JS} ({os.path.getsize(OUT_JS) / 1024:.1f} KB)")
    print(f"已导出标准 JSON: {OUT_JSON} ({os.path.getsize(OUT_JSON) / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
