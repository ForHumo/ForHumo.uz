"""python scripts/zayler-cars/cut.py <id> : <id>.render.png -> public/zayler/cars/<id>.webp va <id>-s.webp (pip install rembg)."""
import sys
from PIL import Image
from rembg import new_session, remove

i = sys.argv[1]
im = remove(Image.open(f"{i}.render.png").convert("RGB"), session=new_session("isnet-general-use"))
# Xira soya qoldig'i ketadi, chet silliq qoladi.
a = im.getchannel("A").point(lambda v: 0 if v < 70 else min(255, round((v - 70) * 255 / 170)))
im.putalpha(a)
im = im.crop(a.point(lambda v: 255 if v > 90 else 0).getbbox())
for suffix, box, q in (("", (860, 560), 84), ("-s", (300, 196), 80)):
    t = im.copy()
    t.thumbnail(box, Image.LANCZOS)
    t.save(f"public/zayler/cars/{i}{suffix}.webp", quality=q, method=6)
print("cars.ts uchun ratio:", round(im.width / im.height, 3))
