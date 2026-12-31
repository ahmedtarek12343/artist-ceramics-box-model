"""The signs and posters that hang in the places of "Which Spider-Man Could Beat Doctor Doom?": our own words, our own drawings (Doom's head is a frame of our own card).
    python blender/doomspidey/vpics.py            writes blender/doomspidey/pics/*.jpg (vdress.py hangs them up)"""
import math
import os
import random

from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "pics")
F = lambda n, s: ImageFont.truetype(f"C:/Windows/Fonts/{n}.ttf", s)
IMP, SER, HAND = "impact", "georgiab", "comicbd"


def bust(h):
    p = os.path.join(OUT, "bust.png")
    if not os.path.exists(p):  # (cut once out of the card of "Finally.")
        im = Image.open(os.path.join(HERE, "..", "..", "out", "spidervsdoom", "cut", "fn1-doom", "card-0010.png"))
        im.crop((60, 0, 1120, 1240)).resize((530, 620), Image.LANCZOS).save(p)
    b = Image.open(p)
    return b.resize((int(b.width * h / b.height), h), Image.LANCZOS)


def paper(w, h, col, k=10, seed=1):
    """A sheet with a grain, a fold and dirty edges."""
    im = Image.new("RGB", (w, h), col)
    n = Image.effect_noise((w // 3, h // 3), 60).resize((w, h)).convert("L")
    im = Image.blend(im, Image.merge("RGB", (n,) * 3), 0.05 + k / 400)
    e = Image.new("L", (w, h), 0)
    ImageDraw.Draw(e).rectangle((w * .03, h * .02, w * .97, h * .98), fill=255)
    e = e.filter(ImageFilter.GaussianBlur(w * .03))
    return Image.composite(im, Image.blend(im, Image.new("RGB", (w, h), "#4A3422"), 0.35), e)


def fit(d, text, font, box, fill, **k):
    """One line, as big as its box (x0, y0, x1, y1) lets it be."""
    x0, y0, x1, y1 = box
    s = int((y1 - y0) * 1.25)
    while s > 8:
        l, t, r, b = d.textbbox((0, 0), text, font=F(font, s), stroke_width=k.get("stroke_width", 0))
        if r - l <= x1 - x0 and b - t <= y1 - y0:
            break
        s -= 2
    d.text(((x0 + x1) / 2 - (l + r) / 2, (y0 + y1) / 2 - (t + b) / 2), text, font=F(font, s), fill=fill, **k)


def web(d, cx, cy, r, col, w=4, n=10):
    A = [2 * math.pi * i / n + 0.2 for i in range(n)]
    for a in A:
        d.line((cx, cy, cx + r * math.cos(a), cy + r * math.sin(a)), fill=col, width=w)
    for q in (.28, .5, .74, .96):
        for a, b in zip(A, A[1:] + A[:1]):
            b = b if b > a else b + 2 * math.pi
            m = (a + b) / 2
            d.line([(cx + q * r * math.cos(a), cy + q * r * math.sin(a)), (cx + q * .82 * r * math.cos(m), cy + q * .82 * r * math.sin(m)), (cx + q * r * math.cos(b), cy + q * r * math.sin(b))], fill=col, width=w, joint="curve")


def save(im, name):
    im.convert("RGB").save(os.path.join(OUT, name + ".jpg"), quality=90)


def main():
    random.seed(3)
    os.makedirs(OUT, exist_ok=True)
    # on every lamp post: somebody misses his board
    im = paper(600, 800, "#F2E6C8")
    d = ImageDraw.Draw(im)
    fit(d, "LOST", IMP, (60, 40, 540, 230), "#C2381E")
    b = Image.new("RGBA", (420, 130), (0, 0, 0, 0))
    q = ImageDraw.Draw(b)
    q.ellipse((8, 22, 412, 108), fill="#AEB9CC", outline="#1C2030", width=9)
    q.ellipse((60, 36, 330, 62), fill="#F6FAFF")
    b = b.rotate(18, expand=True)
    im.paste(b, (92, 250), b)
    fit(d, "SURFBOARD. SILVER.", IMP, (50, 520, 550, 600), "#20222E")
    fit(d, "it was a present", HAND, (110, 620, 490, 680), "#20222E")
    for i in range(8):  # (the strips with the number: two are gone)
        if i not in (2, 5):
            d.rectangle((40 + i * 66, 706, 98 + i * 66, 792), fill="#E8DAB6", outline="#8A7656", width=3)
    save(im, "lost")
    # he runs for mayor
    im = paper(600, 800, "#12402C", 14)
    d = ImageDraw.Draw(im)
    for i in range(24):
        a = 2 * math.pi * i / 24
        d.polygon([(300, 380)] + [(300 + 900 * math.cos(a + t), 380 + 900 * math.sin(a + t)) for t in (0, math.pi / 24)], fill="#1C5C3C")
    b = bust(520)
    im.paste(b, (300 - b.width // 2, 170), b)
    d.rectangle((0, 636, 600, 800), fill="#0C1A18")
    fit(d, "VOTE DOOM", IMP, (30, 34, 570, 168), "#FFD56A", stroke_width=5, stroke_fill="#0C1A18")
    fit(d, "OR ELSE", IMP, (120, 660, 480, 776), "#FFFFFF")
    save(im, "vote")
    # the best man for every month
    for n, w in enumerate(("JANUARY", "FEBRUARY", "MARCH", "ALSO APRIL")):
        im = paper(480, 600, ("#8C2F3A", "#2F4C8C", "#7A5A1E", "#4E3A78")[n], 6)
        b = bust(400)
        im.paste(b, (240 - b.width // 2, 108), b)
        d = ImageDraw.Draw(im)
        d.rectangle((0, 0, 480, 100), fill="#F6E8C6")
        fit(d, "BEST WORKER", IMP, (30, 16, 450, 86), "#20222E")
        d.rectangle((0, 500, 480, 600), fill="#F6E8C6")
        fit(d, w, IMP, (30, 516, 450, 586), "#B8331E")
        save(im, f"month{n}")
    # his safety record
    im = paper(1000, 620, "#F3F0E4", 8)
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 1000, 150), fill="#1C7A46")
    fit(d, "SAFETY FIRST", IMP, (60, 22, 940, 130), "#FFFFFF")
    fit(d, "DAYS SINCE", IMP, (50, 190, 560, 330), "#20222E")
    fit(d, "THE LAST", IMP, (50, 335, 560, 455), "#20222E")
    fit(d, "EXPLOSION", IMP, (50, 460, 560, 590), "#B8331E")
    d.rounded_rectangle((610, 190, 950, 590), 24, fill="#14161E", outline="#8A8C96", width=10)
    fit(d, "0", IMP, (680, 215, 880, 565), "#FF5A2E")
    save(im, "days")
    # the plan
    im = paper(1200, 860, "#22372F", 26)
    im = Image.blend(im, Image.effect_noise((1200, 860), 90).filter(ImageFilter.GaussianBlur(22)).convert("RGB"), 0.16)
    d = ImageDraw.Draw(im)
    ch = "#F2F4EA"
    fit(d, "THE PLAN", HAND, (60, 40, 620, 170), "#FFE48A")
    for i, (t, on) in enumerate((("1. steal powers", 1), ("2. beat spider", 0), ("3. soup", 1))):
        y = 220 + 190 * i
        d.text((70, y), t, font=F(HAND, 92), fill=ch)
        if on:
            d.line([(20, y + 60), (44, y + 92), (74, y + 10)], fill="#8CFF9A", width=12)
    d.ellipse((880, 170, 1060, 370), outline=ch, width=10)  # (his drawing of the spider: a stick man with big eyes)
    for s in (-1, 1):
        d.polygon([(970 + s * 14, 270), (970 + s * 66, 236), (970 + s * 60, 300)], outline=ch, width=8)
        d.line([(970, 470), (970 + s * 120, 420)], fill=ch, width=10)
        d.line([(970, 600), (970 + s * 80, 760)], fill=ch, width=10)
    d.line([(970, 370), (970, 600)], fill=ch, width=10)
    d.line([(830, 150), (1110, 780)], fill="#FF7A5A", width=16)
    d.line([(1110, 150), (830, 780)], fill="#FF7A5A", width=16)
    save(im, "plan")
    # himself, in oil
    im = paper(700, 900, "#3A1822", 18)
    b = bust(800)
    im.paste(b, (350 - b.width // 2, 110), b)
    save(im, "portrait")
    # the long flags beside his windows
    im = Image.new("RGB", (400, 1400), "#0F4A2E")
    d = ImageDraw.Draw(im)
    d.rectangle((26, 0, 40, 1400), fill="#D8A83A"), d.rectangle((360, 0, 374, 1400), fill="#D8A83A")
    d.polygon([(110, 520), (110, 380), (155, 450), (200, 350), (245, 450), (290, 380), (290, 520)], fill="#E8BC50")
    d.rounded_rectangle((110, 545, 290, 820), 70, fill="#E8BC50")
    for s in (-1, 1):
        d.polygon([(200 + s * 14, 660), (200 + s * 76, 630), (200 + s * 70, 678), (200 + s * 24, 688)], fill="#0F4A2E")
    for i in range(5):
        d.rectangle((150 + 22 * i, 740, 162 + 22 * i, 786), fill="#0F4A2E")
    save(im, "flag")
    # what the street sells
    im = Image.new("RGB", (1000, 420), "#F6D25A")
    d = ImageDraw.Draw(im)
    fit(d, "HOT DOGS", IMP, (40, 24, 960, 270), "#B8331E", stroke_width=6, stroke_fill="#FFF4D0")
    d.rectangle((0, 296, 1000, 420), fill="#20222E")
    fit(d, "DOOM PAYS DOUBLE", IMP, (60, 312, 940, 404), "#FFFFFF")
    save(im, "hotdogs")
    im = Image.new("RGB", (900, 560), "#0C1030")
    d = ImageDraw.Draw(im)
    web(d, 450, 250, 420, "#2C4CA8", 5, 14)
    fit(d, "WEB", IMP, (210, 40, 690, 300), "#FF6AA8", stroke_width=5, stroke_fill="#FFE2F0")
    fit(d, "DESIGN", IMP, (120, 320, 780, 520), "#7ADFFF", stroke_width=5, stroke_fill="#EAFBFF")
    save(im, "webdesign")
    im = Image.new("RGB", (900, 560), "#2B1C4A")
    d = ImageDraw.Draw(im)
    fit(d, "CAPES", IMP, (90, 40, 810, 280), "#FFD56A")
    fit(d, "WASHED & IRONED", IMP, (60, 310, 840, 420), "#FFFFFF")
    fit(d, "no tights", HAND, (260, 440, 640, 520), "#FFA24E")
    save(im, "capes")
    # this morning's paper
    im = paper(600, 780, "#E9E4D6", 10)
    d = ImageDraw.Draw(im)
    fit(d, "THE DAILY", SER, (40, 24, 560, 100), "#1C1C22")
    d.line((40, 112, 560, 112), fill="#1C1C22", width=5)
    fit(d, "DOOM FALLS OVER", IMP, (40, 126, 560, 230), "#1C1C22")
    fit(d, "“I MEANT TO DO THAT”", IMP, (40, 240, 560, 310), "#1C1C22")
    b = bust(260).convert("LA").convert("RGBA").rotate(100, expand=True)
    d.rectangle((40, 330, 380, 600), fill="#B9B4A6")
    im.paste(b, (56, 350), b)
    for i in range(30):
        x0, x1, y = (400, 560, 336 + 15 * i) if i < 18 else (40, 560, 620 + 13 * (i - 18))
        if y < 770:
            d.line((x0, y, x1 - random.randint(0, 40), y), fill="#77736A", width=5)
    save(im, "news")
    im = Image.new("RGB", (700, 380), "#FFC93A")
    d = ImageDraw.Draw(im)
    for i in range(-2, 14):
        d.polygon([(i * 70, 0), (i * 70 + 35, 0), (i * 70 + 5, 46), (i * 70 - 30, 46)], fill="#17171E")
    fit(d, "DO NOT PULL", IMP, (30, 70, 670, 240), "#17171E")
    fit(d, "(yes, you, Victor)", HAND, (90, 262, 610, 340), "#B8331E")
    save(im, "nopull")


if __name__ == "__main__":
    main()
    L = sorted(f for f in os.listdir(OUT) if f.endswith(".jpg"))
    s = Image.new("RGB", (5 * 300, 3 * 320), "#777")
    for i, f in enumerate(L):
        q = Image.open(os.path.join(OUT, f))
        q.thumbnail((290, 310))
        s.paste(q, (i % 5 * 300 + 5, i // 5 * 320 + 5))
    s.save(os.path.join(os.environ.get("TEMP", "."), "vpics.jpg"), quality=88)
    print(len(L), "pictures")
