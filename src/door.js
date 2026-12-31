// The front of vaib: two doors. Nothing 3D is fetched until one is chosen.
import '@fontsource/sora/600.css';
import '@fontsource-variable/inter/index.css';

const root = document.documentElement;
const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let site = null;
const loadSite = () => (site ||= import('./site.js'));

// "version" is written, struck through, and "vision" takes its place. Both stay readable.
function correct() {
  if (calm) { root.classList.add('struck'); return; }
  setTimeout(() => root.classList.add('struck'), 700);
}

async function enterSite(fromDoor, then) {
  if (fromDoor) {
    // iPhones in Low Power Mode only play a film that a tap has started once. This tap is that one
    const v = $('vf');
    v.src = innerHeight > innerWidth ? '/media/vision-joburg-portrait.mp4' : '/media/vision-joburg.mp4'; v.preload = 'auto';
    const p = v.play(); if (p) p.catch(() => {});
    v.pause();
    root.classList.add('to-site');
    history.pushState({ site: 1 }, '', `/site${location.search}`);
  }
  const go = loadSite();
  await new Promise((r) => setTimeout(r, fromDoor && !calm ? 760 : 0));
  root.classList.remove('at-door');
  root.classList.add('in-site');
  scrollTo(0, 0);
  try { const m = await go; m.start(); if (then) then(m); } catch (e) { console.error(e); root.classList.add('no3d'); }
}

// behind the pills, faint figures fall: Joburg's own coordinates on the red side, vaib on the blue
function rain() {
  const c = $('rain'), g = c.getContext('2d');
  if (!g) return;
  const RED = '26.2041S28.0473E', BLUE = 'vAIb01vAIb10', STEP = 18;
  let W = 0, H = 0, cols = [];
  const size = () => {
    const d = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight; c.width = W * d; c.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
    g.font = '500 13px "Inter Variable", system-ui, sans-serif'; g.textAlign = 'center';
    cols = Array.from({ length: Math.ceil(W / STEP) }, (_, i) => ({ x: (i + 0.5) * STEP, y: Math.random() * H * 1.4 - H * 0.4, v: 26 + Math.random() * 50, n: 6 + Math.floor(Math.random() * 12), o: Math.floor(Math.random() * 16) }));
  };
  const draw = (dt) => {
    g.clearRect(0, 0, W, H);
    const seam = $('go-street').offsetWidth, floor = H * 0.66;
    for (const k of cols) {
      k.y += k.v * dt;
      if (k.y - k.n * STEP > floor) { k.y = -10; k.v = 26 + Math.random() * 50; }
      const red = k.x < seam, word = red ? RED : BLUE;
      for (let j = 0; j < k.n; j++) {
        const y = Math.floor(k.y / STEP) * STEP - j * STEP;
        if (y < 0 || y > floor) continue;
        const a = (1 - j / k.n) * (1 - y / floor) * (j ? 0.26 : 0.6);
        g.fillStyle = red ? `rgba(200,20,24,${a})` : `rgba(21,87,255,${a})`;
        g.fillText(word[(Math.floor(y / STEP) + k.o) % word.length], k.x, y);
      }
    }
  };
  size(); draw(0);
  addEventListener('resize', () => { size(); draw(0); });
  if (calm) return;
  let last = performance.now();
  const tick = (now) => {
    if (!root.classList.contains('at-door')) return;
    requestAnimationFrame(tick);
    if (now - last < 48) return;
    draw(Math.min(0.1, (now - last) / 1000)); last = now;
  };
  requestAnimationFrame(tick);
}

if (root.classList.contains('in-site')) enterSite(false);
else {
  correct();
  rain();
  addEventListener('load', () => setTimeout(() => root.classList.add('ready'), 300)); // the pictures you arrive in
  // the quick side is fetched quietly while they choose, unless they're saving data
  const save = navigator.connection && navigator.connection.saveData;
  if (!save) addEventListener('load', () => setTimeout(loadSite, 1500));
}
const plain = (e) => e.metaKey || e.ctrlKey || e.shiftKey || e.button;
$('go-site').addEventListener('click', (e) => { if (plain(e)) return; e.preventDefault(); enterSite(true); });
$('door-quote').addEventListener('click', () => enterSite(true, (m) => m.quote()));
$('go-street').addEventListener('click', (e) => {
  if (plain(e)) return;
  e.preventDefault();
  root.classList.add('to-street');
  setTimeout(() => { location.href = '/joburg/'; }, calm ? 0 : 760);
});
// coming back with the back button puts the two doors back as they were
addEventListener('pageshow', (e) => { if (e.persisted) root.classList.remove('to-street'); });
addEventListener('popstate', () => location.reload());
