"""Assemble index.html : SVG de papeterie insérés en ligne (pour que les polices du site s'appliquent),
mockups HTML (parts.html) et espaces insécables de la typographie française."""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = (root / 'tools/index.src.html').read_text()
parts = dict(re.findall(r'<!--part:([\w-]+)-->\n(.*?)<!--/part-->', (root / 'tools/parts.html').read_text(), re.S))
src = re.sub(r'<!--@part ([\w-]+)-->', lambda m: parts[m.group(1)].strip(), src)

def inline(m):
    path, label = m.group(1).split('|')
    svg = (root / path).read_text()
    svg = re.sub(r'<\?xml[^>]*>\s*', '', svg).strip()
    svg = re.sub(r'\s(width|height)="[^"]*"', '', svg, count=2)
    svg = svg.replace('<svg ', f'<svg role="img" aria-label="{label}" ', 1)
    return svg
src = re.sub(r'<!--@inline ([^>]*?)-->', inline, src)

# Typographie française dans les nœuds de texte (hors script, style et svg de tracés)
NB, FNB = ' ', ' '
def fix_text(t):
    t = re.sub(r' :(?=\s|$|<)', NB + ':', t)
    t = re.sub(r' ([;?!])', FNB + r'\1', t)
    t = re.sub(r"(\w)'(\w)", '\\1\u2019\\2', t)
    t = t.replace('« ', '«' + NB).replace(' »', NB + '»')
    t = re.sub(r'(\d) (\$|%|h\b|km\b|px\b|mm\b|po\b|pt\b|u\b)', lambda m: m.group(1) + NB + m.group(2), t)
    return t
out, i = [], 0
for m in re.finditer(r'<(script|style)\b.*?</\1>|<[^>]+>', src, re.S):
    out.append(fix_text(src[i:m.start()]))
    tag = m.group(0)
    if not m.group(1):
        tag = re.sub(r'(aria-label|alt)="([^"]*)"', lambda a: f'{a.group(1)}="{fix_text(a.group(2))}"', tag)
    out.append(tag)
    i = m.end()
out.append(fix_text(src[i:]))
(root / 'index.html').write_text(''.join(out))
print('index.html', len(''.join(out)) // 1024, 'Ko')
