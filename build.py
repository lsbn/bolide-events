#!/usr/bin/env python3
"""Build the single-file Bolide events page.

Inlines src/style.css and src/app.js into src/index.html, and the data files into the
script, so the result has no local dependencies (it still loads fonts, d3 and the map
outlines from public CDNs at runtime).

    python3 build.py                       # writes dist/bolide-events.html
    python3 build.py -o page.html          # choose the output file
    python3 build.py --data other.json     # build with another data file

The data file is a JSON array of rows:
    [date "YYYY-MM-DD HH:MM", lat, lon, radiated energy (1e10 J), impact energy (kt),
     altitude (km) or null, vx, vy, vz (km/s, Earth-fixed) or null]
"""
import argparse, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent

def read(rel):
    return (ROOT / rel).read_text(encoding='utf-8')

def build(data_path, out_path):
    html, css, js = read('src/index.html'), read('src/style.css'), read('src/app.js')
    data = pathlib.Path(data_path).read_text(encoding='utf-8').strip()
    ant = read('data/antarctica_sketch.json').strip()
    rows = json.loads(data)                      # fail early on malformed data
    json.loads(ant)
    if not isinstance(rows, list) or not rows:
        sys.exit(f'{data_path}: expected a non-empty JSON array')
    for marker, text in (('/*__CSS__*/', html), ('/*__JS__*/', html), ('__DATA__', js), ('__ANT__', js)):
        if text.count(marker) != 1:
            sys.exit(f'expected exactly one {marker} placeholder')
    # a literal "</script" inside the inlined script would end the script element early
    for name, text in (('app.js', js), ('data', data)):
        if '</script' in text.lower():
            sys.exit(f'{name} contains "</script", which would break the inlined page')
    js = js.replace('__DATA__', data).replace('__ANT__', ant)
    page = html.replace('/*__CSS__*/', css).replace('/*__JS__*/', js)
    out = pathlib.Path(out_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(page, encoding='utf-8')
    print(f'wrote {out} ({len(page.encode()) / 1024:.0f} KB, {len(rows)} events)')

if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('-o', '--out', default=str(ROOT / 'dist' / 'bolide-events.html'))
    ap.add_argument('--data', default=str(ROOT / 'data' / 'fireballs.json'))
    a = ap.parse_args()
    build(a.data, a.out)
