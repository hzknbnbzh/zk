#!/usr/bin/env python3
# -*- coding: utf-8 -*-
r"""
解析 C:\Users\黄赞坤\Downloads\电力电子技术期末简答题精简答案.docx，
提取全部 5 章 18 道期末简答题，补充核心得分点关键词，生成内置题库 JS 与标准 JSON。
"""

import json
import os
import re
import zipfile
import xml.etree.ElementTree as ET

APP_DIR = os.path.dirname(os.path.abspath(__file__))
SRC_DOCX = r"C:\Users\黄赞坤\Downloads\电力电子技术期末简答题精简答案.docx"
OUT_JS = os.path.join(APP_DIR, "js", "powerElectronicsBank.js")
OUT_JSON = os.path.join(APP_DIR, "exports", "电力电子技术期末简答题_18题.json")

# 为每道题手工核定精准的考试采分关键词（与原文精简答案严格对应）
KEYWORDS_BY_INDEX = [
    ["正向电压", "正向触发电流", "擎住电流"],
    ["维持电流", "维持电流以下", "关断时间", "撤去门极信号"],
    ["六脉波", "120°", "串联", "平衡电抗器并联", "1/2", "2 倍", "低压大电流"],
    ["晶闸管导通方向", "电动势绝对值大于", "α > 90°", "平均电压为负", "换相裕量"],
    ["换相失败", "短路", "顺向串联", "触发电路", "电网电压稳定", "换相裕量"],
    ["独立负载", "交流侧接电网", "送回电网"],
    ["器件换流", "全控器件", "电网换流", "负载换流", "容性", "强迫换流"],
    ["电压源", "并联大电容", "不能短路", "电流源", "串联大电感", "不能开路"],
    ["续流", "无功能量", "直流侧电容", "直流电压可反向", "直流电流方向不变"],
    ["呈容性", "电流超前电压", "过零前触发", "反压的时间大于其关断时间"],
    ["充电通路", "施加反压", "恒流放电", "反向充电", "同时导通", "旧二极管截止"],
    ["逐半周", "导通角", "电压有效值", "整周通断比例", "平均功率", "热惯性大"],
    ["1/3～1/2", "20 Hz", "电压段越少", "波形畸变", "转矩脉动"],
    ["一次变流", "四象限运行", "器件多", "输出频率低", "功率因数低", "大功率低速"],
    ["公共交流母线进线", "6 根线", "输出星形联结", "3 根线"],
    ["面积等效原理", "等幅", "变宽", "面积相等", "低频响应"],
    ["傅里叶系数为零", "四分之一周期对称", "5 个独立角", "1 个用于控制基波", "4 种"],
    ["异步调制", "载波比可变", "同步调制", "载波比固定", "分段同步调制", "大载波比", "小载波比"],
]


def parse_docx(path):
    with zipfile.ZipFile(path) as z:
        xml_data = z.read("word/document.xml")

    root = ET.fromstring(xml_data)
    ns = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}

    questions = []
    cur_chapter = "电力电子技术"
    cur_page = ""
    cur_q = None
    footnote = ""

    for p in root.findall(".//w:body/w:p", ns):
        txt = "".join(t.text or "" for t in p.findall(".//w:t", ns)).strip()
        if not txt:
            continue
        style_el = p.find(".//w:pStyle", ns)
        style = (
            style_el.attrib.get("{http://schemas.openxmlformats.org/wordprocessingml/2006/main}val", "")
            if style_el is not None
            else ""
        )

        if style == "Title":
            continue
        elif style == "Heading1":
            if cur_q:
                questions.append(cur_q)
                cur_q = None
            m = re.match(r"^(第[一二三四五六七八九十\d]+章)\s*(.*?)(教材第\s*\d+\s*页)?$", txt)
            if m:
                chap_num = m.group(1)
                chap_title = re.sub(r"[\u3000\s]+", " ", (m.group(2) or "")).strip()
                cur_chapter = f"{chap_num} {chap_title}".strip()
                cur_page = (m.group(3) or "").strip()
            else:
                cur_chapter = re.sub(r"[\u3000\s]+", " ", txt)
                cur_page = ""
        elif style == "题干":
            if cur_q:
                questions.append(cur_q)
            m_no = re.match(r"^(\d+)[\.．、]\s*(.*)$", txt)
            orig_no = m_no.group(1) if m_no else ""
            stem_clean = m_no.group(2).strip() if m_no else txt
            cur_q = {
                "chapter": cur_chapter,
                "section": cur_page,
                "origNo": f"第{orig_no}题" if orig_no else "",
                "stem": f"{orig_no}. {stem_clean}" if orig_no else stem_clean,
                "answer_lines": [],
            }
        elif style == "简答":
            if cur_q is not None:
                ans_line = re.sub(r"^答[\u3000\s:：]*", "", txt) if not cur_q["answer_lines"] else txt
                # Format sub-labels separated by full-width space like "相同点　..." -> "相同点：..."
                ans_line = re.sub(r"^([\u4e00-\u9fa5A-Za-z0-9\-]+)\u3000+", r"\1：", ans_line)
                cur_q["answer_lines"].append(ans_line.strip())
        elif style == "页注":
            footnote = re.sub(r"\u3000+", " · ", txt)

    if cur_q:
        questions.append(cur_q)

    assert len(questions) == len(KEYWORDS_BY_INDEX), (
        f"Expected {len(KEYWORDS_BY_INDEX)} questions, got {len(questions)}"
    )

    result = []
    for idx, q in enumerate(questions, start=1):
        answer_text = "\n".join(q["answer_lines"]).strip()
        exp_parts = []
        if q["section"]:
            exp_parts.append(f"教材出处：《电力电子技术》（第五版）{q['chapter']} · {q['section']} {q['origNo']}".strip())
        if footnote:
            exp_parts.append(f"参考来源：{footnote}")
        exp_parts.append("背诵建议：可先用手机背题模式通读标绿得分点，再切换刷题模式输入核心关键词自测掌握情况。")

        result.append(
            {
                "id": f"pe_final_{idx:03d}",
                "type": "short",
                "chapter": q["chapter"],
                "section": q["section"],
                "origNo": q["origNo"],
                "stem": q["stem"],
                "answer": answer_text,
                "keywords": KEYWORDS_BY_INDEX[idx - 1],
                "explanation": "\n".join(exp_parts),
            }
        )

    return result


def main():
    qs = parse_docx(SRC_DOCX)
    print(f"成功解析《电力电子技术》期末简答题: {len(qs)} 题")
    for q in qs:
        print(f"  [{q['id']}] {q['chapter']} ({q['section']}) | {q['stem'][:32]} | kw={len(q['keywords'])}")

    bank = {
        "id": "bank_power_electronics_18",
        "name": "电力电子技术期末简答题（18题）",
        "description": "《电力电子技术》（第五版）第2/3/4/6/7章期末必背简答题精简答案，已提取全部核心采分关键词，支持背题模式与关键词自测。",
        "builtin": True,
        "autoActivate": True,
        "createdAt": 1735120000000,
        "questions": qs,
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
