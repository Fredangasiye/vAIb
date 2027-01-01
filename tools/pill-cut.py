# Cuts tools/pill.py's two pictures (/tmp/pill/red.png, blue.png at scale 1.1) into public/door/pill-*.webp:
# adds the light that follows the capsule's outline and feathers the edges.
from PIL import Image, ImageFilter
import numpy as np
for k, lit in (('red', (255, 52, 44)), ('blue', (40, 112, 255))):
    im = Image.open(f'/tmp/pill/{k}.png'); a = np.array(im).astype(float)/255
    solid = im.getchannel('A').point(lambda v: 255*(v >= 250))
    soft = lambda r: np.array(solid.filter(ImageFilter.GaussianBlur(r))).astype(float)/255
    g = np.clip(soft(20)*.5 + soft(52)*.55, 0, .8)[..., None]
    A = a[..., 3:]; out = A + g*(1-A); rgb = (a[..., :3]*A + np.array(lit)/255*g*(1-A))/np.maximum(out, 1e-4)
    b = np.dstack([rgb, out])[120:866, 105:1265]; h, w = b.shape[:2]
    y, x = np.mgrid[0:h, 0:w]; e = np.clip(np.minimum(np.minimum(x, w-1-x), np.minimum(y, h-1-y))/85, 0, 1); b[..., 3] = np.where(b[..., 3] > .985, b[..., 3], b[..., 3]*e*e*(3-2*e))
    Image.fromarray((np.clip(b, 0, 1)*255+.5).astype('uint8')).save(f'public/door/pill-{k}.webp', quality=90, alpha_quality=92, method=6); print(k, w, h)
