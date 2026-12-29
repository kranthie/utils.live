"""Serve the Next.js export with extensionless HTML routes for browser tests."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class ExportServer(ThreadingHTTPServer):
    # A single export page requests dozens of chunks. The default queue of
    # five connections drops requests when browser workers open pages together.
    request_queue_size = 128


class ExportHandler(SimpleHTTPRequestHandler):
    def log_request(self, code="-", size="-"):
        # A full accessibility run makes over 100,000 local asset requests.
        if code == "-" or int(code) >= 400:
            super().log_request(code, size)

    def handle(self):
        try:
            super().handle()
        except (BrokenPipeError, ConnectionResetError):
            # A closed tab can cancel a pending prefetch or font request.
            pass

    def send_error(self, code, message=None, explain=None):
        # Serve the real exported 404 body on missing navigations. Keep HTTP
        # errors for failed module and asset requests untouched.
        if code == 404 and "text/html" in self.headers.get("Accept", ""):
            page = Path(self.directory) / "404.html"
            if page.is_file():
                content = page.read_bytes()
                self.send_response(404)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(content)))
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                if self.command != "HEAD":
                    self.wfile.write(content)
                return
        super().send_error(code, message, explain)

    def translate_path(self, path):
        local_path = super().translate_path(path)
        html_path = local_path.rstrip("/") + ".html"
        return html_path if Path(html_path).is_file() else local_path


if __name__ == "__main__":
    output = Path(__file__).resolve().parents[1] / "out"
    if not (output / "index.html").is_file():
        raise SystemExit("Build the web export before starting the test server")
    handler = partial(ExportHandler, directory=output)
    ExportServer(("127.0.0.1", 4100), handler).serve_forever()
