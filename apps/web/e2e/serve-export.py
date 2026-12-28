"""Serve the Next.js export with extensionless HTML routes for browser tests."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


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

    def translate_path(self, path):
        local_path = super().translate_path(path)
        html_path = local_path.rstrip("/") + ".html"
        return html_path if Path(html_path).is_file() else local_path


if __name__ == "__main__":
    output = Path(__file__).resolve().parents[1] / "out"
    if not (output / "index.html").is_file():
        raise SystemExit("Build the web export before starting the test server")
    handler = partial(ExportHandler, directory=output)
    ThreadingHTTPServer(("127.0.0.1", 4100), handler).serve_forever()
