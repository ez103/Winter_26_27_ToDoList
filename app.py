"""Winter Break to-do list.

Runs a small local server and opens the app in its own browser window.
Data lives in data.json next to this file. The server exits by itself a few
seconds after the last app window is closed.
"""

import json
import os
import shutil
import subprocess
import sys
import threading
import time
import urllib.request
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parent
STATIC = ROOT / "static"
DATA = Path(os.environ.get("WINTER_DATA") or ROOT / "data.json")
PORT_FILE = ROOT / ".port"
APP_ID = "winter-26-27"
PORTS = range(8742, 8800)
MAX_BODY = 4 * 1024 * 1024

# pythonw has no console; keep a log so failures aren't silent.
if sys.stdout is None or sys.stderr is None:
    _log = open(ROOT / "app.log", "a", encoding="utf-8", buffering=1)
    sys.stdout = sys.stderr = _log

data_lock = threading.Lock()
clients_lock = threading.Lock()
clients: dict[str, float] = {}
seen_client = False


def default_state():
    return {"version": 1, "days": {}, "coins": 0, "earned": 0,
            "cleared": [], "owned": [], "sound": True}


def read_state():
    with data_lock:
        if not DATA.exists():
            return default_state()
        try:
            return json.loads(DATA.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            stamp = time.strftime("%Y%m%d-%H%M%S")
            shutil.copyfile(DATA, ROOT / f"data.unreadable-{stamp}.json")
            return default_state()


def write_state(state):
    tmp = DATA.with_suffix(".json.tmp")
    with data_lock:
        tmp.write_text(json.dumps(state, indent=1, ensure_ascii=False), encoding="utf-8")
        os.replace(tmp, DATA)


def touch_client(cid):
    global seen_client
    if not cid:
        return
    with clients_lock:
        clients[cid] = time.time()
        seen_client = True


def drop_client(cid):
    with clients_lock:
        clients.pop(cid, None)


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".css": "text/css",
        ".html": "text/html",
        ".svg": "image/svg+xml",
    }

    def log_message(self, *args):
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def _json(self, obj, code=200):
        body = json.dumps(obj).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _client_id(self):
        return parse_qs(urlparse(self.path).query).get("c", [""])[0][:64]

    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/api/state":
            return self._json(read_state())
        if path == "/api/ping":
            touch_client(self._client_id())
            return self._json({"app": APP_ID})
        return super().do_GET()

    def do_POST(self):
        path = urlparse(self.path).path
        length = int(self.headers.get("Content-Length") or 0)
        if length > MAX_BODY:
            return self._json({"error": "too large"}, 413)
        raw = self.rfile.read(length) if length else b""

        if path == "/api/bye":
            drop_client(self._client_id())
            return self._json({"ok": True})
        if path == "/api/state":
            try:
                state = json.loads(raw.decode("utf-8"))
            except ValueError:
                return self._json({"error": "bad json"}, 400)
            if not isinstance(state, dict) or not isinstance(state.get("days"), dict):
                return self._json({"error": "bad state"}, 400)
            write_state(state)
            return self._json({"ok": True})
        return self._json({"error": "not found"}, 404)


def watchdog(server):
    """Stop the server once every app window has closed."""
    empty_since = None
    last_tick = time.time()
    while True:
        time.sleep(1)
        now = time.time()
        with clients_lock:
            if now - last_tick > 10:
                # Computer was asleep; don't treat open windows as gone.
                for cid in clients:
                    clients[cid] = now
            last_tick = now
            for cid, seen in list(clients.items()):
                if now - seen > 300:
                    del clients[cid]
            idle = seen_client and not clients
        if idle:
            empty_since = empty_since or now
            if now - empty_since > 5:
                server.shutdown()
                return
        else:
            empty_since = None


def existing_instance():
    try:
        port = int(PORT_FILE.read_text().strip())
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/ping", timeout=0.6) as r:
            if json.load(r).get("app") == APP_ID:
                return port
    except (OSError, ValueError):
        pass
    return None


def open_window(url):
    candidates = [
        Path(os.environ.get("PROGRAMFILES", r"C:\Program Files")) / "Google/Chrome/Application/chrome.exe",
        Path(os.environ.get("PROGRAMFILES(X86)", r"C:\Program Files (x86)")) / "Google/Chrome/Application/chrome.exe",
        Path(os.environ.get("LOCALAPPDATA", "")) / "Google/Chrome/Application/chrome.exe",
        Path(os.environ.get("PROGRAMFILES(X86)", r"C:\Program Files (x86)")) / "Microsoft/Edge/Application/msedge.exe",
        Path(os.environ.get("PROGRAMFILES", r"C:\Program Files")) / "Microsoft/Edge/Application/msedge.exe",
    ]
    for exe in candidates:
        if exe.is_file():
            try:
                subprocess.Popen([str(exe), f"--app={url}", "--window-size=1480,940"])
                return
            except OSError:
                continue
    webbrowser.open(url)


def main():
    # --no-window runs a separate headless instance (used for testing); it
    # never touches the real app's port file or opens a window.
    headless = "--no-window" in sys.argv
    port = None if headless else existing_instance()
    if port:
        open_window(f"http://127.0.0.1:{port}/")
        return

    server = None
    for port in (range(8790, 8800) if headless else PORTS):
        try:
            server = ThreadingHTTPServer(("127.0.0.1", port), partial(Handler, directory=str(STATIC)))
            break
        except OSError:
            continue
    if server is None:
        print("No free port between 8742 and 8799.")
        sys.exit(1)

    if not headless:
        PORT_FILE.write_text(str(port))
    url = f"http://127.0.0.1:{port}/"
    print(f"Winter Break running at {url}  (Ctrl+C to stop)")
    threading.Thread(target=watchdog, args=(server,), daemon=True).start()
    if not headless:
        open_window(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
        if not headless:
            try:
                PORT_FILE.unlink()
            except OSError:
                pass


if __name__ == "__main__":
    main()
