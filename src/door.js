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

if (root.classList.contains('in-site')) enterSite(false);
else {
  correct();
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
