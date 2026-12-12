#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Serves the whole site locally the way GitHub Pages publishes it, and opens it in the browser:

    python serve_site.py            (port 8000)
    python serve_site.py 8080 --no-browser

    /        the start screen (launcher/)
    /quran/  the Mushaf reader (viewer/; run  python viewer/build_pages.py  once first)

Add ?kiosk=1 to the address to try kiosk mode (and ?kiosk=0 to leave it).
"""

import functools
import http.server
import os
import sys
import threading
import webbrowser

ROOT = os.path.dirname(os.path.abspath(__file__))
LAUNCHER = os.path.join(ROOT, 'launcher')
VIEWER = os.path.join(ROOT, 'viewer')


class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        clean = path.split('?', 1)[0].split('#', 1)[0]
        if clean == '/quran':
            clean = '/quran/'
        if clean.startswith('/quran/'):
            base, rest = VIEWER, clean[len('/quran'):]
        else:
            base, rest = LAUNCHER, clean
        saved = self.directory
        self.directory = base
        try:
            return super().translate_path(rest)
        finally:
            self.directory = saved

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def log_message(self, fmt, *args):
        pass


def main():
    ports = [a for a in sys.argv[1:] if a.isdigit()]
    port = int(ports[0]) if ports else 8000
    Handler.extensions_map = {**Handler.extensions_map,
                              '.js': 'text/javascript', '.html': 'text/html; charset=utf-8',
                              '.webmanifest': 'application/manifest+json'}
    server = http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(Handler, directory=LAUNCHER))
    if not os.path.isdir(os.path.join(VIEWER, 'Pages')):
        print('No page files yet: run  python viewer/build_pages.py  first.')
    url = f'http://127.0.0.1:{port}/'
    print(f'Site: {url}  (Ctrl+C to stop)')
    if '--no-browser' not in sys.argv:
        threading.Timer(0.5, webbrowser.open, [url]).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
