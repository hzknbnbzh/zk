#!/usr/bin/env python3
"""
将轻舟刷题所有静态资源（CSS、SheetJS、QRCode、业务 JS、图标）打包为单个离线 HTML 文件，
方便直接发送到手机（微信/QQ/AirDrop）或部署到任意静态空间。
"""

import base64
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
    # Prevent accidental </script> termination inside inline scripts
    return js_code.replace("</script>", "<\\/script>")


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

    # Inline scripts in exact load order
    script_files = [
        "./vendor/xlsx.full.min.js",
        "./vendor/qrcode.js",
        "./js/sampleBanks.js",
        "./js/motionControlBank.js",
        "./js/ceweilaiCBank.js",
        "./js/powerElectronicsBank.js",
        "./js/peCalcDrawBank.js",
        "./js/engineeringEthicsBank.js",
        "./js/store.js",
        "./js/io.js",
        "./js/app.js",
    ]
    for src in script_files:
        rel = src.lstrip("./")
        content = escape_script_tag(read_text(rel))
        # Embed diagram PNGs/JPGs as data URIs for the standalone single-file HTML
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
        elif rel == "js/motionControlBank.js":
            mc_dir = os.path.join(APP_DIR, "assets", "motion-diagrams")
            if os.path.isdir(mc_dir):
                for fname in sorted(os.listdir(mc_dir)):
                    if fname.endswith(".jpg"):
                        with open(os.path.join(mc_dir, fname), "rb") as imgf:
                            b64 = base64.b64encode(imgf.read()).decode("ascii")
                        content = content.replace(
                            f"assets/motion-diagrams/{fname}",
                            f"data:image/jpeg;base64,{b64}",
                        )
        tag = f'<script src="{src}"></script>'
        assert tag in html, f"Expected tag not found: {tag}"
        html = html.replace(tag, f"<script>\n{content}\n</script>", 1)

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        f.write(html)

    size_kb = os.path.getsize(OUTPUT_FILE) / 1024
    print(f"已生成单文件离线版: {OUTPUT_FILE} ({size_kb:.1f} KB)")


if __name__ == "__main__":
    build()
