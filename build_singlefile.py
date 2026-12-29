#!/usr/bin/env python3
"""
将轻舟刷题·警务专版所有静态资源（CSS、SheetJS、QRCode、公管与警务双题库、双科原版复习手册、图标）
打包为单个离线 HTML 文件，方便直接发送到手机（微信/QQ/AirDrop）离线完整使用。
"""

import base64
import json
import os
import re

APP_DIR = os.path.dirname(os.path.abspath(__file__))
DIST_DIR = os.path.join(APP_DIR, "dist")
OUTPUT_FILE = os.path.join(DIST_DIR, "轻舟刷题-警务三科合一-单文件离线版.html")


def read_text(rel_path):
    full = os.path.join(APP_DIR, rel_path)
    with open(full, "r", encoding="utf-8") as f:
        return f.read()


def escape_script_tag(js_code):
    # Prevent accidental </script> termination inside inline scripts
    return js_code.replace("</script>", "<\\/script>").replace("</SCRIPT>", "<\\/SCRIPT>")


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

    # Embed all three standalone review handbooks for 100% offline srcdoc rendering
    inline_handbooks = {
        "order": read_text("assets/handbooks/public-order-cases.html"),
        "safety": read_text("assets/handbooks/public-safety.html"),
        "policing": read_text("assets/handbooks/emergency-policing.html"),
    }
    hb_json = escape_script_tag(json.dumps(inline_handbooks, ensure_ascii=False))
    inline_hb_script = f"<script>\nwindow.__INLINE_HANDBOOKS__ = {hb_json};\n</script>\n"

    # Inline scripts in exact load order
    script_files = [
        "./vendor/xlsx.full.min.js",
        "./vendor/qrcode.js",
        "./js/sampleBanks.js",
        "./js/publicOrderCasesBank.js",
        "./js/publicSafetyBank.js",
        "./js/emergencyPolicingBank.js",
        "./js/store.js",
        "./js/io.js",
        "./js/app.js",
    ]
    for idx, src in enumerate(script_files):
        rel = src.lstrip("./")
        content = escape_script_tag(read_text(rel))
        tag = f'<script src="{src}"></script>'
        assert tag in html, f"Expected tag not found: {tag}"
        prefix = inline_hb_script if idx == 0 else ""
        html = html.replace(tag, f"{prefix}<script>\n{content}\n</script>", 1)

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        f.write(html)

    size_kb = os.path.getsize(OUTPUT_FILE) / 1024
    print(f"已生成单文件离线版: {OUTPUT_FILE} ({size_kb:.1f} KB)")


if __name__ == "__main__":
    build()
