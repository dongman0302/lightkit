#!/usr/bin/env python3
"""LightKit 本地转发代理：把浏览器的 Kibana 请求转发到内网 Kibana，并补上 CORS 头。

用法：python kibana-relay.py
保持此窗口运行，然后在浏览器里打开 LightKit 使用「测试信息」。
"""

import http.server
import json
import urllib.error
import urllib.request

KIBANA = "http://10.34.108.13:5601"
PORT = 8781


class Handler(http.server.BaseHTTPRequestHandler):
    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET,POST,PUT,OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Authorization,Content-Type,kbn-xsrf")
        self.send_header("Access-Control-Allow-Private-Network", "true")

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.end_headers()

    def _proxy(self, method):
        length = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(length) if length else None
        headers = {}
        for key in ("Authorization", "Content-Type", "kbn-xsrf"):
            value = self.headers.get(key)
            if value:
                headers[key] = value

        req = urllib.request.Request(KIBANA + self.path, data=body, headers=headers, method=method)
        ctype = "application/json"
        try:
            with urllib.request.urlopen(req, timeout=90) as resp:
                status = resp.status
                data = resp.read()
                ctype = resp.headers.get("Content-Type", ctype)
        except urllib.error.HTTPError as e:
            status = e.code
            data = e.read()
            ctype = e.headers.get("Content-Type", ctype)
        except Exception as e:  # 网络不可达等
            status = 502
            data = json.dumps({"error": "relay", "message": str(e)}).encode("utf-8")

        self.send_response(status)
        self._cors()
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        self._proxy("GET")

    def do_POST(self):
        self._proxy("POST")

    def log_message(self, fmt, *args):
        pass


if __name__ == "__main__":
    server = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    print("LightKit Kibana relay: http://127.0.0.1:%d -> %s" % (PORT, KIBANA))
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
