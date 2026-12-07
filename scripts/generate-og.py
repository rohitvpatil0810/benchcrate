"""Generate public/og-image.png (1200x630) for Open Graph/Twitter cards.
Run manually if branding changes: python3 scripts/generate-og.py
"""
from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 630
img = Image.new("RGB", (W, H), (9, 9, 11))  # zinc-950
d = ImageDraw.Draw(img)

# Segmented B logo mark, scaled from the 32x32 viewBox (x6,x21.5 bars etc.)
rects = [
    (6, 4, 11, 28),
    (11, 4, 26, 8.5),
    (21, 8.5, 26, 23.5),
    (11, 13.75, 26, 18.25),
    (11, 23.5, 26, 28),
]
scale, ox, oy = 9, 90, 175
for x0, y0, x1, y1 in rects:
    d.rounded_rectangle([ox + x0 * scale, oy + y0 * scale, ox + x1 * scale, oy + y1 * scale], radius=8, fill=(250, 250, 250))

bold = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
reg = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
d.text((390, 215), "Benchcrate", font=ImageFont.truetype(bold, 96), fill=(250, 250, 250))
d.text((395, 330), "Free local-first developer tools", font=ImageFont.truetype(reg, 40), fill=(212, 212, 216))
d.text((95, 510), "JSON · API · Encoding · Crypto · SQL · CSV · Cron · Time · Logs", font=ImageFont.truetype(reg, 27), fill=(161, 161, 170))
d.text((95, 550), "Runs in your browser — no accounts, no uploads.", font=ImageFont.truetype(reg, 27), fill=(161, 161, 170))

img.save("public/og-image.png")
print("wrote public/og-image.png")
