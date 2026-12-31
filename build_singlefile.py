#!/usr/bin/env python3
"""
将轻舟刷题所有静态资源（CSS、SheetJS、QRCode、全部工科题库、电力拖动完整知识阅读文档、图标与配图）
打包为单个离线 HTML 文件，方便直接发送到手机（微信/QQ/AirDrop）离线完整使用。
"""

import base64
import json
import os
import re

APP_DIR = os.path.dirname(os.path.abspath(__file__))
DIST_DIR = os.path.join(APP_DIR, "dist")
OUTPUT_FILE = os.path.join(DIST_DIR, "轻舟刷题-单文件离线版.html")


def read_text(rel_path):
    full = os.path.join(APP_DIR, rel_path)
    with open(full, "r", encoding="utf-8") as f:
        return f.read()


def escape_script_tag(js_code):
    return re.sub(r"</(script)", r"<\/\1", js_code, flags=re.I)


def build():
    os.makedirs(DIST_DIR, exist_ok=True)
    html = read_text("index.html")
    css = read_text("css/style.css")
    icon_svg = read_text("assets/icon.svg")
    icon_b64 = base64.b64encode(icon_svg.encode("utf-8")).decode("ascii")
    icon_data_uri = f"data:image/svg+xml;base64,{icon_b64}"

    # Inline icons & remove external manifest (unnecessary for standalone file:// html)
    html = html.replace('href="./assets/icon.svg"', f'href="{icon_data_uri}"')
    html = re.sub(r'\s*<link rel="manifest" href="\./manifest\.json">\s*', "\n", html)

    # Inline CSS
    html = html.replace(
        '<link rel="stylesheet" href="./css/style.css">',
        f"<style>\n{css}\n</style>",
    )

    # Build a single shared base64 map for Motion Control's 31 diagrams (reused by both quiz bank & full reader!)
    mc_img_map = {}
    mc_dir = os.path.join(APP_DIR, "assets", "motion-diagrams")
    if os.path.isdir(mc_dir):
        for fname in sorted(os.listdir(mc_dir)):
            if fname.endswith(".jpg"):
                with open(os.path.join(mc_dir, fname), "rb") as imgf:
                    b64 = base64.b64encode(imgf.read()).decode("ascii")
                mc_img_map[fname] = f"data:image/jpeg;base64,{b64}"

    # Build a shared base64 map for the 8 high-res PDF pages of Xuexitong 15-slide courseware
    mc15_page_map = {}
    mc15_pages_dir = os.path.join(APP_DIR, "assets", "mc15-pages")
    if os.path.isdir(mc15_pages_dir):
        for fname in sorted(os.listdir(mc15_pages_dir)):
            if fname.endswith(".jpg"):
                with open(os.path.join(mc15_pages_dir, fname), "rb") as imgf:
                    b64 = base64.b64encode(imgf.read()).decode("ascii")
                mc15_page_map[fname] = f"data:image/jpeg;base64,{b64}"

    inline_readers = {}
    mc15_doc_rel = "assets/knowledge/motion-online15-doc.html"
    if os.path.isfile(os.path.join(APP_DIR, mc15_doc_rel)):
        inline_readers["online15"] = read_text(mc15_doc_rel)
    mc_doc_rel = "assets/knowledge/motion-control-doc.html"
    if os.path.isfile(os.path.join(APP_DIR, mc_doc_rel)):
        inline_readers["motion"] = read_text(mc_doc_rel)
    plc_doc_rel = "assets/plc-atlas/index.html"
    if os.path.isfile(os.path.join(APP_DIR, plc_doc_rel)):
        inline_readers["plc"] = read_text(plc_doc_rel)

    shared_prelude = (
        "<script>\n"
        f"window.__MOTION_IMG_MAP__ = {escape_script_tag(json.dumps(mc_img_map, ensure_ascii=False))};\n"
        f"window.__MC15_PAGE_MAP__ = {escape_script_tag(json.dumps(mc15_page_map, ensure_ascii=False))};\n"
        f"window.__INLINE_READERS__ = {escape_script_tag(json.dumps(inline_readers, ensure_ascii=False))};\n"
        "</script>\n"
    )

    # Patch motionControlBank strings at runtime from __MOTION_IMG_MAP__ to avoid duplicating 3.5MB of base64!
    mc_patch_script = (
        "<script>\n"
        "(function(){\n"
        "  var map = window.__MOTION_IMG_MAP__ || {};\n"
        "  (window.QUIZ_IMPORTED_BANKS || []).forEach(function(b){\n"
        "    if (b.id !== 'bank_motion_control_41') return;\n"
        "    (b.questions || []).forEach(function(q){\n"
        "      ['stem','answer','explanation'].forEach(function(k){\n"
        "        if (typeof q[k] === 'string' && q[k].indexOf('assets/motion-diagrams/') !== -1) {\n"
        "          q[k] = q[k].replace(/assets\\/motion-diagrams\\/(img\\d+\\.jpg)/g, function(_, fn){ return map[fn] || _; });\n"
        "        }\n"
        "      });\n"
        "    });\n"
        "  });\n"
        "})();\n"
        "</script>"
    )

    # Inline scripts in exact load order
    script_files = [
        "./vendor/xlsx.full.min.js",
        "./vendor/qrcode.js",
        "./js/sampleBanks.js",
        "./js/motionOnline15Bank.js",
        "./js/motionControlBank.js",
        "./js/ceweilaiCBank.js",
        "./js/powerElectronicsBank.js",
        "./js/peCalcDrawBank.js",
        "./js/engineeringEthicsBank.js",
        "./js/store.js",
        "./js/io.js",
        "./js/app.js",
    ]
    for idx, src in enumerate(script_files):
        rel = src.lstrip("./")
        content = escape_script_tag(read_text(rel))
        if rel == "js/peCalcDrawBank.js":
            diag_dir = os.path.join(APP_DIR, "assets", "pe-diagrams")
            if os.path.isdir(diag_dir):
                for fname in sorted(os.listdir(diag_dir)):
                    if fname.endswith(".png"):
                        with open(os.path.join(diag_dir, fname), "rb") as imgf:
                            b64 = base64.b64encode(imgf.read()).decode("ascii")
                        content = content.replace(
                            f"assets/pe-diagrams/{fname}",
                            f"data:image/png;base64,{b64}",
                        )
        elif rel == "js/motionOnline15Bank.js":
            mc15_diag_dir = os.path.join(APP_DIR, "assets", "mc15-diagrams")
            if os.path.isdir(mc15_diag_dir):
                for fname in sorted(os.listdir(mc15_diag_dir)):
                    if fname.endswith(".png"):
                        with open(os.path.join(mc15_diag_dir, fname), "rb") as imgf:
                            b64 = base64.b64encode(imgf.read()).decode("ascii")
                        content = content.replace(
                            f"assets/mc15-diagrams/{fname}",
                            f"data:image/png;base64,{b64}",
                        )
        tag = f'<script src="{src}"></script>'
        assert tag in html, f"Expected tag not found: {tag}"
        prefix = shared_prelude if idx == 0 else ""
        suffix = ("\n" + mc_patch_script) if rel == "js/motionControlBank.js" else ""
        html = html.replace(tag, f"{prefix}<script>\n{content}\n</script>{suffix}", 1)

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        f.write(html)

    size_kb = os.path.getsize(OUTPUT_FILE) / 1024
    print(f"已生成单文件离线版: {OUTPUT_FILE} ({size_kb:.1f} KB)")


if __name__ == "__main__":
    build()
