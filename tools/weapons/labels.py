"""Stickers, LCD and PCB art for the crafted weapons (python3 with Pillow): media/weapons_work/labels/*.png. All names are made up."""
import os, random, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'media', 'weapons_work', 'labels')
os.makedirs(OUT, exist_ok=True)
SF = '/System/Library/Fonts/Supplemental/'
F = lambda n, s: ImageFont.truetype(SF + n, s)
IMP, ARB, AR, MARK, COUR = 'Impact.ttf', 'Arial Bold.ttf', 'Arial.ttf', 'Bradley Hand Bold.ttf', 'Courier New Bold.ttf'
random.seed(4)


def wear(im, amt=0.5):
    """Scuffs: holes in the alpha channel."""
    w, h = im.size
    m = Image.new('L', im.size, 255)
    d = ImageDraw.Draw(m)
    for _ in range(int(w * h / 900 * amt)):
        x, y, r = random.random() * w, random.random() * h, random.random() ** 3 * 7
        d.ellipse([x - r * 2, y - r, x + r * 2, y + r], fill=random.randint(0, 120))
    for _ in range(int(w / 12 * amt)):
        x, y = random.random() * w, random.random() * h
        a = random.uniform(-0.5, 0.5)
        l = random.uniform(10, 90)
        d.line([x, y, x + l * math.cos(a), y + l * math.sin(a)], fill=40, width=random.randint(1, 3))
    a = im.getchannel('A')
    im.putalpha(Image.composite(a, Image.new('L', im.size, 0), m.filter(ImageFilter.GaussianBlur(0.7))))
    return im


def bat_face():          # 780 x 220, along the blade
    im = Image.new('RGBA', (900, 260), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.polygon([(0, 30), (860, 30), (900, 130), (860, 230), (0, 230)], fill=(196, 24, 28, 255))
    d.polygon([(0, 150), (875, 150), (846, 230), (0, 230)], fill=(244, 190, 24, 255))
    d.polygon([(0, 30), (120, 30), (40, 230), (0, 230)], fill=(24, 24, 28, 255))
    d.text((150, 18), 'NAMMA', font=F(IMP, 170), fill=(255, 255, 255, 255), stroke_width=7, stroke_fill=(24, 24, 28, 255))
    d.text((640, 52), 'GRADE 1', font=F(ARB, 44), fill=(255, 255, 255, 255))
    d.text((640, 168), 'ENGLISH WILLOW', font=F(ARB, 24), fill=(30, 24, 20, 255))
    wear(im, 1.0).save(OUT + '/bat_face.png')


def bat_pen():
    im = Image.new('RGBA', (700, 200), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.text((10, 6), 'HOSTEL XI', font=F(MARK, 92), fill=(20, 26, 70, 235))
    d.text((60, 104), 'do NOT borrow', font=F(MARK, 70), fill=(20, 26, 70, 225))
    im.filter(ImageFilter.GaussianBlur(0.8)).save(OUT + '/bat_pen.png')


def tape_label(name, lines, size=(640, 200), fg=(24, 26, 60, 255), bg=(226, 214, 176, 255), font=MARK, fs=84):
    im = Image.new('RGBA', size, bg)
    d = ImageDraw.Draw(im)
    y = 8
    for t in lines:
        d.text((18, y), t, font=F(font, fs), fill=fg)
        y += int(fs * 1.02)
    im.save(OUT + f'/{name}.png')


def danger():
    im = Image.new('RGBA', (512, 256), (246, 196, 20, 255))
    d = ImageDraw.Draw(im)
    d.rectangle([8, 8, 503, 247], outline=(20, 20, 20, 255), width=10)
    d.polygon([(38, 212), (128, 40), (218, 212)], outline=(20, 20, 20, 255), width=12)
    d.polygon([(132, 80), (98, 146), (124, 146), (112, 196), (158, 126), (130, 126), (146, 80)], fill=(20, 20, 20, 255))
    d.text((240, 34), 'DANGER', font=F(IMP, 74), fill=(170, 16, 12, 255))
    d.text((240, 124), '400 V DC', font=F(ARB, 54), fill=(20, 20, 20, 255))
    d.text((240, 190), 'ask Kiran first', font=F(MARK, 40), fill=(20, 26, 80, 255))
    im.save(OUT + '/danger.png')


def cap_sleeve():        # around a capacitor: stripe + rating
    im = Image.new('RGBA', (512, 256), (22, 30, 58, 255))
    d = ImageDraw.Draw(im)
    d.rectangle([396, 0, 470, 256], fill=(176, 184, 196, 255))
    for y in range(18, 250, 46):
        d.rectangle([418, y, 448, y + 9], fill=(22, 30, 58, 255))
    d.text((40, 40), '450V', font=F(ARB, 76), fill=(206, 212, 220, 255))
    d.text((40, 136), '1000uF', font=F(ARB, 60), fill=(206, 212, 220, 255))
    im.save(OUT + '/cap.png')


def lcd():
    im = Image.new('RGBA', (256, 96), (20, 64, 190, 255))
    d = ImageDraw.Draw(im)
    f = F(COUR, 30)
    d.text((10, 12), 'ARC 14.2kV OK', font=f, fill=(226, 244, 255, 255))
    d.text((10, 50), 'VIVA: PENDING', font=f, fill=(226, 244, 255, 255))
    im.save(OUT + '/lcd.png')


def pcb(name, size=(512, 384), base=(16, 74, 44), chips=7, seed=3, title='FYP-47 REV C'):
    rnd = random.Random(seed)
    im = Image.new('RGBA', size, base + (255,))
    d = ImageDraw.Draw(im)
    w, h = size
    tr = tuple(int(c * 1.45 + 10) for c in base)
    for _ in range(60):
        x, y = rnd.randrange(0, w, 12), rnd.randrange(0, h, 12)
        for _ in range(4):
            if rnd.random() < 0.5:
                nx, ny = x + rnd.choice([-1, 1]) * rnd.randrange(12, 120, 12), y
            else:
                nx, ny = x, y + rnd.choice([-1, 1]) * rnd.randrange(12, 90, 12)
            d.line([x, y, nx, ny], fill=tr + (255,), width=4)
            x, y = nx, ny
        d.ellipse([x - 6, y - 6, x + 6, y + 6], fill=(206, 190, 120, 255))
        d.ellipse([x - 2, y - 2, x + 2, y + 2], fill=(20, 20, 20, 255))
    for _ in range(chips):
        cw, ch = rnd.choice([(80, 60), (110, 50), (60, 60), (130, 44)])
        x, y = rnd.randrange(20, w - cw - 20), rnd.randrange(40, h - ch - 20)
        for k in range(x + 6, x + cw - 6, 12):
            d.rectangle([k, y - 7, k + 5, y + ch + 7], fill=(196, 198, 200, 255))
        d.rectangle([x, y, x + cw, y + ch], fill=(24, 24, 26, 255))
        d.text((x + 6, y + ch / 2 - 8), rnd.choice(['ATM328', 'IR2110', 'LM317', '74HC', 'NE555']), font=F(ARB, 15), fill=(150, 150, 150, 255))
    for _ in range(34):
        x, y = rnd.randrange(8, w - 22), rnd.randrange(30, h - 14)
        c = rnd.choice([(196, 160, 96), (30, 30, 30), (210, 210, 210), (120, 40, 30)])
        d.rectangle([x, y, x + 16, y + 9], fill=(200, 200, 204, 255))
        d.rectangle([x + 4, y, x + 12, y + 9], fill=c + (255,))
    d.text((12, 6), title, font=F(ARB, 24), fill=(232, 236, 232, 255))
    im.save(OUT + f'/{name}.png')


def servo():
    im = Image.new('RGBA', (400, 360), (28, 28, 32, 255))
    d = ImageDraw.Draw(im)
    d.rectangle([20, 60, 380, 300], fill=(210, 212, 216, 255))
    d.rectangle([20, 60, 380, 140], fill=(180, 24, 20, 255))
    d.text((36, 66), 'TORQUE', font=F(ARB, 62), fill=(255, 255, 255, 255))
    d.text((36, 160), 'MG-996', font=F(ARB, 56), fill=(20, 20, 24, 255))
    d.text((36, 232), 'metal gear', font=F(AR, 40), fill=(20, 20, 24, 255))
    im.save(OUT + '/servo.png')


def bottle():
    im = Image.new('RGBA', (640, 300), (232, 222, 190, 255))
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 640, 26], fill=(150, 28, 24, 255))
    d.rectangle([0, 274, 640, 300], fill=(150, 28, 24, 255))
    d.text((60, 40), 'NILGIRI', font=F(IMP, 120), fill=(150, 28, 24, 255))
    d.text((64, 182), 'SODA & TONIC CO.', font=F(ARB, 44), fill=(40, 34, 28, 255))
    d.text((64, 236), 'returnable bottle', font=F(AR, 26), fill=(40, 34, 28, 255))
    wear(im, 0.6).save(OUT + '/bottle.png')


bat_face(); bat_pen(); danger(); cap_sleeve(); lcd(); servo(); bottle()
tape_label('fyp', ['FINAL YEAR PROJECT', 'do not switch on !!'], size=(820, 190), fs=78)
tape_label('robo', ['ROBOTICS CLUB', 'bolt 3 is bent'], size=(640, 190), fs=78)
pcb('pcb1'); pcb('pcb2', (360, 200), (20, 52, 110), 3, 9, 'NANO')
print(sorted(os.listdir(OUT)))
