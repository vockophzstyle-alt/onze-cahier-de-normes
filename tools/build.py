"""Assemble index.html : SVG de papeterie insérés en ligne (pour que les polices du site s'appliquent),
avec leur cadre de marge dessiné dans le même viewBox, mockups HTML (parts.html) et typographie
française (Ramat, 11e édition) appliquée à tout le texte, y compris alt et aria-label."""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = (root / 'tools/index.src.html').read_text()
parts = dict(re.findall(r'<!--part:([\w-]+)-->\n(.*?)<!--/part-->', (root / 'tools/parts.html').read_text(), re.S))
src = re.sub(r'<!--@part ([\w-]+)-->', lambda m: parts[m.group(1)].strip(), src)


def frame(spec):
    """Cadre de marge en pointillé, dans le repère du visuel : rect:x,y,l,h[:couleur] ou circle:cx,cy,r[:couleur]."""
    kind, nums, *col = spec.split(':')
    c = col[0] if col else '#F2501E'
    n = nums.split(',')
    style = f'fill="none" stroke="{c}" stroke-width="1" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"'
    if kind == 'rect':
        return f'<rect class="marge" x="{n[0]}" y="{n[1]}" width="{n[2]}" height="{n[3]}" {style}/>'
    return f'<circle class="marge" cx="{n[0]}" cy="{n[1]}" r="{n[2]}" {style}/>'


def inline(m):
    path, label, *fr = m.group(1).split('|')
    svg = (root / path).read_text()
    svg = re.sub(r'<\?xml[^>]*>\s*', '', svg).strip()
    svg = re.sub(r'\s(width|height)="[^"]*"', '', svg, count=2)
    svg = svg.replace('<svg ', f'<svg role="img" aria-label="{label}" ', 1)
    if fr:
        svg = svg.replace('</svg>', frame(fr[0]) + '</svg>')
    return svg


src = re.sub(r'<!--@inline ([^>]*?)-->', inline, src)

# ---------- Typographie française ----------
NB, FNB = '\u00A0', '\u202F'
SHORT = r'à|À|de|De|en|En|et|le|Le|la|La|les|Les|un|Un|une|Une|sur|Sur|par|Par|du|des|au|aux|ou|ni|on|On|tu|Tu|il|ce|Ce|se|sa|son|ses|ne|y|a|Si|si|dès|qui|que|est|pas|ça|Ça|où|ton|ta|tes'
UNITS = r'mm|cm|po|pt|px|km|u|h|Ko|Mo|car\.|ans|places?|fois'


def fix_text(t):
    if not t.strip():
        return t
    ents = []
    t = re.sub(r'&[#\w]+;', lambda m: (ents.append(m.group(0)), f'\x00{len(ents) - 1}\x00')[1], t)
    t = re.sub(r"(\w)'(\w)", '\\1\u2019\\2', t)                                 # apostrophe typographique
    t = re.sub(r'«[ \u00A0\u202F]*', '«' + FNB, t)                             # guillemets : espace fine
    t = re.sub(r'[ \u00A0\u202F]*»', FNB + '»', t)
    t = re.sub(r'(?<=[\w»)\]%.…])[ \u00A0\u202F]?([;?!])', FNB + r'\1', t)    # ; ? ! : espace fine
    t = re.sub(r'(?<=[\w»)\]%])[ \u00A0\u202F]?:(?=\s|$|\x00)', NB + ':', t)    # deux-points : insécable
    t = re.sub(r'(\d)[ \u00A0\u202F]?([%$])', r'\1' + NB + r'\2', t)            # 46 %, 38 $
    t = re.sub(r'(\d) (\d{3})(?!\d)', r'\1' + FNB + r'\2', t)                  # 3 870, 1 024
    t = re.sub(r'(\d)[ \u00A0](' + UNITS + r')(?![\w])', r'\1' + NB + r'\2', t)  # 6,3 mm, 7 h
    t = re.sub(r'(\d\u00A0h) (\d\d)(?!\d)', r'\1' + NB + r'\2', t)             # 13 h 10
    t = re.sub(r'Ø ', 'Ø' + NB, t)
    t = re.sub(r' × ', NB + '× ', t)
    t = re.sub(r' — ', NB + '— ', t)
    t = re.sub(r' ([,.])(?=\s|$)', r'\1', t)                                  # jamais d'espace avant , et .
    t = re.sub(r'(?<![\w\u2019-])(' + SHORT + r') (?=[\w«(\d])', lambda m: m.group(1) + NB, t)  # mots courts liés au suivant
    t = re.sub(r'\x00(\d+)\x00', lambda m: ents[int(m.group(1))], t)
    return t


out, i = [], 0
for m in re.finditer(r'<(script|style|title)\b.*?</\1>|<[^>]+>', src, re.S):
    out.append(fix_text(src[i:m.start()]))
    tag = m.group(0)
    if m.group(1) == 'title':
        tag = re.sub(r'>(.*?)<', lambda a: '>' + fix_text(a.group(1)) + '<', tag, count=1)
    elif not m.group(1):
        tag = re.sub(r'(aria-label|alt|content)="([^"]*)"', lambda a: f'{a.group(1)}="{fix_text(a.group(2)) if not a.group(2).startswith(("http", "width", "#", "summary")) else a.group(2)}"', tag)
    out.append(tag)
    i = m.end()
out.append(fix_text(src[i:]))
html = ''.join(out)
(root / 'index.html').write_text(html)
print('index.html', len(html) // 1024, 'Ko')
