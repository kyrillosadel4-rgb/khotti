#!/usr/bin/env python3
"""Static quality checks for the Khotti PWA. Requires Python + Node."""
import json
import re
import subprocess
import sys
import tempfile
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ERRORS = []
CHECKS = 0

class Document(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.ids, self.tabs, self.go_tabs, self.local_assets = [], [], [], []
        self.inline_scripts = []
        self._script, self._script_src, self._script_parts = False, None, []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get("id"): self.ids.append(a["id"])
        if a.get("data-tab"): self.tabs.append(a["data-tab"])
        if a.get("data-go-tab"): self.go_tabs.append(a["data-go-tab"])
        if tag in ("script", "iframe", "img", "source", "link"):
            key = "href" if tag == "link" else "src"
            value = a.get(key, "")
            if value and not re.match(r"^(?:[a-z]+:|//|#|data:)", value, re.I):
                if tag != "link" or "stylesheet" in a.get("rel", "").lower():
                    self.local_assets.append(value.split("?", 1)[0].split("#", 1)[0])
        if tag == "script":
            self._script, self._script_src, self._script_parts = True, a.get("src"), []

    def handle_endtag(self, tag):
        if tag == "script" and self._script:
            if not self._script_src: self.inline_scripts.append("".join(self._script_parts))
            self._script, self._script_src, self._script_parts = False, None, []

    def handle_data(self, data):
        if self._script and not self._script_src: self._script_parts.append(data)

def check(condition, message):
    global CHECKS
    CHECKS += 1
    if not condition: ERRORS.append(message)

def check_js(source, label):
    if not source.strip(): return
    with tempfile.NamedTemporaryFile("w", suffix=".js", encoding="utf-8", delete=False) as f:
        f.write(source)
        name = f.name
    try:
        result = subprocess.run(["node", "--check", name], capture_output=True, text=True)
        check(result.returncode == 0, f"JavaScript syntax error in {label}: {(result.stderr or result.stdout).strip()}")
    finally:
        Path(name).unlink(missing_ok=True)

documents = {}
app_html = (ROOT / "index.html").read_text(encoding="utf-8") if (ROOT / "index.html").is_file() else ""
for token, label in (
    ('id="resourceUrl"', "source URL input"),
    ('data-resource-edit=', "source edit action"),
    ('data-resource-delete=', "source delete action"),
    ('function toolTracksResourceProgress', "separate reference/progress tracking"),
    ('function fillRefs()', "reference picker"),
    ('function safeRefUrl', "safe reference URL validation"),
):
    check(token in app_html, f"Missing reference/source feature: {label}")

for name in ("index.html", "calculator.html"):
    path = ROOT / name
    check(path.is_file(), f"Missing required document: {name}")
    if not path.is_file(): continue
    parser = Document()
    parser.feed(path.read_text(encoding="utf-8"))
    parser.close()
    documents[name] = parser
    counts = Counter(parser.ids)
    duplicates = sorted(k for k, v in counts.items() if v > 1)
    check(not duplicates, f"{name} has duplicate IDs: {', '.join(duplicates)}")
    for asset in parser.local_assets:
        check((ROOT / asset).is_file(), f"{name} references missing local asset: {asset}")
    for tab in sorted(set(parser.tabs + parser.go_tabs)):
        check(f"tab-{tab}" in parser.ids, f"{name} has navigation target without section: {tab}")
    for i, source in enumerate(parser.inline_scripts, 1):
        check_js(source, f"{name} inline script #{i}")

for path in sorted(ROOT.glob("*.js")):
    check_js(path.read_text(encoding="utf-8"), path.name)

try:
    data = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
    check(bool(data.get("name") and data.get("start_url") and data.get("scope")), "manifest.json is missing required PWA fields")
    for icon in data.get("icons", []):
        check((ROOT / icon["src"]).is_file(), f"manifest icon is missing: {icon.get('src')}")
except Exception as exc:
    check(False, f"manifest.json is invalid: {exc}")

sw = ROOT / "sw.js"
if sw.is_file():
    source = sw.read_text(encoding="utf-8")
    match = re.search(r"const\s+ASSETS\s*=\s*\[(.*?)\]\s*;", source, re.S)
    check(match is not None, "sw.js asset list could not be read")
    if match:
        assets = re.findall(r"""['"]([^'"]+)['"]""", match.group(1))
        for asset in assets:
            if asset in ("./", "/"): continue
            check((ROOT / asset.removeprefix("./")).is_file(), f"Service worker precaches missing asset: {asset}")

print(f"Khotti quality checks: {CHECKS} checks")
if ERRORS:
    print(f"FAILED: {len(ERRORS)} issue(s)")
    for error in ERRORS: print(f" - {error}")
    sys.exit(1)
print("PASS: documents, navigation targets, local assets, PWA manifest, service-worker assets, and JavaScript syntax.")
