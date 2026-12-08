#!/usr/bin/env python3
"""Vérifie la typographie (Ramat, 11e éd.) du texte visible et des attributs de index.html."""
import re, sys
from html.parser import HTMLParser
FNB, NB = ' ', ' '
SKIP = {'script', 'style', 'code', 'pre'}

class P(HTMLParser):
    def __init__(s):
        super().__init__(convert_charrefs=True); s.stack = []; s.items = []
    def handle_starttag(s, t, a):
        if t not in ('br','img','meta','link','use','path','rect','circle','input','source','hr','line','polyline','polygon','ellipse','stop'): s.stack.append(t)
        for k, v in a:
            if k in ('alt', 'aria-label', 'title') and v: s.items.append((t, k, v))
            if t == 'meta' and k == 'content' and v and not re.match(r'(http|width|#|summary)', v): s.items.append((t, k, v))
    def handle_endtag(s, t):
        while s.stack and s.stack.pop() != t: pass
    def handle_data(s, d):
        if any(x in SKIP for x in s.stack) or not d.strip(): return
        s.items.append((s.stack[-1] if s.stack else '', 'txt', d))

def check(v):
    e = []
    for m in re.finditer(r'(.)([;?!])', v):
        if m.group(1) not in (FNB, '?', '!', '(', '«') and not (m.group(2) == '!' and m.group(1) == '<'): e.append('pas de fine insécable avant ' + m.group(2))
    for m in re.finditer(r'(.):(?!//|\d)', v):
        if m.group(1) not in (NB,) and not m.group(1).isdigit(): e.append('pas d’insécable avant :')
    if re.search(r'«(?! )', v) or re.search(r'(?<! )»', v): e.append('guillemets sans fine insécable')
    if re.search(r'["\']|(?<!\w)\'', v) or re.search(r"\w'\w", v): e.append('apostrophe ou guillemet droit')
    if re.search(r'\d[  ]?%', v) and not re.search(r'\d %', v): e.append('% mal espacé')
    if re.search(r'\d %|\d%', v): e.append('% mal espacé')
    if re.search(r'\d \$|\d\$', v): e.append('$ mal espacé')
    if re.search(r'\d(\d{3})(?!\d)', v):
        for m in re.finditer(r'(?<![\d.#\-/])\d{4,}(?![\d\-])', v):
            n = m.group()
            if len(n) == 4 and 1900 <= int(n) <= 2100: continue
            if n in ('1100',) : continue
            e.append('nombre sans séparateur : ' + n)
    if re.search(r'\d (\d{3})\b', v): e.append('milliers séparés par espace normale')
    if re.search(r'\b\d{1,2}h\d*|\d{1,2}:\d{2}\b(?!\s*/)', v): e.append('heure mal écrite')
    if re.search(r'\d (mm|cm|po|pt|px|km|h|ans)\b', v): e.append('unité sans insécable')
    if re.search(r' [,.](?!\d)', v): e.append('espace avant , ou .')
    return e

def main(path='index.html'):
    src = open(path, encoding='utf-8').read()
    p = P(); p.feed(src); errs = []
    for t, k, v in p.items:
        if re.match(r'^[\s\d.,\-–—+×/·:]*$', v) or v.lstrip().startswith('ABCDEFGHIJ'): continue  # jeux de glyphes : spécimens, pas du texte
        for msg in check(v): errs.append((t, k, msg, v.strip()[:90]))
    for m in re.finditer(r'<(h[1-3])[^>]*>(.*?)</\1>', src, re.S):
        txt = re.sub(r'<[^>]+>', '', m.group(2)).strip()
        if txt.endswith('.') and txt != 'On part ensemble.' and not txt.endswith('...'): errs.append((m.group(1), 'txt', 'point final dans un titre', txt[:90]))
    for e in errs: print(' | '.join(e).replace(NB, '⍽').replace(FNB, '·'))
    print(f'{len(errs)} erreur(s) Ramat'); return 1 if errs else 0
if __name__ == '__main__': sys.exit(main(*sys.argv[1:]))
