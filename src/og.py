"""OG image + touch icon for The Truck: our own truck under an awning. No brand's truck, logo or character is copied."""
import os, sys, math
from PIL import Image, ImageDraw, ImageFont
H = os.path.dirname(os.path.abspath(__file__))
OUT = os.environ.get("TRUCK_OUT", "/home/claude/truck")
S = 2
T = lambda n, s: ImageFont.truetype(f"{H}/ttf/{n}.ttf", s * S)
SH = "shrikhand-latin-400-normal"
CR, CH, MI, INK, PINK, YE = (255, 250, 240), (214, 31, 73), (56, 183, 154), (43, 20, 32), (255, 143, 163), (255, 215, 106)
im = Image.new("RGB", (1200 * S, 630 * S), (143, 212, 214)); d = ImageDraw.Draw(im)
for y in range(630 * S):
    p = min(1, y / (500 * S)); d.line([0, y, 1200 * S, y], fill=tuple(int(a + (b - a) * p) for a, b in zip((143, 212, 214), (255, 240, 201))))
R = lambda *v: [q * S for q in v]
d.rectangle(R(0, 516, 1200, 630), fill=(111, 106, 114)); d.rectangle(R(0, 504, 1200, 518), fill=(217, 204, 182))
for k in range(10): d.rectangle(R(30 + k * 124, 588, 92 + k * 124, 594), fill=(255, 224, 138))
for k in range(26):
    c = CH if k % 2 == 0 else (255, 246, 230); d.rectangle(R(k * 48, 0, k * 48 + 48, 26), fill=c); d.pieslice(R(k * 48, 2, k * 48 + 48, 50), 0, 180, fill=c)
def truck(d, cx, by, k):
    X = lambda x: (cx + x * k) * S; Y = lambda y: (by + y * k) * S
    B = lambda a, b, c, e: [X(a), Y(b), X(c), Y(e)]
    O = lambda x, y, r: B(x - r, y - r, x + r, y + r)
    d.ellipse(B(-130, -6, 130, 13), fill=(80, 74, 84))
    d.rounded_rectangle(B(-118, -132, 56, -20), 12 * k * S, fill=CR)
    d.polygon([X(48), Y(-112), X(84), Y(-112), X(97), Y(-104), X(112), Y(-62), X(122), Y(-46), X(122), Y(-20), X(48), Y(-20)], fill=CR)
    d.polygon([X(66), Y(-100), X(84), Y(-100), X(98), Y(-66), X(66), Y(-66)], fill=(159, 211, 214))
    d.rectangle(B(-118, -48, 122, -34), fill=CH); d.rectangle(B(-118, -32, 122, -27), fill=MI)
    d.rounded_rectangle(B(-84, -104, -10, -62), 4 * k * S, fill=(59, 26, 42)); d.ellipse(O(-42, -82, 9), fill=(232, 180, 140)); d.rectangle(B(-55, -73, -29, -61), fill=CR); d.rectangle(B(-51, -97, -33, -89), fill=CR)
    for i in range(6):
        c = CH if i % 2 == 0 else (255, 246, 230); d.rectangle(B(-92 + i * 15, -118, -77 + i * 15, -104), fill=c); d.pieslice(O(-84.5 + i * 15, -104, 7.5), 0, 180, fill=c)
    d.rectangle(B(-90, -62, -4, -57), fill=(201, 183, 156))
    for c, x in ((PINK, 6), ((139, 230, 205), 22), (YE, 38)): d.rounded_rectangle(B(x, -104, x + 11, -80), 5 * k * S, fill=c); d.rectangle(B(x + 4, -80, x + 7, -71), fill=(201, 154, 98))
    d.polygon([X(-78), Y(-176), X(-46), Y(-176), X(-62), Y(-132)], fill=(226, 160, 74)); d.ellipse(O(-62, -186, 20), fill=(255, 246, 230)); d.ellipse(O(-62, -200, 14), fill=(255, 179, 192)); d.ellipse(O(-62, -216, 5), fill=CH)
    d.rectangle(B(16, -140, 22, -131), fill=(141, 148, 156)); d.polygon([X(8), Y(-152), X(26), Y(-150), X(44), Y(-160), X(44), Y(-132), X(26), Y(-142), X(8), Y(-140)], fill=(141, 148, 156))
    for r in (20, 34, 48): d.arc(O(46, -146, r), -34, 34, fill=CH, width=int(4 * k * S))
    d.ellipse(O(117, -52, 5), fill=YE)
    for wx in (-74, 78): d.ellipse(O(wx, -18, 21), fill=(36, 16, 24)); d.ellipse(O(wx, -18, 11), fill=CR); d.ellipse(O(wx, -18, 4), fill=CH)
truck(d, 880, 566, 1.9)
n_src = sys.argv[1] if len(sys.argv) > 1 else ""
mono = T("ibm-plex-mono-latin-600-normal", 22)
d.text(R(60, 92), "COLD.FYI DEEP DIVE NO. 31", font=mono, fill=INK)
d.text(R(54, 136), "The", font=T(SH, 138), fill=INK); d.text(R(52, 282), "Truck", font=T(SH, 158), fill=(184, 21, 58))
d.text(R(60, 548), "TRUCK.COLD.FYI" + (f"  -  {n_src} SOURCES" if n_src else ""), font=mono, fill=CR)
im.resize((1200, 630), Image.LANCZOS).save(f"{OUT}/og.png")
ic = Image.new("RGB", (720, 720), (184, 21, 58)); q = ImageDraw.Draw(ic)
q.polygon([230, 350, 490, 350, 360, 660], fill=(226, 160, 74)); q.ellipse([210, 130, 510, 420], fill=(255, 246, 230)); q.ellipse([262, 70, 458, 260], fill=(255, 179, 192)); q.ellipse([326, 30, 394, 98], fill=YE)
ic.resize((180, 180), Image.LANCZOS).save(f"{OUT}/apple-touch-icon.png")
print("og ok")
