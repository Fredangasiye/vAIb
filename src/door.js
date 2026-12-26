// The front of vaib: two doors. Nothing 3D is fetched until one is chosen.
import '@fontsource/sora/400.css';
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

async function enterSite(fromDoor) {
  if (fromDoor) {
    root.classList.add('to-site');
    history.pushState({ site: 1 }, '', `/site${location.search}`);
  }
  const go = loadSite();
  await new Promise((r) => setTimeout(r, fromDoor && !calm ? 620 : 0));
  root.classList.remove('at-door');
  root.classList.add('in-site');
  scrollTo(0, 0);
  try { (await go).start(); } catch (e) { console.error(e); root.classList.add('no3d'); }
}

if (root.classList.contains('in-site')) enterSite(false);
else {
  correct();
  // the quick side is fetched quietly while they choose, unless they're saving data
  const save = navigator.connection && navigator.connection.saveData;
  if (!save) addEventListener('load', () => setTimeout(loadSite, 1500));
}
const plain = (e) => e.metaKey || e.ctrlKey || e.shiftKey || e.button;
$('go-site').addEventListener('click', (e) => { if (plain(e)) return; e.preventDefault(); enterSite(true); });
$('go-street').addEventListener('click', (e) => {
  if (plain(e)) return;
  e.preventDefault();
  root.classList.add('to-street');
  setTimeout(() => { location.href = '/joburg/'; }, calm ? 0 : 560);
});
// coming back with the back button puts the two doors back as they were
addEventListener('pageshow', (e) => { if (e.persisted) root.classList.remove('to-street'); });
addEventListener('popstate', () => location.reload());
