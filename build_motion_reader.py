#!/usr/bin/env python3
# -*- coding: utf-8 -*-
r"""
将《电力拖动自动控制系统_三页复习单原题与教材摘录_完整版.docx》无损转换为
支持手机与平板流畅浏览的完整交互式知识点阅读器：
  assets/knowledge/motion-control-doc.html
特点：
  1. 完整保留原文全部段落、列表、小注、37 条原题、全部表格（支持横向/纵向合并单元格）
  2. 递归解析全部 411 个 OMML 数学公式（标准分式、上标、下标、同时上下标、定积分）
  3. 复用 assets/motion-diagrams/img01.jpg ~ img31.jpg（零重复体积），支持点击全屏看大图
  4. 内置抽屉/侧栏目录、实时全文搜索高亮、字号调节（A-/A/A+）、浅色/深色护眼主题、
     原题点击秒跳摘录 & 摘录一键返回对应原题页
"""

import html
import os
import re
import zipfile
import xml.etree.ElementTree as ET

APP_DIR = os.path.dirname(os.path.abspath(__file__))
SRC_DOCX = r"d:\Documents\ChatGPT\电力拖动复习计划\output\docx\电力拖动自动控制系统_三页复习单原题与教材摘录_完整版.docx"
OUT_HTML = os.path.join(APP_DIR, "assets", "knowledge", "motion-control-doc.html")

W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
M_NS = "http://schemas.openxmlformats.org/officeDocument/2006/math"
A_NS = "http://schemas.openxmlformats.org/drawingml/2006/main"
R_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"


def local_name(tag):
    return tag.split("}", 1)[-1] if "}" in tag else tag


def esc(s):
    return html.escape(s or "", quote=True)


def render_omml(node):
    """Recursively convert OMML XML elements into crisp inline HTML math."""
    ln = local_name(node.tag)

    if ln == "t":
        return esc(node.text or "")

    if ln == "r":
        # Check if math style is plain ('p') or bold ('b')
        sty_el = node.find(f"{{{M_NS}}}rPr/{{{M_NS}}}sty")
        sty = sty_el.attrib.get(f"{{{M_NS}}}val", "") if sty_el is not None else ""
        txt = "".join(render_omml(ch) for ch in node if local_name(ch.tag) != "rPr")
        if sty == "p":
            return f'<span class="m-plain">{txt}</span>'
        if sty == "b":
            return f"<strong>{txt}</strong>"
        return txt

    if ln == "f":
        num = node.find(f"{{{M_NS}}}num")
        den = node.find(f"{{{M_NS}}}den")
        num_html = "".join(render_omml(ch) for ch in num) if num is not None else ""
        den_html = "".join(render_omml(ch) for ch in den) if den is not None else ""
        return (
            '<span class="m-frac">'
            f'<span class="m-num">{num_html}</span>'
            f'<span class="m-den">{den_html}</span>'
            "</span>"
        )

    if ln == "sSub":
        base = node.find(f"{{{M_NS}}}e")
        sub = node.find(f"{{{M_NS}}}sub")
        b_h = "".join(render_omml(ch) for ch in base) if base is not None else ""
        s_h = "".join(render_omml(ch) for ch in sub) if sub is not None else ""
        return f"{b_h}<sub>{s_h}</sub>"

    if ln == "sSup":
        base = node.find(f"{{{M_NS}}}e")
        sup = node.find(f"{{{M_NS}}}sup")
        b_h = "".join(render_omml(ch) for ch in base) if base is not None else ""
        s_h = "".join(render_omml(ch) for ch in sup) if sup is not None else ""
        return f"{b_h}<sup>{s_h}</sup>"

    if ln == "sSubSup":
        base = node.find(f"{{{M_NS}}}e")
        sub = node.find(f"{{{M_NS}}}sub")
        sup = node.find(f"{{{M_NS}}}sup")
        b_h = "".join(render_omml(ch) for ch in base) if base is not None else ""
        sub_h = "".join(render_omml(ch) for ch in sub) if sub is not None else ""
        sup_h = "".join(render_omml(ch) for ch in sup) if sup is not None else ""
        return (
            '<span class="m-subsup">'
            f'<span class="m-base">{b_h}</span>'
            f'<span class="m-scripts"><sup>{sup_h}</sup><sub>{sub_h}</sub></span>'
            "</span>"
        )

    if ln == "nary":
        chr_el = node.find(f"{{{M_NS}}}naryPr/{{{M_NS}}}chr")
        op = chr_el.attrib.get(f"{{{M_NS}}}val", "∫") if chr_el is not None else "∫"
        sub = node.find(f"{{{M_NS}}}sub")
        sup = node.find(f"{{{M_NS}}}sup")
        e_el = node.find(f"{{{M_NS}}}e")
        sub_h = "".join(render_omml(ch) for ch in sub) if sub is not None else ""
        sup_h = "".join(render_omml(ch) for ch in sup) if sup is not None else ""
        e_h = "".join(render_omml(ch) for ch in e_el) if e_el is not None else ""
        return (
            '<span class="m-nary">'
            f'<span class="m-op">{esc(op)}</span>'
            f'<span class="m-scripts"><sup>{sup_h}</sup><sub>{sub_h}</sub></span>'
            f"</span>{e_h}"
        )

    if ln in ("oMath", "oMathPara"):
        inner = "".join(render_omml(ch) for ch in node)
        return f'<span class="omml">{inner}</span>'

    if ln in ("rPr", "fPr", "naryPr", "ctrlPr", "sSubPr", "sSupPr", "sSubSupPr"):
        return ""

    return "".join(render_omml(ch) for ch in node)


def img_target_to_src(target):
    """Map word/media/imageN.jpg -> ../motion-diagrams/imgNN.jpg."""
    m = re.search(r"image(\d+)\.(?:jpg|jpeg|png)$", target, re.I)
    if not m:
        return None, None
    idx = int(m.group(1))
    return f"../motion-diagrams/img{idx:02d}.jpg", idx


def render_paragraph_inner(p_elem, rels, seen_imgs):
    """Render inline content of a Word paragraph (text runs, bold, OMML math, images)."""
    parts = []
    for child in p_elem:
        ln = local_name(child.tag)
        if ln == "pPr":
            continue
        elif ln == "r":
            rPr = child.find(f"{{{W_NS}}}rPr")
            is_bold = False
            if rPr is not None:
                b_el = rPr.find(f"{{{W_NS}}}b")
                if b_el is not None and b_el.attrib.get(f"{{{W_NS}}}val", "true") not in ("0", "false"):
                    is_bold = True
            run_chunks = []
            for rch in child:
                rln = local_name(rch.tag)
                if rln == "t" and rch.text:
                    run_chunks.append(esc(rch.text))
                elif rln == "br":
                    run_chunks.append("<br>")
                elif rln == "tab":
                    run_chunks.append("&emsp;")
                elif rln == "drawing":
                    for blip in rch.iter(f"{{{A_NS}}}blip"):
                        rid = blip.attrib.get(f"{{{R_NS}}}embed")
                        if rid and rid in rels:
                            src, idx = img_target_to_src(rels[rid])
                            if src:
                                seen_imgs.add(idx)
                                run_chunks.append(
                                    f'<figure class="doc-fig" data-zoom-src="{src}" data-zoom-cap="教材原图 {idx:02d}">'
                                    f'<img src="{src}" data-img-key="img{idx:02d}.jpg" alt="教材原图 {idx:02d}" loading="lazy">'
                                    f'<figcaption>点击放大查看原图（图 {idx:02d}）</figcaption>'
                                    "</figure>"
                                )
            joined = "".join(run_chunks)
            if joined:
                if is_bold and "<figure" not in joined:
                    parts.append(f"<strong>{joined}</strong>")
                else:
                    parts.append(joined)
        elif ln in ("oMath", "oMathPara"):
            parts.append(render_omml(child))
        elif ln == "hyperlink":
            parts.append(render_paragraph_inner(child, rels, seen_imgs))
    return "".join(parts).strip()


def render_table(tbl_elem, rels, seen_imgs):
    """Render a Word table cleanly with accurate colspan (gridSpan) and rowspan (vMerge)."""
    raw_rows = tbl_elem.findall(f"{{{W_NS}}}tr")
    grid = []
    for tr in raw_rows:
        row_cells = []
        for tc in tr.findall(f"{{{W_NS}}}tc"):
            tcPr = tc.find(f"{{{W_NS}}}tcPr")
            colspan = 1
            vmerge = None  # None | 'restart' | 'continue'
            if tcPr is not None:
                gs = tcPr.find(f"{{{W_NS}}}gridSpan")
                if gs is not None:
                    colspan = int(gs.attrib.get(f"{{{W_NS}}}val", "1"))
                vm = tcPr.find(f"{{{W_NS}}}vMerge")
                if vm is not None:
                    vmerge = vm.attrib.get(f"{{{W_NS}}}val", "continue")
                    if vmerge != "restart":
                        vmerge = "continue"

            ps = tc.findall(f"{{{W_NS}}}p")
            cell_parts = []
            is_header = False
            for p in ps:
                pStyle = p.find(f".//{{{W_NS}}}pStyle")
                st = pStyle.attrib.get(f"{{{W_NS}}}val", "") if pStyle is not None else ""
                if st == "THeader":
                    is_header = True
                inner = render_paragraph_inner(p, rels, seen_imgs)
                if inner:
                    if st == "EquationLine":
                        cell_parts.append(f'<div class="cell-eq">{inner}</div>')
                    elif st == "SmallNote":
                        cell_parts.append(f'<div class="cell-note">{inner}</div>')
                    else:
                        cell_parts.append(f'<div class="cell-p">{inner}</div>')
            row_cells.append({
                "html": "".join(cell_parts),
                "colspan": colspan,
                "rowspan": 1,
                "vmerge": vmerge,
                "is_header": is_header,
                "skip": False,
            })
        grid.append(row_cells)

    # Resolve vertical merges by column position
    col_owners = {}
    for r_idx, row in enumerate(grid):
        col_cursor = 0
        for cell in row:
            cspan = cell["colspan"]
            if cell["vmerge"] == "continue":
                owner = col_owners.get(col_cursor)
                if owner is not None:
                    owner["rowspan"] += 1
                    cell["skip"] = True
            else:
                for c in range(col_cursor, col_cursor + cspan):
                    col_owners[c] = cell
            col_cursor += cspan

    rows_html = []
    for r_idx, row in enumerate(grid):
        tds = []
        for cell in row:
            if cell["skip"]:
                continue
            tag = "th" if (cell["is_header"] or r_idx == 0) else "td"
            attrs = []
            if cell["colspan"] > 1:
                attrs.append(f'colspan="{cell["colspan"]}"')
            if cell["rowspan"] > 1:
                attrs.append(f'rowspan="{cell["rowspan"]}"')
            attr_str = (" " + " ".join(attrs)) if attrs else ""
            tds.append(f"<{tag}{attr_str}>{cell['html']}</{tag}>")
        if tds:
            rows_html.append("<tr>" + "".join(tds) + "</tr>")

    return '<div class="tbl-wrap"><table class="doc-table">' + "".join(rows_html) + "</table></div>"


def plain_text_of(elem):
    return "".join(
        n.text or ""
        for n in elem.iter()
        if local_name(n.tag) == "t"
    ).strip()


def build_reader_html():
    with zipfile.ZipFile(SRC_DOCX) as zf:
        doc_xml = zf.read("word/document.xml")
        rels_xml = zf.read("word/_rels/document.xml.rels")

    rels = {el.attrib["Id"]: el.attrib["Target"] for el in ET.fromstring(rels_xml)}
    body = ET.fromstring(doc_xml).find(f"{{{W_NS}}}body")

    toc_items = []
    body_blocks = []
    seen_imgs = set()

    q_counter = 0
    sec_counter = 0
    item_counter = 0
    current_sheet = "sheet-p1"
    in_question_sheet = True
    question_sheet_started_p1 = False

    def sheet_for_item_num(num):
        if num <= 14:
            return "sheet-p1", "第一页原题"
        if num <= 33:
            return "sheet-p2", "第二页原题"
        return "sheet-p3", "第三页原题"

    for child in body:
        ln = local_name(child.tag)

        if ln == "tbl":
            body_blocks.append(render_table(child, rels, seen_imgs))
            continue

        if ln != "p":
            continue

        pStyle = child.find(f".//{{{W_NS}}}pStyle")
        style = pStyle.attrib.get(f"{{{W_NS}}}val", "") if pStyle is not None else ""
        inner = render_paragraph_inner(child, rels, seen_imgs)
        if not inner:
            continue
        plain = plain_text_of(child)

        if style == "Title":
            body_blocks.append(
                '<section class="doc-hero" id="sheet-p1">'
                f"<h1>{inner}</h1>"
                '<p class="hero-sub">三页复习单原题与教材完整摘录（含全部 37 条原题、411 处数学公式与 31 张教材原图）</p>'
                '<div class="sheet-pills">'
                '<a href="#sheet-p1" class="s-pill">第一页原题（01–14）</a>'
                '<a href="#sheet-p2" class="s-pill">第二页原题（15–33）</a>'
                '<a href="#sheet-p3" class="s-pill">第三页原题（34–37）</a>'
                "</div>"
                "</section>"
            )
            toc_items.append({"id": "sheet-p1", "level": 1, "label": "复习单第一页原题（01–14）"})
            question_sheet_started_p1 = True
            continue

        if style == "Source":
            body_blocks.append(f'<div class="doc-source">{inner}</div>')
            continue

        if style == "Question":
            q_counter += 1
            target_id = f"item-{q_counter:02d}"
            body_blocks.append(
                f'<a class="q-index-row" href="#{target_id}" id="orig-q-{q_counter:02d}">'
                f'<span class="q-idx-badge">{q_counter:02d}</span>'
                f'<span class="q-idx-text">{inner}</span>'
                '<span class="q-idx-go">看摘录 →</span>'
                "</a>"
            )
            continue

        if style == "Heading1":
            sec_counter += 1
            if "第二页原题" in plain:
                hid = "sheet-p2"
                current_sheet = "sheet-p2"
            elif "第三页原题" in plain:
                hid = "sheet-p3"
                current_sheet = "sheet-p3"
            else:
                hid = f"sec-{sec_counter:02d}"
            toc_items.append({"id": hid, "level": 1, "label": plain})
            body_blocks.append(f'<h2 class="doc-h1" id="{hid}">{inner}</h2>')
            continue

        if style == "Heading2":
            item_counter += 1
            m_num = re.match(r"^(?:第\s*)?(\d{1,2})\s*(?:条)?", plain)
            back_href = f"#{current_sheet}"
            back_label = "返回原题"
            if m_num:
                n_val = int(m_num.group(1))
                # Primary item anchor id="item-NN" only on first occurrence (not （续）)
                if "（续）" not in plain and "(续)" not in plain:
                    hid = f"item-{n_val:02d}"
                else:
                    hid = f"item-{n_val:02d}-cont-{item_counter}"
                sh_id, sh_lbl = sheet_for_item_num(n_val)
                back_href = f"#orig-q-{n_val:02d}"
                back_label = f"↑ {sh_lbl} #{n_val:02d}"
            else:
                hid = f"sub-{item_counter:02d}"
                if "例题 2-2" in plain:
                    back_href = "#orig-q-18"
                    back_label = "↑ 第二页原题 #18"

            toc_items.append({"id": hid, "level": 2, "label": plain})
            body_blocks.append(
                f'<div class="doc-h2-wrap" id="{hid}">'
                f'<h3 class="doc-h2">{inner}</h3>'
                f'<a class="back-orig-link" href="{back_href}">{back_label}</a>'
                "</div>"
            )
            continue

        if style == "Heading3":
            body_blocks.append(f'<h4 class="doc-h3">{inner}</h4>')
            continue

        if style == "EquationLine":
            body_blocks.append(f'<div class="doc-eq">{inner}</div>')
            continue

        if style == "Method":
            body_blocks.append(f'<div class="doc-method">• {inner}</div>')
            continue

        if style == "SmallNote":
            body_blocks.append(f'<div class="doc-note">{inner}</div>')
            continue

        if style == "Fig":
            body_blocks.append(f'<div class="doc-fig-row">{inner}</div>')
            continue

        body_blocks.append(f'<p class="doc-p">{inner}</p>')

    assert len(seen_imgs) == 31, f"Expected 31 images in reader HTML, got {len(seen_imgs)}"
    assert q_counter == 37, f"Expected 37 original review questions, got {q_counter}"

    toc_html = "\n".join(
        f'<a class="toc-link toc-l{t["level"]}" href="#{t["id"]}">{esc(t["label"])}</a>'
        for t in toc_items
    )
    doc_body_html = "\n".join(body_blocks)

    full_html = f"""<!DOCTYPE html>
<html lang="zh-CN" data-theme="light" data-font="md">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>电力拖动自动控制系统 · 完整知识点阅读</title>
  <style>
    :root {{
      --bg: #f4f6fa;
      --surface: #ffffff;
      --surface-alt: #f8fafc;
      --border: #e2e8f0;
      --border-strong: #cbd5e1;
      --text: #1e293b;
      --text-sec: #475569;
      --text-muted: #64748b;
      --primary: #2563eb;
      --primary-soft: #eff6ff;
      --navy: #1e3a5f;
      --amber: #b45309;
      --amber-soft: #fffbeb;
      --green: #047857;
      --green-soft: #ecfdf5;
      --fs: 15px;
      --sidebar-w: 276px;
    }}
    [data-theme="dark"] {{
      --bg: #0f172a;
      --surface: #1e293b;
      --surface-alt: #263348;
      --border: #334155;
      --border-strong: #475569;
      --text: #f1f5f9;
      --text-sec: #cbd5e1;
      --text-muted: #94a3b8;
      --primary: #60a5fa;
      --primary-soft: rgba(96, 165, 250, 0.16);
      --navy: #93c5fd;
      --amber: #fbbf24;
      --amber-soft: rgba(251, 191, 36, 0.13);
      --green: #34d399;
      --green-soft: rgba(52, 211, 153, 0.14);
    }}
    [data-font="sm"] {{ --fs: 13.5px; }}
    [data-font="md"] {{ --fs: 15px; }}
    [data-font="lg"] {{ --fs: 17.5px; }}
    [data-font="xl"] {{ --fs: 19.5px; }}

    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    html {{ scroll-behavior: smooth; }}
    body {{
      font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif;
      background: var(--bg);
      color: var(--text);
      font-size: var(--fs);
      line-height: 1.72;
    }}

    /* Top sticky reading bar */
    .reader-bar {{
      position: sticky;
      top: 0;
      z-index: 50;
      background: rgba(255, 255, 255, 0.94);
      backdrop-filter: blur(10px);
      border-bottom: 1px solid var(--border);
      padding: 8px 12px;
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: nowrap;
    }}
    [data-theme="dark"] .reader-bar {{ background: rgba(30, 41, 59, 0.94); }}

    .read-progress {{
      position: fixed;
      top: 0;
      left: 0;
      height: 3px;
      width: 0;
      background: linear-gradient(90deg, #2563eb, #10b981);
      z-index: 60;
      transition: width 0.08s linear;
    }}

    .r-btn {{
      flex-shrink: 0;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--text);
      border-radius: 9px;
      padding: 6px 10px;
      font-size: 12.5px;
      font-weight: 700;
      cursor: pointer;
      white-space: nowrap;
    }}
    .r-btn:hover {{ border-color: var(--primary); color: var(--primary); }}

    .search-box {{
      position: relative;
      flex: 1 1 140px;
      min-width: 110px;
      display: flex;
      align-items: center;
      gap: 4px;
    }}
    .search-box input {{
      width: 100%;
      padding: 6px 26px 6px 10px;
      border-radius: 9px;
      border: 1px solid var(--border);
      background: var(--surface-alt);
      color: var(--text);
      font-size: 13px;
      outline: none;
    }}
    .search-box input:focus {{ border-color: var(--primary); }}
    .search-clear {{
      position: absolute;
      right: 6px;
      border: none;
      background: transparent;
      color: var(--text-muted);
      font-size: 16px;
      cursor: pointer;
      display: none;
    }}
    .search-clear.show {{ display: inline; }}
    .search-nav {{
      display: none;
      align-items: center;
      gap: 4px;
      flex-shrink: 0;
      font-size: 12px;
      color: var(--text-muted);
    }}
    .search-nav.show {{ display: inline-flex; }}

    /* Layout: desktop side TOC + content, mobile drawer TOC */
    .reader-layout {{
      display: flex;
      max-width: 1320px;
      margin: 0 auto;
      align-items: flex-start;
    }}

    .toc-drawer {{
      position: fixed;
      top: 0;
      left: 0;
      bottom: 0;
      width: min(84vw, 310px);
      background: var(--surface);
      border-right: 1px solid var(--border);
      z-index: 80;
      transform: translateX(-105%);
      transition: transform 0.22s ease;
      display: flex;
      flex-direction: column;
    }}
    .toc-drawer.open {{ transform: translateX(0); }}
    .toc-backdrop {{
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.45);
      z-index: 75;
      display: none;
    }}
    .toc-backdrop.open {{ display: block; }}
    .toc-header {{
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 14px;
      border-bottom: 1px solid var(--border);
      font-weight: 800;
      font-size: 14px;
      color: var(--navy);
    }}
    .toc-list {{
      flex: 1;
      overflow-y: auto;
      padding: 8px 10px 24px;
    }}
    .toc-link {{
      display: block;
      text-decoration: none;
      color: var(--text-sec);
      padding: 5px 8px;
      border-radius: 7px;
      font-size: 12.5px;
      line-height: 1.4;
      margin-bottom: 2px;
    }}
    .toc-link:hover {{ background: var(--primary-soft); color: var(--primary); }}
    .toc-l1 {{
      font-weight: 800;
      color: var(--navy);
      margin-top: 8px;
      background: var(--surface-alt);
    }}
    .toc-l2 {{ padding-left: 16px; font-size: 12px; }}

    @media (min-width: 980px) {{
      .toc-drawer {{
        position: sticky;
        top: 49px;
        height: calc(100vh - 49px);
        width: var(--sidebar-w);
        flex-shrink: 0;
        transform: none;
        z-index: 20;
      }}
      .toc-backdrop, #btn-toc-close, #btn-toc-open {{ display: none !important; }}
    }}

    /* Document Article */
    .doc-article {{
      flex: 1;
      min-width: 0;
      padding: 14px 14px 64px;
      max-width: 940px;
      margin: 0 auto;
    }}
    @media (min-width: 768px) {{
      .doc-article {{ padding: 20px 28px 72px; }}
    }}

    .doc-hero {{
      background: linear-gradient(135deg, #162d4d 0%, #244b7a 100%);
      color: #fff;
      border-radius: 16px;
      padding: 18px 20px;
      margin-bottom: 14px;
      box-shadow: 0 8px 24px rgba(22, 45, 77, 0.2);
    }}
    .doc-hero h1 {{ font-size: 1.35em; font-weight: 850; margin-bottom: 6px; }}
    .hero-sub {{ font-size: 0.88em; color: rgba(255,255,255,0.88); }}
    .sheet-pills {{ display: flex; flex-wrap: wrap; gap: 7px; margin-top: 12px; }}
    .s-pill {{
      text-decoration: none;
      background: rgba(255,255,255,0.16);
      color: #fff;
      padding: 5px 11px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 700;
    }}
    .s-pill:hover {{ background: rgba(255,255,255,0.28); }}

    .doc-source {{
      background: var(--primary-soft);
      border-left: 3px solid var(--primary);
      padding: 8px 12px;
      border-radius: 8px;
      font-size: 0.88em;
      color: var(--text-sec);
      margin-bottom: 10px;
    }}

    /* Original review sheet clickable question list */
    .q-index-row {{
      display: flex;
      align-items: flex-start;
      gap: 9px;
      text-decoration: none;
      color: var(--text);
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 11px;
      padding: 9px 12px;
      margin-bottom: 7px;
      transition: border-color 0.15s, background 0.15s;
    }}
    .q-index-row:hover {{ border-color: var(--primary); background: var(--primary-soft); }}
    .q-idx-badge {{
      flex-shrink: 0;
      min-width: 26px;
      height: 24px;
      border-radius: 7px;
      background: var(--navy);
      color: #fff;
      font-size: 11.5px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-top: 1px;
    }}
    .q-idx-text {{ flex: 1; min-width: 0; font-size: 0.94em; }}
    .q-idx-go {{
      flex-shrink: 0;
      font-size: 11.5px;
      font-weight: 700;
      color: var(--primary);
      white-space: nowrap;
      margin-top: 2px;
    }}

    /* Headings & Text */
    .doc-h1 {{
      font-size: 1.22em;
      font-weight: 850;
      color: var(--navy);
      margin: 26px 0 10px;
      padding: 8px 12px;
      background: var(--surface);
      border-left: 4px solid var(--primary);
      border-radius: 0 10px 10px 0;
      box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
      scroll-margin-top: 62px;
    }}
    .doc-h2-wrap {{
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
      margin: 18px 0 8px;
      padding-bottom: 5px;
      border-bottom: 1.5px solid var(--border);
      scroll-margin-top: 62px;
    }}
    .doc-h2 {{
      font-size: 1.08em;
      font-weight: 800;
      color: var(--text);
    }}
    .back-orig-link {{
      text-decoration: none;
      font-size: 11.5px;
      font-weight: 700;
      color: var(--primary);
      background: var(--primary-soft);
      padding: 3px 9px;
      border-radius: 999px;
      white-space: nowrap;
    }}
    .doc-h3 {{
      font-size: 0.98em;
      font-weight: 750;
      color: var(--navy);
      margin: 12px 0 5px;
    }}
    .doc-p {{
      margin: 7px 0;
      text-align: justify;
    }}
    .doc-method {{
      background: var(--green-soft);
      border-left: 3px solid var(--green);
      padding: 6px 11px;
      border-radius: 7px;
      margin: 5px 0;
      font-weight: 600;
    }}
    .doc-note {{
      background: var(--amber-soft);
      border-left: 3px solid var(--amber);
      padding: 7px 11px;
      border-radius: 8px;
      margin: 7px 0;
      font-size: 0.9em;
      color: var(--text-sec);
    }}

    /* Equation Display & Inline OMML Math */
    .doc-eq {{
      background: var(--surface);
      border: 1px solid var(--border-strong);
      border-left: 4px solid var(--primary);
      border-radius: 10px;
      padding: 10px 14px;
      margin: 9px 0;
      text-align: center;
      overflow-x: auto;
      font-size: 1.06em;
    }}
    .omml {{
      font-family: "Cambria Math", "STIX Two Math", "Times New Roman", Georgia, serif;
      font-style: italic;
      display: inline-flex;
      align-items: center;
      flex-wrap: wrap;
      vertical-align: middle;
      line-height: 1.25;
    }}
    .omml .m-plain {{ font-style: normal; }}
    .omml sub, .omml sup {{
      font-size: 0.72em;
      line-height: 0;
      position: relative;
      vertical-align: baseline;
    }}
    .omml sup {{ top: -0.45em; }}
    .omml sub {{ bottom: -0.22em; }}
    .m-frac {{
      display: inline-flex;
      flex-direction: column;
      align-items: center;
      vertical-align: middle;
      margin: 0 3px;
      font-size: 0.92em;
      line-height: 1.15;
    }}
    .m-num {{
      border-bottom: 1.2px solid currentColor;
      padding: 0 4px 1px;
      text-align: center;
    }}
    .m-den {{
      padding: 1px 4px 0;
      text-align: center;
    }}
    .m-subsup, .m-nary {{
      display: inline-flex;
      align-items: center;
      vertical-align: middle;
    }}
    .m-op {{
      font-style: normal;
      font-size: 1.55em;
      line-height: 1;
      margin-right: 1px;
    }}
    .m-scripts {{
      display: inline-flex;
      flex-direction: column;
      font-size: 0.7em;
      line-height: 1.05;
      margin-left: 1px;
    }}
    .m-scripts sup, .m-scripts sub {{
      position: static;
      font-size: 1em;
      line-height: 1.05;
    }}

    /* Tables */
    .tbl-wrap {{
      overflow-x: auto;
      margin: 10px 0;
      border-radius: 11px;
      border: 1px solid var(--border);
      background: var(--surface);
    }}
    .doc-table {{
      width: 100%;
      border-collapse: collapse;
      font-size: 0.92em;
    }}
    .doc-table th, .doc-table td {{
      border: 1px solid var(--border);
      padding: 8px 10px;
      vertical-align: middle;
      text-align: left;
    }}
    .doc-table th {{
      background: var(--surface-alt);
      font-weight: 750;
      color: var(--navy);
    }}
    .cell-p {{ margin: 3px 0; }}
    .cell-eq {{ margin: 5px 0; text-align: center; }}
    .cell-note {{ font-size: 0.88em; color: var(--text-muted); }}

    /* Figures & Zoom Lightbox */
    .doc-fig-row {{
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      justify-content: center;
      margin: 10px 0;
    }}
    .doc-fig {{
      background: #ffffff;
      border: 1px solid var(--border);
      border-radius: 11px;
      padding: 8px;
      text-align: center;
      cursor: zoom-in;
      max-width: 100%;
      margin: 4px auto;
    }}
    .doc-fig img {{
      display: block;
      max-width: 100%;
      max-height: 440px;
      width: auto;
      height: auto;
      margin: 0 auto;
      border-radius: 6px;
    }}
    .doc-table .doc-fig {{
      margin: 2px auto;
      padding: 4px;
      max-width: 300px;
    }}
    .doc-table .doc-fig img {{ max-height: 240px; }}
    .doc-fig figcaption {{
      margin-top: 5px;
      font-size: 11.5px;
      color: #64748b;
    }}

    mark.hl-match {{
      background: #fde047;
      color: #0f172a;
      padding: 0 2px;
      border-radius: 3px;
    }}
    mark.hl-match.active-hit {{
      background: #f97316;
      color: #fff;
    }}

    .lightbox {{
      position: fixed;
      inset: 0;
      z-index: 120;
      background: rgba(10, 15, 28, 0.94);
      display: none;
      flex-direction: column;
    }}
    .lightbox.open {{ display: flex; }}
    .lb-bar {{
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 14px;
      color: #fff;
      font-size: 13px;
      font-weight: 700;
      border-bottom: 1px solid rgba(255,255,255,0.12);
    }}
    .lb-close {{
      border: none;
      background: rgba(255,255,255,0.18);
      color: #fff;
      width: 34px;
      height: 34px;
      border-radius: 999px;
      font-size: 18px;
      cursor: pointer;
    }}
    .lb-stage {{
      flex: 1;
      overflow: auto;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 14px;
    }}
    .lb-stage img {{
      max-width: 96vw;
      max-height: 86vh;
      background: #fff;
      border-radius: 8px;
      padding: 6px;
    }}

    .fab-top {{
      position: fixed;
      right: 16px;
      bottom: 20px;
      z-index: 45;
      width: 42px;
      height: 42px;
      border-radius: 999px;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--navy);
      font-weight: 900;
      font-size: 16px;
      box-shadow: 0 4px 16px rgba(15, 23, 42, 0.16);
      cursor: pointer;
      display: none;
    }}
    .fab-top.show {{ display: inline-flex; align-items: center; justify-content: center; }}
  </style>
</head>
<body>
  <div class="read-progress" id="readProgress"></div>

  <header class="reader-bar">
    <button class="r-btn" id="btn-toc-open" type="button" aria-label="打开目录">☰ 目录</button>
    <div class="search-box">
      <input id="searchInput" type="search" placeholder="搜知识点/公式/图号（如：失控时间、图2-12、模最佳、4-84）" />
      <button class="search-clear" id="searchClear" type="button">×</button>
    </div>
    <div class="search-nav" id="searchNav">
      <span id="searchCount">0/0</span>
      <button class="r-btn" id="btn-hit-prev" type="button" style="padding:4px 7px;">↑</button>
      <button class="r-btn" id="btn-hit-next" type="button" style="padding:4px 7px;">↓</button>
    </div>
    <button class="r-btn" id="btn-font" type="button" title="切换阅读字号">A+</button>
    <button class="r-btn" id="btn-theme" type="button" title="切换夜间模式">🌙</button>
  </header>

  <div class="toc-backdrop" id="tocBackdrop"></div>

  <div class="reader-layout">
    <aside class="toc-drawer" id="tocDrawer" aria-label="文档目录">
      <div class="toc-header">
        <span>📑 完整文档目录（37 条）</span>
        <button class="r-btn" id="btn-toc-close" type="button" style="padding:3px 8px;">✕</button>
      </div>
      <nav class="toc-list" id="tocList">
        {toc_html}
      </nav>
    </aside>

    <article class="doc-article" id="docArticle">
      {doc_body_html}
    </article>
  </div>

  <button class="fab-top" id="fabTop" type="button" title="返回顶部">↑</button>

  <div class="lightbox" id="lightbox" role="dialog" aria-modal="true">
    <div class="lb-bar">
      <span id="lbCap">教材原图</span>
      <button class="lb-close" id="lbClose" type="button" aria-label="关闭大图">✕</button>
    </div>
    <div class="lb-stage" id="lbStage">
      <img id="lbImg" src="" alt="" />
    </div>
  </div>

  <script>
    (function () {{
      // Support standalone single-file offline HTML by reusing parent's embedded base64 diagram map
      try {{
        if (window.parent && window.parent.__MOTION_IMG_MAP__) {{
          const map = window.parent.__MOTION_IMG_MAP__;
          document.querySelectorAll('img[data-img-key]').forEach((img) => {{
            const uri = map[img.dataset.imgKey];
            if (uri) {{
              img.src = uri;
              const fig = img.closest('.doc-fig');
              if (fig) fig.dataset.zoomSrc = uri;
            }}
          }});
        }}
      }} catch (_) {{}}

      const tocDrawer = document.getElementById('tocDrawer');
      const tocBackdrop = document.getElementById('tocBackdrop');
      function setToc(open) {{
        tocDrawer.classList.toggle('open', open);
        tocBackdrop.classList.toggle('open', open);
      }}
      document.getElementById('btn-toc-open').addEventListener('click', () => setToc(true));
      document.getElementById('btn-toc-close').addEventListener('click', () => setToc(false));
      tocBackdrop.addEventListener('click', () => setToc(false));
      document.getElementById('tocList').addEventListener('click', (e) => {{
        if (e.target.closest('a')) setToc(false);
      }});

      // Font size cycle
      const fonts = ['sm', 'md', 'lg', 'xl'];
      const fontLabels = {{ sm: 'A-', md: 'A', lg: 'A+', xl: 'A++' }};
      let fIdx = 1;
      const fontBtn = document.getElementById('btn-font');
      fontBtn.addEventListener('click', () => {{
        fIdx = (fIdx + 1) % fonts.length;
        const f = fonts[fIdx];
        document.documentElement.setAttribute('data-font', f);
        fontBtn.textContent = fontLabels[f];
      }});

      // Theme toggle (inherit parent theme initially if accessible)
      const themeBtn = document.getElementById('btn-theme');
      try {{
        const pt = window.parent && window.parent.document.documentElement.getAttribute('data-theme');
        if (pt === 'dark') {{
          document.documentElement.setAttribute('data-theme', 'dark');
          themeBtn.textContent = '☀️';
        }}
      }} catch (_) {{}}
      themeBtn.addEventListener('click', () => {{
        const dark = document.documentElement.getAttribute('data-theme') === 'dark';
        document.documentElement.setAttribute('data-theme', dark ? 'light' : 'dark');
        themeBtn.textContent = dark ? '🌙' : '☀️';
      }});

      // Lightbox zoom
      const lb = document.getElementById('lightbox');
      const lbImg = document.getElementById('lbImg');
      const lbCap = document.getElementById('lbCap');
      document.getElementById('docArticle').addEventListener('click', (e) => {{
        const fig = e.target.closest('.doc-fig');
        if (!fig) return;
        lbImg.src = fig.dataset.zoomSrc || fig.querySelector('img').src;
        lbCap.textContent = fig.dataset.zoomCap || '教材原图';
        lb.classList.add('open');
      }});
      function closeLb() {{ lb.classList.remove('open'); lbImg.src = ''; }}
      document.getElementById('lbClose').addEventListener('click', closeLb);
      document.getElementById('lbStage').addEventListener('click', (e) => {{
        if (e.target === e.currentTarget) closeLb();
      }});
      document.addEventListener('keydown', (e) => {{
        if (e.key === 'Escape' && lb.classList.contains('open')) closeLb();
      }});

      // Full-text search highlight & hit cycling
      const searchInput = document.getElementById('searchInput');
      const searchClear = document.getElementById('searchClear');
      const searchNav = document.getElementById('searchNav');
      const searchCount = document.getElementById('searchCount');
      const article = document.getElementById('docArticle');
      let hits = [];
      let hitIdx = -1;

      function clearHighlights() {{
        article.querySelectorAll('mark.hl-match').forEach((m) => {{
          m.replaceWith(document.createTextNode(m.textContent));
        }});
        article.normalize();
        hits = [];
        hitIdx = -1;
      }}

      function focusHit(idx) {{
        if (!hits.length) return;
        hits.forEach((h) => h.classList.remove('active-hit'));
        hitIdx = (idx + hits.length) % hits.length;
        hits[hitIdx].classList.add('active-hit');
        hits[hitIdx].scrollIntoView({{ behavior: 'smooth', block: 'center' }});
        searchCount.textContent = `${{hitIdx + 1}}/${{hits.length}}`;
      }}

      function runSearch() {{
        clearHighlights();
        const q = (searchInput.value || '').trim();
        searchClear.classList.toggle('show', q.length > 0);
        if (!q) {{
          searchNav.classList.remove('show');
          return;
        }}
        const ql = q.toLowerCase();
        const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT, {{
          acceptNode(node) {{
            if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
            const p = node.parentElement;
            if (!p || p.closest('script, style, figcaption')) return NodeFilter.FILTER_REJECT;
            return node.nodeValue.toLowerCase().includes(ql) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
          }}
        }});
        const nodes = [];
        while (walker.nextNode()) nodes.push(walker.currentNode);
        nodes.forEach((tn) => {{
          const txt = tn.nodeValue;
          const lower = txt.toLowerCase();
          let pos = 0;
          let idx;
          const frag = document.createDocumentFragment();
          while ((idx = lower.indexOf(ql, pos)) !== -1) {{
            if (idx > pos) frag.appendChild(document.createTextNode(txt.slice(pos, idx)));
            const mark = document.createElement('mark');
            mark.className = 'hl-match';
            mark.textContent = txt.slice(idx, idx + q.length);
            frag.appendChild(mark);
            hits.push(mark);
            pos = idx + q.length;
          }}
          if (pos < txt.length) frag.appendChild(document.createTextNode(txt.slice(pos)));
          tn.parentNode.replaceChild(frag, tn);
        }});
        searchNav.classList.add('show');
        if (hits.length) {{
          focusHit(0);
        }} else {{
          searchCount.textContent = '0/0';
        }}
      }}

      let stimer = null;
      searchInput.addEventListener('input', () => {{
        clearTimeout(stimer);
        stimer = setTimeout(runSearch, 180);
      }});
      searchClear.addEventListener('click', () => {{
        searchInput.value = '';
        runSearch();
        searchInput.focus();
      }});
      document.getElementById('btn-hit-prev').addEventListener('click', () => focusHit(hitIdx - 1));
      document.getElementById('btn-hit-next').addEventListener('click', () => focusHit(hitIdx + 1));

      // Progress bar & back-to-top FAB
      const prog = document.getElementById('readProgress');
      const fab = document.getElementById('fabTop');
      window.addEventListener('scroll', () => {{
        const maxS = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        prog.style.width = Math.min(100, (window.scrollY / maxS) * 100).toFixed(1) + '%';
        fab.classList.toggle('show', window.scrollY > 420);
      }}, {{ passive: true }});
      fab.addEventListener('click', () => window.scrollTo({{ top: 0, behavior: 'smooth' }}));
    }})();
  </script>
</body>
</html>
"""

    os.makedirs(os.path.dirname(OUT_HTML), exist_ok=True)
    with open(OUT_HTML, "w", encoding="utf-8") as f:
        f.write(full_html)
    print(f"已生成完整知识点阅读器：{OUT_HTML} ({os.path.getsize(OUT_HTML)/1024:.1f} KB)")
    print(f"  统计：原题 {q_counter} 条 | 目录项 {len(toc_items)} 项 | 教材原图 {len(seen_imgs)}/31 张")


if __name__ == "__main__":
    build_reader_html()
