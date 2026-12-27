"""PNG fra bake.js -> webp med alfa."""
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGBA'); im.save(sys.argv[2], quality=82, alpha_quality=85, method=6)
bg = Image.new('RGBA', im.size, (120, 135, 165, 255)); bg.alpha_composite(im)
if len(sys.argv) > 3: bg.crop((0, 0, 1024, 1280)).save(sys.argv[3])
