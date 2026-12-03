#!/usr/bin/env python3
"""Apply a handover file saved by edit mode (?edit=1) to the site.

Usage:  python3 tools/apply_handover.py handover-<slug>-<stamp>.json [--site DIR] [--dry]

Splices the edited header, contents list and body back into the page,
writes any new images into the images folder, and prints the notes.
Only the three edited regions change; the rest of the page is untouched.
"""
import argparse, base64, json, os, re, sys

def splice(html, start, end, new):
    a = html.find(start)
    if a < 0:
        sys.exit(f"Could not find start marker: {start[:50]}")
    a += len(start)
    b = html.find(end, a)
    if b < 0:
        sys.exit(f"Could not find end marker: {end[:50]}")
    return html[:a] + new + html[b:]

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('file')
    ap.add_argument('--site', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
    ap.add_argument('--dry', action='store_true')
    a = ap.parse_args()
    d = json.load(open(a.file, encoding='utf-8'))
    if d.get('app') != 'vixu-edit':
        sys.exit('Not a handover file.')
    site = os.path.abspath(a.site)
    page = os.path.join(site, d['page'])
    if not os.path.isfile(page):
        sys.exit(f'Page not found: {page}')
    html = open(page, encoding='utf-8').read()
    out = splice(html, '<div class="wrap case-head">', '</div><div class="wrap case-body"><nav class="toc"', d['head'])
    if d.get('toc') is not None:
        out = splice(out, '<nav class="toc" aria-label="On this page">', '</nav><div class="case-main">', d['toc'])
    out = splice(out, '<div class="case-main">', '</div></div>\n</main>', d['main'])
    for im in d.get('images', []):
        data = base64.b64decode(im['dataUrl'].split(',', 1)[1])
        dest = os.path.join(site, im['path'])
        print(('would write ' if a.dry else 'wrote ') + im['path'] + f' ({len(data)//1024} KB)' + ('  ALT TEXT is the slot brief, rewrite it' if im.get('altCheck') else ''))
        if not a.dry:
            os.makedirs(os.path.dirname(dest), exist_ok=True)
            open(dest, 'wb').write(data)
    if not a.dry:
        open(page, 'w', encoding='utf-8').write(out)
    print(('would update ' if a.dry else 'updated ') + d['page'] + f" ({len(html)} -> {len(out)} bytes)")
    print(f"empty image slots left: {d.get('emptySlots')}")
    if d.get('notes'):
        print('\nNOTES FOR CLAUDE:\n' + d['notes'])

main()
