#!/usr/bin/env python3
"""Build the gallery data from a local checkout of mojomast/assetrizz and the
assetrizz-hermes bundled catalog (db/assets.jsonl). Read-only on both inputs.

usage: python3 scripts/build_data.py --library <assetrizz checkout> --catalog <path to db/assets.jsonl>
"""
import argparse, collections, hashlib, json, os, shutil
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('--library', required=True)
ap.add_argument('--catalog', required=True)
a = ap.parse_args()
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

rows = [json.loads(l) for l in open(a.catalog)]
ok = [r for r in rows if r['status'] == 'ok']
styles = collections.Counter(r['style_pack'] for r in ok)

# 1) curated gallery subset: most of pixel_32 + a sample of the other small pixel packs
SKIP = {'backgrounds', 'markers', 'decals'}
pick = [r for r in ok if r['style_pack'] == 'pixel_32' and r['category'] not in SKIP]
for st, k in (('pixel_16bit', 5), ('retro_8bit', 7), ('monochrome_1bit', 7)):
    pool = sorted([r for r in ok if r['style_pack'] == st and r['category'] in
                   ('characters', 'enemies', 'creatures', 'props', 'icons', 'foliage', 'weapons')], key=lambda r: r['slug'])
    pick += pool[::k]

items, total = [], 0
for r in sorted(pick, key=lambda r: r['id']):
    src = os.path.join(a.library, r['path'])
    assert hashlib.sha256(open(src, 'rb').read()).hexdigest() == r['sha256'], r['slug']
    dst = os.path.join(root, 'sprites', r['slug'] + '.png')
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copyfile(src, dst); total += os.path.getsize(dst)
    tags = [t for t in r['tags'] if t not in ('.png', 'pixelart', 'pixel', r['style_pack'])]
    items.append({'id': r['id'], 'slug': r['slug'], 'style': r['style_pack'], 'cat': r['category'], 'sub': r['subcategory'],
                  'subject': r['subject'], 'tags': ' '.join(tags), 'desc': r['description'], 'w': r['width'], 'h': r['height'],
                  'alpha': bool(r['has_alpha']), 'tile': bool(r['tileable']), 'pivot': r.get('pivot'), 'sha': r['sha256'][:12]})
print(len(items), 'sprites', round(total / 1e6, 2), 'MB')

# 2) the 23 style packs: real counts + one scaled preview each
os.makedirs(os.path.join(root, 'img', 'packs'), exist_ok=True)
packs = []
for st, n in sorted(styles.items(), key=lambda kv: -kv[1]):
    cand = [r for r in ok if r['style_pack'] == st and r['category'] == 'characters' and r['subject'] == 'ranger']
    cand = cand or [r for r in ok if r['style_pack'] == st and r['category'] == 'characters']
    r = sorted(cand, key=lambda r: r['slug'])[0]
    im = Image.open(os.path.join(a.library, r['path'])).convert('RGBA')
    px = st in ('pixel_32', 'pixel_16bit', 'retro_8bit', 'monochrome_1bit')
    sz = (im.width * (128 // im.height or 1), im.height * (128 // im.height or 1)) if px and im.height <= 96 else (round(im.width * 128 / im.height), 128)
    im = im.resize(sz, Image.NEAREST if px else Image.LANCZOS)
    im.save(os.path.join(root, 'img', 'packs', st + '.webp'), 'WEBP', quality=82, lossless=px)
    packs.append({'name': st, 'n': n, 'sample': r['slug'], 'pixel': px, 'w': sz[0], 'h': sz[1]})

json.dump({'total_ok': len(ok), 'rows': len(rows), 'packs': packs, 'items': items}, open(os.path.join(root, 'data', 'catalog.json'), 'w'), separators=(',', ':'))
print(len(packs), 'packs; total_ok', len(ok))
