import * as THREE from 'three';

export function canvasTex(w, h, draw, { repeat = null, srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

// Seeded random so the set looks the same on every visit.
export function rng(seed = 7) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// The painted backdrop: a dusk sky with a Joburg skyline, like a film set's cyclorama.
export function backdropTex() {
  return canvasTex(2048, 1024, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#05071a');
    sky.addColorStop(0.32, '#1b1a45');
    sky.addColorStop(0.55, '#55306b');
    sky.addColorStop(0.72, '#b4506a');
    sky.addColorStop(0.84, '#f08a5a');
    sky.addColorStop(0.95, '#ffc58a');
    sky.addColorStop(1, '#ffd9a8');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    // sun glow, low on the left
    const sun = g.createRadialGradient(w * 0.2, h * 0.9, 0, w * 0.2, h * 0.9, h * 0.6);
    sun.addColorStop(0, 'rgba(255,230,180,0.95)');
    sun.addColorStop(0.08, 'rgba(255,190,120,0.6)');
    sun.addColorStop(1, 'rgba(255,140,90,0)');
    g.fillStyle = sun;
    g.fillRect(0, 0, w, h);
    // stars
    const r = rng(3);
    for (let i = 0; i < 260; i++) {
      const y = r() * h * 0.45;
      g.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.6 * (1 - y / (h * 0.45))})`;
      const s = r() < 0.08 ? 2.2 : 1.2;
      g.fillRect(r() * w, y, s, s);
    }
    // far skyline silhouette (Ponte, Carlton Centre and friends, simplified)
    const base = h * 0.97;
    g.fillStyle = 'rgba(40,22,50,0.55)';
    const r2 = rng(11);
    let x = 0;
    while (x < w) {
      const bw = 20 + r2() * 50;
      const bh = 20 + r2() * 90;
      g.fillRect(x, base - bh, bw, bh + 10);
      x += bw + r2() * 6;
    }
    g.fillStyle = 'rgba(28,14,38,0.8)';
    // Ponte City: a round tower with a crown sign
    const px = w * 0.64;
    g.fillRect(px, base - 230, 70, 240);
    g.fillRect(px - 4, base - 246, 78, 18);
    // Carlton Centre: tall slab
    g.fillRect(w * 0.74, base - 260, 46, 270);
    g.fillRect(w * 0.785, base - 180, 60, 190);
    g.fillRect(w * 0.53, base - 160, 52, 170);
    g.fillRect(w * 0.56, base - 120, 70, 130);
    g.fillRect(w * 0.86, base - 140, 40, 150);
    g.fillRect(w * 0.9, base - 90, 80, 100);
    // tiny lit windows on the far towers
    const r3 = rng(21);
    for (let i = 0; i < 220; i++) {
      const wx = w * (0.52 + r3() * 0.42);
      const wy = base - r3() * 240;
      g.fillStyle = `rgba(255,214,150,${0.25 + r3() * 0.5})`;
      g.fillRect(wx, wy, 2, 3);
    }
    // mine dump hills on the right, a Joburg signature
    g.fillStyle = 'rgba(60,30,40,0.7)';
    g.beginPath();
    g.moveTo(w * 0.0, base + 10);
    g.lineTo(w * 0.08, base - 60);
    g.lineTo(w * 0.2, base - 70);
    g.lineTo(w * 0.3, base + 10);
    g.fill();
  });
}

export function asphaltTex() {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#2a2a30';
    g.fillRect(0, 0, w, h);
    const r = rng(5);
    for (let i = 0; i < 9000; i++) {
      const v = 30 + r() * 40;
      g.fillStyle = `rgba(${v},${v},${v + 6},0.35)`;
      g.fillRect(r() * w, r() * h, 1.5, 1.5);
    }
  }, { repeat: [24, 2] });
}

export function paveTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#8d8a86';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(40,36,34,0.35)';
    g.lineWidth = 3;
    for (let i = 0; i <= 4; i++) {
      g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke();
      g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke();
    }
  }, { repeat: [60, 1] });
}

export function woodTex() {
  return canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#5a3a24';
    g.fillRect(0, 0, w, h);
    const r = rng(9);
    for (let i = 0; i < 260; i++) {
      const y = r() * h;
      g.strokeStyle = `rgba(${30 + r() * 40},${16 + r() * 20},${8 + r() * 10},${0.15 + r() * 0.3})`;
      g.lineWidth = 1 + r() * 4;
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= w; x += 64) g.lineTo(x, y + Math.sin(x * 0.01 + i) * 6);
      g.stroke();
    }
    for (let i = 0; i < 6; i++) {
      g.fillStyle = 'rgba(0,0,0,0.12)';
      g.fillRect(0, (i * h) / 6, w, 3);
    }
  }, { repeat: [3, 3] });
}

// A light pool under a street lamp.
export function glowTex(color = '255,200,140') {
  return canvasTex(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, `rgba(${color},0.75)`);
    gr.addColorStop(0.4, `rgba(${color},0.22)`);
    gr.addColorStop(1, `rgba(${color},0)`);
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
}

export function signTex(text, { w = 512, h = 128, bg = '#111114', fg = '#f5f5f7', font = 600, size = 64, track = 4 } = {}) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = fg;
    g.font = `${font} ${size}px -apple-system, "Helvetica Neue", Arial, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (g.letterSpacing !== undefined) g.letterSpacing = `${track}px`;
    // shrink to fit so long names never get cut off
    let sz = size;
    while (sz > 12 && g.measureText(text).width > w * 0.88) {
      sz -= 2;
      g.font = `${font} ${sz}px -apple-system, "Helvetica Neue", Arial, sans-serif`;
    }
    g.fillText(text, w / 2, h / 2 + 2);
  });
}

// Ndebele-style wall painting for the My Lobola homestead.
export function ndebeleTex() {
  return canvasTex(1024, 256, (g, w, h) => {
    g.fillStyle = '#f3ede2';
    g.fillRect(0, 0, w, h);
    const cols = ['#d7372f', '#f2b41b', '#2a5fb0', '#2f9a5a', '#111'];
    const cell = 128;
    for (let i = 0; i < w / cell; i++) {
      const x = i * cell;
      g.lineWidth = 9;
      g.strokeStyle = '#111';
      g.fillStyle = cols[i % 4];
      // stepped shape
      g.beginPath();
      g.moveTo(x + 14, h - 20);
      g.lineTo(x + 14, 60);
      g.lineTo(x + 44, 60);
      g.lineTo(x + 44, 30);
      g.lineTo(x + 84, 30);
      g.lineTo(x + 84, 60);
      g.lineTo(x + 114, 60);
      g.lineTo(x + 114, h - 20);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = cols[(i + 2) % 4];
      g.fillRect(x + 40, 100, 48, 90);
      g.strokeRect(x + 40, 100, 48, 90);
      g.fillStyle = '#f3ede2';
      g.beginPath();
      g.moveTo(x + 64, 112);
      g.lineTo(x + 80, 145);
      g.lineTo(x + 64, 178);
      g.lineTo(x + 48, 145);
      g.closePath();
      g.fill();
      g.stroke();
    }
    g.fillStyle = '#111';
    g.fillRect(0, h - 14, w, 14);
  }, { repeat: [1, 1] });
}

export function brickTex() {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#7a3527';
    g.fillRect(0, 0, w, h);
    const r = rng(14);
    const bh = 32, bw = 64;
    for (let row = 0; row < h / bh; row++) {
      const off = (row % 2) * (bw / 2);
      for (let x = -bw; x < w + bw; x += bw) {
        const v = r();
        g.fillStyle = `rgb(${110 + v * 40},${44 + v * 18},${32 + v * 12})`;
        g.fillRect(x + off + 2, row * bh + 2, bw - 4, bh - 4);
      }
    }
  }, { repeat: [3, 2] });
}

export function cowTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#f2ede6';
    g.fillRect(0, 0, w, h);
    const r = rng(31);
    g.fillStyle = '#6a3a22';
    for (let i = 0; i < 7; i++) {
      g.beginPath();
      g.ellipse(r() * w, r() * h, 20 + r() * 40, 14 + r() * 30, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
  });
}

// Billboard faces for SharpPost: little social posts.
export function postTex(i) {
  const posts = [
    { bg: '#ff5a3c', t: 'NEW DROP', s: 'Stickers this Friday', k: '♥ 1.2k' },
    { bg: '#1d1d1f', t: 'MORNING NEWS', s: 'AI in SA schools', k: '↻ 312' },
    { bg: '#2a6df4', t: '3 TIPS', s: 'For your small business', k: '♥ 864' },
    { bg: '#f5c400', t: 'MONDAY', s: 'Build the thing.', k: '♥ 2.4k' },
    { bg: '#16a37f', t: 'BEHIND THE SCENES', s: 'How we print', k: '▶ 9.1k' },
    { bg: '#b33dc6', t: 'GIVEAWAY', s: 'Tag a friend', k: '✦ 640' },
  ];
  const p = posts[i % posts.length];
  return canvasTex(512, 320, (g, w, h) => {
    g.fillStyle = p.bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.beginPath();
    g.arc(w - 70, 70, 120, 0, Math.PI * 2);
    g.fill();
    const fg = p.bg === '#f5c400' ? '#111' : '#fff';
    g.fillStyle = fg;
    g.font = '800 58px -apple-system, "Helvetica Neue", Arial, sans-serif';
    g.textBaseline = 'top';
    g.fillText(p.t, 34, 40);
    g.font = '500 38px -apple-system, "Helvetica Neue", Arial, sans-serif';
    g.fillText(p.s, 34, 120);
    g.font = '600 30px -apple-system, "Helvetica Neue", Arial, sans-serif';
    g.fillText(p.k, 34, h - 64);
    g.beginPath();
    g.arc(w - 50, h - 48, 16, 0, Math.PI * 2);
    g.fill();
  });
}

export function ringTex() {
  return canvasTex(2048, 128, (g, w, h) => {
    g.fillStyle = '#0b0b0e';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffd23f';
    g.font = '700 64px -apple-system, "Helvetica Neue", Arial, sans-serif';
    g.textBaseline = 'middle';
    const msg = '  MAYOR METER  ·  IS HE DELIVERING?  ·  TRACK EVERY PROMISE  ·';
    g.fillText(msg + msg, 0, h / 2 + 2);
  }, { repeat: [1, 1] });
}

export function ideaSignTex() {
  return canvasTex(512, 320, (g, w, h) => {
    g.fillStyle = '#f5f5f7';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#111';
    g.lineWidth = 10;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = '#111';
    g.font = '700 30px -apple-system, "Helvetica Neue", Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText('STAND AVAILABLE', w / 2, 82);
    g.font = '800 70px -apple-system, "Helvetica Neue", Arial, sans-serif';
    g.fillText('YOUR IDEA', w / 2, 170);
    g.fillText('HERE', w / 2, 245);
  });
}

export function paperTex() {
  return canvasTex(512, 700, (g, w, h) => {
    g.fillStyle = '#f2efe8';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(40,60,120,0.55)';
    g.lineWidth = 3;
    g.strokeRect(60, 120, 120, 300);
    g.strokeRect(220, 60, 90, 360);
    g.strokeRect(350, 220, 110, 200);
    g.beginPath(); g.moveTo(40, 430); g.lineTo(480, 430); g.stroke();
    g.fillStyle = 'rgba(40,60,120,0.6)';
    g.font = 'italic 34px Georgia, serif';
    g.fillText('The Set — street plan', 60, 520);
    g.font = 'italic 26px Georgia, serif';
    g.fillText('next: ?', 360, 600);
  });
}
