#!/usr/bin/env python3
# -*- coding: utf-8 -*-
r"""
解析 D:\Documents\Codex\2026-12-25\new-chat-2\outputs\电力电子技术_计算题与作图题转录及解答.docx，
提取全部 13 张电路/波形配图到 assets/pe-diagrams/，
解析全部 5 道计算题 + 4 道作图题（共 9 道大题）并精准保留 OMML 公式与图文排布，
生成内置题库 JS（js/peCalcDrawBank.js）与标准 JSON 导出文件。
"""

import json
import os
import re
import zipfile
import xml.etree.ElementTree as ET

APP_DIR = os.path.dirname(os.path.abspath(__file__))
SRC_DOCX = r"D:\Documents\Codex\2026-12-25\new-chat-2\outputs\电力电子技术_计算题与作图题转录及解答.docx"
IMG_OUT_DIR = os.path.join(APP_DIR, "assets", "pe-diagrams")
OUT_JS = os.path.join(APP_DIR, "js", "peCalcDrawBank.js")
OUT_JSON = os.path.join(APP_DIR, "exports", "电力电子技术_计算题与作图题_9题.json")

# 为每道题核定精准采分/关键数值与要点关键词
KEYWORDS_MAP = {
    1: ["67.5 V", "12.5 A", "424.26 V", "11.26 A", "I2 = Id", "600 V"],
    2: ["67.5 V", "22.5 A", "318.20 V", "15.20 A", "15.91 A", "400 V"],
    3: ["D = 1/3", "33.33 V", "6.67 A", "100 V"],
    4: ["D = 1/3", "伏秒平衡", "300 V", "6 A"],
    5: ["U相与V相电阻并联", "W相电阻串联", "2/3", "1/3", "−2/3", "三相电压之和为 0"],
    6: ["ud = |u2|", "导通 180°", "ud 为负", "uT1 = u2/2", "30°", "60°"],
    7: ["＋Ud/2", "−Ud/2", "＋Ud", "−Ud", "D1、D4", "V1、V4"],
    8: ["N3 = N1", "iL 始终大于零", "D2 续流", "D3", "2Ui", "Uo = n·D·Ui"],
    9: ["同名端相反", "励磁电流", "S 和二极管 D 交替导通", "反偏", "Uo = nD/(1−D)·Ui"],
}

IMG_CAPTIONS = {
    "image1.png": "Buck 降压变换电路原理图",
    "image2.png": "Boost 升压变换电路原理图",
    "image3.png": "三相电压型逆变电路原理图",
    "image4.png": "V1、V3、V2 导通时的等效电路",
    "image5.png": "单相桥式全控整流电路原理图",
    "image6.png": "单相桥式整流（电阻负载 α=30°/60°）波形图",
    "image7.png": "单相桥式整流（阻感负载 α=30°/60°）波形图",
    "image8.png": "单相半桥与全桥电压型逆变电路原理图",
    "image9.png": "单相半桥/全桥输出波形与实际导通器件图",
    "image10.png": "单管正激变换电路原理图",
    "image11.png": "正激电路电流连续时主要波形图（D=0.4）",
    "image12.png": "单管反激变换电路原理图",
    "image13.png": "反激电路电流连续时主要波形图（D=0.4）",
}

# 将 12 个 OMML 公式格式化为高可读性标准数学表达式（保持与原文档完全一致）
CLEAN_FORMULAS = {
    1: "Ud = (2√2 / π)·U2·cos α ≈ 0.9 × 150 × cos 60° = 67.5 V",
    2: "Id = (Ud − E) / R = (67.5 − 30) / 3 = 12.5 A，   I2 = 12.5 A",
    3: "UN ≥ 2 × √2 × 150 ≈ 424.26 V，   IT(AV) ≥ (2 × 12.5) / (1.57 × √2) ≈ 11.26 A",
    4: "Ud ≈ 0.9 × 150 × cos 60° = 67.5 V，   Id = I2 = 67.5 / 3 = 22.5 A",
    5: "UN ≥ 1.5 × √2 × 150 ≈ 318.20 V，   IT(AV) ≥ (1.5 × 22.5) / (1.57 × √2) ≈ 15.20 A",
    6: "Uo = D·Ui = 100 / 3 V ≈ 33.33 V，   Io = (Uo − EM) / R = (100/3 − 20) / 2 ≈ 6.67 A",
    7: "D·Ui + (1 − D)(Ui − Uo) = 0",
    8: "Uo = Ui / (1 − D) = 200 / (1 − 1/3) = 300 V，   Io = Uo / R = 300 / 50 = 6 A",
    9: "φN = [R / (R + R/2)] · Ud = (2/3) Ud",
    10: "UUN = UVN = Ud − (2/3)Ud = (1/3)Ud，   UWN = 0 − (2/3)Ud = −(2/3)Ud",
    11: "(n·Ui − Uo)·D − Uo·(1 − D) = 0   ⇒   Uo = n·D·Ui",
    12: "Ui·D = (Uo / n)·(1 − D)   ⇒   Uo = [nD / (1 − D)]·Ui = nD/(1−D)·Ui",
}


def extract_images(zf):
    os.makedirs(IMG_OUT_DIR, exist_ok=True)
    img_path_map = {}
    for i in range(1, 14):
        src_name = f"word/media/image{i}.png"
        out_name = f"img{i:02d}.png"
        out_full = os.path.join(IMG_OUT_DIR, out_name)
        with open(out_full, "wb") as f:
            f.write(zf.read(src_name))
        img_path_map[f"media/image{i}.png"] = (
            f"assets/pe-diagrams/{out_name}",
            IMG_CAPTIONS.get(f"image{i}.png", f"配图 {i}"),
        )
    print(f"已提取 13 张高清电路/波形图到: {IMG_OUT_DIR}")
    return img_path_map


def clean_prose_line(txt):
    txt = txt.replace("\xa0", " ").replace("\u2009", " ")
    # Format prefix labels separated by full-width spaces: "解（1）　..." -> "**解（1）：**..."
    txt = re.sub(r"^(原题)\u3000+", "", txt)
    txt = re.sub(r"^([^\u3000]{1,12})\u3000+", r"**\1：**", txt)
    return txt.strip()


def parse_docx():
    with zipfile.ZipFile(SRC_DOCX) as z:
        img_map = extract_images(z)
        rels = ET.fromstring(z.read("word/_rels/document.xml.rels"))
        rel_map = {el.attrib["Id"]: el.attrib["Target"] for el in rels}
        root = ET.fromstring(z.read("word/document.xml"))

    ns = {
        "w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main",
        "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
        "m": "http://schemas.openxmlformats.org/officeDocument/2006/math",
    }
    body = root.find("w:body", ns)

    global_note = ""
    raw_items = []
    cur = None
    formula_idx = 0

    for child in body:
        if child.tag.split("}")[-1] != "p":
            continue
        style_el = child.find(".//w:pStyle", ns)
        style = (
            style_el.attrib.get("{http://schemas.openxmlformats.org/wordprocessingml/2006/main}val", "")
            if style_el is not None
            else ""
        )

        # Check for images in this paragraph
        imgs = []
        for blip in child.iter():
            if blip.tag.split("}")[-1] == "blip":
                rid = blip.attrib.get("{http://schemas.openxmlformats.org/officeDocument/2006/relationships}embed")
                if rid and rel_map.get(rid) in img_map:
                    imgs.append(img_map[rel_map[rid]])

        txt = "".join(t.text or "" for t in child.findall(".//w:t", ns)).strip()

        if style == "Title":
            continue
        if style == "小注" and cur is None:
            global_note = txt
            continue

        if style == "Heading1":
            if cur is not None:
                raw_items.append(cur)
            title_clean = re.sub(r"\u3000+", " · ", txt).strip()
            chapter = "计算题" if title_clean.startswith("计算题") else "作图题"
            cur = {
                "chapter": chapter,
                "section": title_clean,
                "stem_parts": [],
                "answer_parts": [],
                "notes": [],
                "in_answer": False,
            }
            continue

        if cur is None:
            continue

        if style == "公式":
            formula_idx += 1
            cur["in_answer"] = True
            formula_str = CLEAN_FORMULAS.get(formula_idx, txt)
            cur["answer_parts"].append(f"$${formula_str}$$")
            continue

        if style == "题干":
            cur["stem_parts"].append(clean_prose_line(txt))
            continue

        if style == "插图" and imgs:
            for rel_path, cap in imgs:
                md_img = f"![{cap}]({rel_path})"
                # Images appearing before solution starts on 计算题 3/4/5 belong to the question stem
                if not cur["in_answer"] and cur["chapter"] == "计算题":
                    cur["stem_parts"].append(md_img)
                else:
                    cur["in_answer"] = True
                    cur["answer_parts"].append(md_img)
            continue

        if style == "小注":
            if not cur["in_answer"] and cur["chapter"] == "计算题":
                cur["stem_parts"].append(f"注：{txt}")
            else:
                cur["notes"].append(txt)
            continue

        if style == "Heading2":
            cur["in_answer"] = True
            cur["answer_parts"].append(f"**{txt}**")
            continue

        if style in ("解题", "图解") and txt:
            cur["in_answer"] = True
            cur["answer_parts"].append(clean_prose_line(txt))

    if cur is not None:
        raw_items.append(cur)

    assert len(raw_items) == 9, f"期望 9 道题，实际解析 {len(raw_items)} 道"
    assert formula_idx == 12, f"期望 12 个公式，实际解析 {formula_idx} 个"

    # Special polish: 作图题 3（续）反激电路没有单独的「题干」行，给它补上清晰题干
    for item in raw_items:
        if "反激电路" in item["section"] and not item["stem_parts"]:
            item["stem_parts"].append("直流-直流变流电路：画出反激电路电流连续时的原理图与主要波形，并推导输出电压公式。（课本 141 页）")
        if item["section"].startswith("作图题 3 ·"):
            item["section"] = "作图题 3A · 正激电路连续电流波形"
            item["stem_parts"] = ["直流-直流变流电路：画出正激电路电流连续时的原理图与主要波形，并推导输出电压公式。（课本 137 页）"]
        if item["section"].startswith("作图题 3（续）"):
            item["section"] = "作图题 3B · 反激电路连续电流波形"

    questions = []
    for idx, item in enumerate(raw_items, start=1):
        stem_text = "\n".join(item["stem_parts"]).strip()
        answer_text = "\n".join(item["answer_parts"]).strip()
        exp_lines = []
        if item["notes"]:
            exp_lines.extend(item["notes"])
        if global_note and idx <= 2:
            exp_lines.append(f"说明：{global_note}")
        exp_lines.append("提示：点击任意电路图或波形图可全屏放大查看细节。")

        questions.append(
            {
                "id": f"pe_cd_{idx:03d}",
                "type": "short",
                "chapter": item["chapter"],
                "section": item["section"],
                "origNo": f"第{idx}题",
                "stem": stem_text,
                "answer": answer_text,
                "keywords": KEYWORDS_MAP[idx],
                "explanation": "\n".join(exp_lines),
            }
        )

    return questions


def main():
    qs = parse_docx()
    print(f"成功解析《电力电子技术》计算题与作图题: {len(qs)} 题")
    for q in qs:
        img_cnt = q["stem"].count("![") + q["answer"].count("![")
        fm_cnt = q["answer"].count("$$") // 2
        print(f"  [{q['id']}] {q['chapter']} | {q['section']} | 配图={img_cnt} | 公式={fm_cnt}")

    bank = {
        "id": "bank_pe_calc_draw_9",
        "name": "电力电子计算题与作图题（9题含图解）",
        "description": "《电力电子技术》5 道核心计算题 + 4 道典型电路与波形作图题，完整收录 13 张高清电路/波形图与 12 个推导公式，支持点击全屏看大图。",
        "builtin": True,
        "autoActivate": True,
        "createdAt": 1735130000000,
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
