"""Run python3 generate_share_pages.py after updating data/archive.json. Commit share/ too."""
from html import escape
from pathlib import Path
from urllib.parse import quote
import json
import re

base = 'https://dropdexlabs.com'
root = Path(__file__).resolve().parent
titles = {"Can_t Get Enough":"Can't Get Enough", "don_t stop":"don't stop",
          "Throwin_ Elbows":"Throwin' Elbows", "Bass Cannon (Flux_s Version)":"Bass Cannon (Flux's Version)"}


def preview(d):
    code = d['dropdex_id']
    if not re.fullmatch(r'DROP[0-9]+', code):
        raise ValueError(code)
    path = re.sub(r'^(assets/cards/DROP007[23]_Throwin)_Elbows', r'\1__Elbows', d['card_path'])
    path = re.sub(r'^(assets/cards/DROP026[345]_Again)_Fuck', r'\1__Fuck', path)
    if not (root / path).is_file():
        raise FileNotFoundError(path)
    image = base + '/' + quote(path)
    name = escape(d['artist'] + ' — ' + titles.get(d['track'], d['track']))
    title = f"{name} | Archive #{int(d['dropdex_rank_global'])} · {escape(d['rarity'])} | DropDex"
    description = f"Jump to {escape(d['drop_time_display'])}. See how this drop ranks and explore its trading card."
    target = '/drop.html?id=' + code
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title>
<link rel="canonical" href="{base}{target}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="DropDex">
<meta property="og:url" content="{base}/share/{code}.html">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{description}">
<meta property="og:image" content="{image}">
<meta property="og:image:alt" content="{name} trading card">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{title}">
<meta name="twitter:description" content="{description}">
<meta name="twitter:image" content="{image}">
<script>location.replace("{target}")</script>
</head>
<body><a href="{target}">Open {name} on DropDex</a></body>
</html>
'''


if __name__ == '__main__':
    pages = root / 'share'
    records = json.loads((root / 'data/archive.json').read_text(encoding='utf8'))
    output = {d['dropdex_id']: preview(d) for d in records}
    if not output or len(output) != len(records):
        raise ValueError('Empty archive or duplicate drop IDs')
    pages.mkdir(exist_ok=True)
    for code, page in output.items():
        (pages / (code + '.html')).write_text(page, encoding='utf8')
    print(f'Generated {len(output)} previews')
