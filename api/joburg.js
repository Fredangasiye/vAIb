// The Joburg street stays in its own private project. This serves its page under /joburg/
// with a way back to the entrance added, so every update to the street shows here by itself.
const STREET = 'https://joburg-street-walk.vercel.app/';

const BACK = `
<style>
#toentrance{position:fixed;z-index:10;left:calc(16px + env(safe-area-inset-left,0px));top:calc(52px + env(safe-area-inset-top,0px));display:flex;align-items:center;gap:6px;min-height:44px;padding:0 16px 0 12px;border-radius:16px;background:rgba(14,14,18,.92);box-shadow:inset 0 0 0 1px rgba(255,255,255,.1);color:#fff;font-size:14px;font-weight:500;letter-spacing:-.01em}
#toentrance svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round}
@media(min-width:760px){#toentrance{left:24px;top:66px}}
</style>
<a id="toentrance" href="/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>Entrance</a>
<script>
// the vaib building on the street opens the site next door
document.addEventListener('click', function (e) {
  var a = e.target.closest && e.target.closest('a[href^="https://vaib-stairway.vercel.app"]');
  if (a) { e.preventDefault(); location.href = '/site'; }
}, true);
</script>
`;

// Vercel visit counter, the same one index.html has. In <head>, where Vercel's own package looks before adding a second.
// leaves out a browser that opened /notme, whichever page brings the counter
const NOTME = `<script>window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
window.va('beforeSend', function (e) { try { if (/(^|; )va-disable=1/.test(document.cookie) || localStorage.getItem('va-disable')) return null; } catch (x) {} return e; });</script>
`;
const COUNT = `<script>window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };</script>
<script defer src="/_vercel/insights/script.js"></script>
`;

export default async function handler(req, res) {
  try {
    const r = await fetch(STREET, { headers: { accept: 'text/html' }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error('street ' + r.status);
    let html = await r.text();
    html = html.replace(/<head[^>]*>/i, (m) => m + NOTME);
    // skipped if the street's page ever brings its own, so a visit is never counted twice
    if (!html.includes('/_vercel/insights/')) html = html.replace('</head>', () => COUNT + '</head>');
    const at = html.lastIndexOf('</body>');
    if (at < 0) throw new Error('street page changed');
    res.setHeader('content-type', 'text/html; charset=utf-8');
    res.setHeader('cache-control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=600');
    res.status(200).send(html.slice(0, at) + BACK + html.slice(at));
  } catch (e) {
    console.error(e);
    res.setHeader('cache-control', 'no-store');
    res.redirect(302, STREET);
  }
}
