"""Compose scenes from assetrizz riggable characters, accessories and scene backgrounds.

Run from the sparse clone root (the folder that holds assets/ and gallery/):
    python make_scenes.py <out_dir>
Needs Pillow and NumPy. Every input is a file from the released repo.
"""
import os
import sys

sys.path.insert(0, os.path.join("assets", "_rig_shared"))
from PIL import Image, ImageDraw, ImageFilter  # noqa: E402
from rig import Rig  # noqa: E402

OUT = sys.argv[1] if len(sys.argv) > 1 else "scenes"
os.makedirs(OUT, exist_ok=True)

CHARS = "gallery/assets/characters"
ACC = os.path.abspath("gallery/assets/accessories")
BG = "assets/hand_painted_fantasy/backgrounds/scene"
W, H = 1280, 720

RIGS = {}


def rig(cid):
    if cid not in RIGS:
        RIGS[cid] = Rig(os.path.join(CHARS, cid))
    return RIGS[cid]


def acc(name, socket, scale=0.9, offset=(0, 0)):
    path = os.path.join(ACC, name)
    if not os.path.exists(path):
        raise SystemExit(f"missing accessory: {name}")
    return {"path": path, "socket": socket, "scale": scale, "offset": list(offset)}


def character(cid, anim, t, accessories=()):
    frame, _ = rig(cid).render(anim, t, size=(720, 1080), extra_accessories=list(accessories))
    bbox = frame.getbbox()  # bounding box of the non-transparent pixels
    return frame.crop(bbox)


def shadow(canvas, cx, feet_y, w):
    layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.ellipse([cx - w / 2, feet_y - w * 0.06, cx + w / 2, feet_y + w * 0.06], fill=(0, 0, 0, 120))
    layer = layer.filter(ImageFilter.GaussianBlur(6))
    canvas.alpha_composite(layer)


def place(canvas, sprite, cx, feet_y, height, flip=False):
    if flip:
        from PIL import ImageOps
        sprite = ImageOps.mirror(sprite)
    h = height
    w = round(sprite.width * h / sprite.height)
    sprite = sprite.resize((w, h), Image.LANCZOS)
    shadow(canvas, cx, feet_y, w * 0.9)
    canvas.alpha_composite(sprite, (round(cx - w / 2), round(feet_y - h)))


def background(name):
    bg = Image.open(os.path.join(BG, f"{name}.png")).convert("RGBA")
    if bg.size != (W, H):
        bg = bg.resize((W, H), Image.LANCZOS)
    return bg


def save(canvas, name):
    path = os.path.join(OUT, name + ".png")
    canvas.convert("RGB").save(path, optimize=True)
    print("wrote", path)


BUTLER = "rigchar_2001_tall_robot_service_butler"
WORKWEAR = "rigchar_001_average_workwear"
MOTH = "rigchar_2101_plussize_monster_mothman"
FAE = "rigchar_2301_plussize_fantasy_fae"
CYCLOPS = "rigchar_2202_petite_alien_cyclops"

SCENES = [
    ("01_village_welcome", "village_street_wide", [
        dict(cid=BUTLER, anim="wave", t=0.45, cx=340, feet=640, h=560,
             acc=[acc("aviator_sunglasses_eyes.webp", "eyes", 0.72)]),
        dict(cid=WORKWEAR, anim="speaking", t=0.2, cx=930, feet=650, h=540,
             acc=[acc("backwards_cap_head_top.webp", "head_top", 0.95, (0, -10))]),
    ]),
    ("02_tavern_night", "tavern_interior_wide", [
        dict(cid=WORKWEAR, anim="typing", t=0.3, cx=420, feet=660, h=520),
        dict(cid=FAE, anim="idle", t=0.6, cx=880, feet=660, h=540,
             acc=[acc("chef_toque_head_top.webp", "head_top", 0.9, (0, -8))]),
    ]),
    ("03_forest_meeting", "forest_clearing_wide", [
        dict(cid=FAE, anim="idle", t=0.1, cx=250, feet=650, h=520),
        dict(cid=CYCLOPS, anim="wave", t=0.45, cx=640, feet=640, h=560,
             acc=[acc("brass_goggles_eyes.webp", "eyes", 0.8)]),
        dict(cid=MOTH, anim="speaking", t=0.4, cx=1030, feet=650, h=540, flip=True),
    ]),
    ("04_sci_fi_corridor", "sci_fi_corridor_wide", [
        dict(cid=BUTLER, anim="walk", t=0.25, cx=360, feet=650, h=540),
        dict(cid=CYCLOPS, anim="typing", t=0.5, cx=920, feet=650, h=520,
             acc=[acc("cyber_visor_eyes.webp", "eyes", 0.8)], flip=True),
    ]),
    ("05_night_camp", "night_camp_wide", [
        dict(cid=MOTH, anim="idle", t=0.35, cx=400, feet=660, h=540),
        dict(cid=WORKWEAR, anim="speaking", t=0.7, cx=880, feet=660, h=520),
    ]),
    ("06_volcanic_line_up", "volcanic_plain_wide", [
        dict(cid=MOTH, anim="idle", t=0.2, cx=190, feet=600, h=380),
        dict(cid=FAE, anim="wave", t=0.5, cx=460, feet=620, h=400),
        dict(cid=CYCLOPS, anim="idle", t=0.8, cx=780, feet=610, h=400),
        dict(cid=BUTLER, anim="idle", t=0.1, cx=1090, feet=600, h=400),
    ]),
]

if __name__ == "__main__":
    for name, bg_name, actors in SCENES:
        canvas = background(bg_name)
        for a in actors:
            sprite = character(a["cid"], a["anim"], a["t"], a.get("acc", ()))
            place(canvas, sprite, a["cx"], a["feet"], a["h"], flip=a.get("flip", False))
        save(canvas, name)
