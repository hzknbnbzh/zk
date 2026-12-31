#!/usr/bin/env python3
# -*- coding: utf-8 -*-
r"""
从 D:\Documents\ChatGPT\电力拖动复习计划\output\pdf\电力拖动_学习通15页课件_考点与例题.pdf
导出：
1. assets/mc15-pages/page01.jpg ~ page08.jpg（2.0x 清晰整页，供知识点集合原版浏览）
2. assets/mc15-diagrams/*.png（按精确页内坐标高清裁剪的 8 张核心电路/框图/波形图，供刷题库内嵌）
"""

import io
import os
import fitz  # PyMuPDF
from PIL import Image

APP_DIR = os.path.dirname(os.path.abspath(__file__))
SRC_PDF = r"D:\Documents\ChatGPT\电力拖动复习计划\output\pdf\电力拖动_学习通15页课件_考点与例题.pdf"
PAGES_DIR = os.path.join(APP_DIR, "assets", "mc15-pages")
DIAGS_DIR = os.path.join(APP_DIR, "assets", "mc15-diagrams")

# Normalized crop boxes (page_1idx, x0_frac, y0_frac, x1_frac, y1_frac, out_filename)
CROPS = [
    # Page 2: 3 PWM circuits stacked on left + descriptions on right -> crop whole 3-circuit visual block cleanly
    (2, 0.05, 0.175, 0.95, 0.685, "p2_pwm_three.png"),
    # Page 3: Steady-state block diagrams (分图A/B + 合并图)
    (3, 0.05, 0.175, 0.95, 0.485, "p3_steady_blocks.png"),
    # Page 3: Dynamic block diagrams (两个减号 + 合并图)
    (3, 0.05, 0.502, 0.95, 0.835, "p3_dynamic_blocks.png"),
    # Page 5: Red-numbered 1~5 single-loop schematic + reading direction
    (5, 0.05, 0.140, 0.95, 0.320, "p5_single_loop_red.png"),
    # Page 5: Single-loop steady-state block diagram
    (5, 0.05, 0.560, 0.95, 0.770, "p5_single_loop_block.png"),
    # Page 6: Dual-loop schematic (ASR + ACR + UPE + TA + TG)
    (6, 0.06, 0.140, 0.94, 0.415, "p6_dual_loop.png"),
    # Page 7: Ideal transition waveform (转速梯形 + 电流台阶)
    (7, 0.05, 0.170, 0.95, 0.372, "p7_ideal_wave.png"),
    # Page 7: Actual startup waveform (t1~t4 + I/II/III)
    (7, 0.05, 0.455, 0.95, 0.790, "p7_actual_wave.png"),
    # Page 8: PI regulator circuit diagram (图4-23)
    (8, 0.05, 0.140, 0.95, 0.320, "p8_pi_circuit.png"),
]


def main():
    os.makedirs(PAGES_DIR, exist_ok=True)
    os.makedirs(DIAGS_DIR, exist_ok=True)

    doc = fitz.open(SRC_PDF)
    assert len(doc) == 8, f"Expected 8 PDF pages, got {len(doc)}"

    # 1. Full 8 pages at 2.0x -> clean crisp JPEG (q=86)
    page_total = 0
    for idx in range(len(doc)):
        page = doc[idx]
        pix = page.get_pixmap(matrix=fitz.Matrix(2.0, 2.0), alpha=False)
        im = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
        out_p = os.path.join(PAGES_DIR, f"page{idx + 1:02d}.jpg")
        im.save(out_p, format="JPEG", quality=86, optimize=True, progressive=True)
        sz = os.path.getsize(out_p)
        page_total += sz
        print(f"Page {idx + 1:02d}: {im.size[0]}x{im.size[1]} | {sz/1024:.1f} KB")
    print(f"-> 8 full pages total: {page_total/1024/1024:.2f} MB")

    # 2. High-DPI cropped diagrams (2.2x) -> optimized PNG/JPG
    diag_total = 0
    for pno, x0, y0, x1, y1, fname in CROPS:
        page = doc[pno - 1]
        r = page.rect
        clip = fitz.Rect(r.width * x0, r.height * y0, r.width * x1, r.height * y1)
        pix = page.get_pixmap(matrix=fitz.Matrix(2.2, 2.2), clip=clip, alpha=False)
        im = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
        # Save as crisp optimized PNG (vector schematics look razor sharp in PNG and small in size)
        out_d = os.path.join(DIAGS_DIR, fname)
        im.save(out_d, format="PNG", optimize=True)
        sz = os.path.getsize(out_d)
        diag_total += sz
        print(f"Crop {fname}: {im.size[0]}x{im.size[1]} | {sz/1024:.1f} KB")
    print(f"-> {len(CROPS)} cropped diagrams total: {diag_total/1024:.1f} KB")


if __name__ == "__main__":
    main()
