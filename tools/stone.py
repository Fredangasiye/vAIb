# Makes the tileable stone colour and roughness maps in public/assets.
import numpy as np
from PIL import Image
N = 1024
rng = np.random.default_rng(11)
fx = np.fft.fftfreq(N)[:, None]; fy = np.fft.fftfreq(N)[None, :]
f = np.sqrt(fx**2 + fy**2); f[0, 0] = 1
def fractal(beta, lo=0, hi=1e9, seed=None):
    r = np.random.default_rng(seed)
    w = r.normal(size=(N, N))
    F = np.fft.fft2(w) / f**beta
    F[(f*N < lo) | (f*N > hi)] = 0
    n = np.real(np.fft.ifft2(F))
    n -= n.mean(); n /= n.std()
    return n
big = fractal(1.6, 1, 64, 1)
mid = fractal(1.2, 4, 200, 2)
fine = fractal(0.6, 60, 2000, 3)
spk = fractal(0.2, 200, 2000, 4)
lich = fractal(1.8, 2, 40, 5)
base = np.array([0.63, 0.61, 0.575])
col = np.ones((N, N, 3)) * base
col *= (1 + 0.10*big + 0.06*mid + 0.05*fine)[..., None]
# warm and cool mottling
col[..., 0] *= 1 + 0.015*mid; col[..., 2] *= 1 - 0.03*big
# dark mineral speckles and pale grains
d = np.clip((spk - 2.0) * 0.5, 0, 1); col *= (1 - 0.55*d)[..., None]
p = np.clip((spk + 2.3) * -0.6, 0, 1); col += 0.12*p[..., None]
# lichen and grime patches
lm = np.clip((lich - 1.1) * 1.4, 0, 1) * np.clip(0.6 + 0.4*fine, 0, 1)
col = col*(1-lm[..., None]*0.5) + np.array([0.56, 0.58, 0.47])*lm[..., None]*0.32
gm = np.clip((big + 0.3*mid - 0.8) * 0.8, 0, 1)
col *= (1 - 0.28*gm)[..., None]
col = np.clip(col, 0, 1)
Image.fromarray((col**(1/1.0)*255).astype(np.uint8)).save('public/assets/stone_c.jpg', quality=88)
rough = np.clip(0.80 + 0.08*mid - 0.12*d + 0.1*lm - 0.05*gm, 0.4, 1)
Image.fromarray((rough*255).astype(np.uint8)).convert('RGB').save('public/assets/stone_r.jpg', quality=88)
print('ok')
