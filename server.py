#!/usr/bin/env python3
"""
轻舟刷题 - 本地局域网手机访问服务
使用 Python 标准库启动 HTTP 服务，支持手机与电脑同一 Wi-Fi 下扫码访问与 PWA 安装。
"""

import argparse
import functools
import http.server
import ipaddress
import json
import os
import re
import socket
import socketserver
import subprocess
import sys
import threading
import webbrowser


APP_DIR = os.path.dirname(os.path.abspath(__file__))

BENCHMARK_NET = ipaddress.ip_network("198.18.0.0/15")  # Clash/Meta TUN virtual subnet
VIRTUAL_KEYWORDS = ("meta", "clash", "mihomo", "wintun", "vethernet", "wsl", "vmware", "virtualbox", "vbox", "hyper-v", "loopback", "bluetooth", "zerotier")


def _parse_windows_ipconfig():
    """Parse real interface names & IPv4 addresses on Windows via ipconfig."""
    results = []
    if os.name != "nt":
        return results
    try:
        raw = subprocess.check_output(["ipconfig"], stderr=subprocess.DEVNULL)
        for enc in ("gbk", "utf-8", "mbcs"):
            try:
                text = raw.decode(enc)
                break
            except UnicodeDecodeError:
                text = raw.decode("utf-8", errors="ignore")
        current_adapter = ""
        for line in text.splitlines():
            if line and not line[0].isspace() and line.rstrip().endswith(":"):
                current_adapter = line.rstrip(":").strip()
                continue
            if "IPv4" in line or "IP Address" in line:
                m = re.search(r"(\d{1,3}(?:\.\d{1,3}){3})", line)
                if m:
                    results.append((current_adapter, m.group(1)))
    except Exception:
        pass
    return results


def get_lan_ips():
    candidates = []  # list of (priority, ip)
    seen = set()

    def add_ip(ip, adapter_name=""):
        if ip in seen:
            return
        try:
            addr = ipaddress.ip_address(ip)
        except ValueError:
            return
        if addr.is_loopback or addr.is_link_local or addr in BENCHMARK_NET:
            return
        seen.add(ip)

        low = adapter_name.lower()
        is_virtual = any(kw in low for kw in VIRTUAL_KEYWORDS)
        is_wifi_or_eth = any(kw in low for kw in ("wlan", "wi-fi", "wifi", "无线", "ethernet", "以太网", "本地连接"))

        if is_virtual:
            pri = 50
        elif is_wifi_or_eth and ip.startswith("192.168."):
            pri = 0
        elif is_wifi_or_eth and ip.startswith("10."):
            pri = 1
        elif ip.startswith("192.168."):
            pri = 2
        elif ip.startswith("10."):
            pri = 3
        elif ip.startswith("172."):
            pri = 4
        else:
            pri = 10
        candidates.append((pri, ip))

    # 1. Windows ipconfig (accurately finds WLAN/Ethernet even when Clash/Meta TUN is active)
    for adapter, ip in _parse_windows_ipconfig():
        add_ip(ip, adapter)

    # 2. Primary outbound interface probe
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        add_ip(s.getsockname()[0], "")
        s.close()
    except OSError:
        pass

    # 3. Hostname IPv4 fallback
    try:
        hostname = socket.gethostname()
        for info in socket.getaddrinfo(hostname, None, socket.AF_INET):
            add_ip(info[4][0], "")
    except OSError:
        pass

    candidates.sort(key=lambda item: item[0])
    return [ip for _, ip in candidates]


class ReusableTCPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    allow_reuse_address = True
    daemon_threads = True


class QuizRequestHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, server_port=8080, **kwargs):
        self.server_port = server_port
        super().__init__(*args, directory=APP_DIR, **kwargs)

    def end_headers(self):
        # Ensure mobile browsers pick up updates cleanly during local usage
        if self.path.endswith((".js", ".css", ".html", "/")) or self.path.startswith("/api/"):
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def do_GET(self):
        if self.path.split("?")[0] == "/api/server-info":
            lan_ips = get_lan_ips()
            urls = [f"http://{ip}:{self.server_port}/" for ip in lan_ips]
            if not urls:
                urls = [f"http://127.0.0.1:{self.server_port}/"]
            payload = {
                "port": self.server_port,
                "primaryUrl": urls[0],
                "urls": urls,
            }
            raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)
            return
        super().do_GET()

    def log_message(self, fmt, *args):
        # Concise request logging
        sys.stdout.write(f"[访问] {self.client_address[0]} - {fmt % args}\n")
        sys.stdout.flush()


def find_open_port(preferred_port):
    for port in range(preferred_port, preferred_port + 25):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(("0.0.0.0", port))
                return port
            except OSError:
                continue
    raise RuntimeError("未找到可用端口，请通过 --port 指定其他端口号。")


def main():
    parser = argparse.ArgumentParser(description="轻舟刷题本地局域网服务器")
    parser.add_argument("--port", type=int, default=8080, help="监听端口（默认 8080）")
    parser.add_argument("--no-open", action="store_true", help="启动后不自动打开电脑浏览器")
    args = parser.parse_args()

    port = find_open_port(args.port)
    lan_ips = get_lan_ips()
    local_url = f"http://127.0.0.1:{port}/"
    phone_urls = [f"http://{ip}:{port}/" for ip in lan_ips]

    handler = functools.partial(QuizRequestHandler, server_port=port)
    httpd = ReusableTCPServer(("0.0.0.0", port), handler)

    print("=" * 56)
    print("  轻舟刷题 · 手机端局域网服务已启动")
    print("=" * 56)
    print(f"  电脑本机访问 : {local_url}")
    if phone_urls:
        print(f"  手机扫码/访问: {phone_urls[0]}")
        for extra in phone_urls[1:]:
            print(f"  备用局域网地址: {extra}")
    else:
        print("  未检测到局域网 IP，请检查电脑 Wi-Fi / 网络连接。")
    print("-" * 56)
    print("  使用提示：")
    print("  1. 确保手机和电脑连接在同一个 Wi-Fi 下。")
    print("  2. 在电脑页面点击右上角【二维码图标】即可直接手机扫码打开。")
    print("  3. 若手机无法打开，请在 Windows 防火墙中放行 Python 的专用网络访问。")
    print("  4. 按 Ctrl + C 停止服务。")
    print("=" * 56)
    sys.stdout.flush()

    if not args.no_open:
        threading.Timer(0.6, lambda: webbrowser.open(local_url)).start()

    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n服务已停止。")
    finally:
        httpd.server_close()


if __name__ == "__main__":
    main()
