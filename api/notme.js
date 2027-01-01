// /notme: opened once, this browser is left out of the visitor numbers on every page (/notme?back=1 puts it back).
// The note is kept twice: a cookie set by the server, which Safari keeps for months, and the site's own storage.
// Each page's counter looks for either one before it sends a visit (see va('beforeSend') in index.html).
export default function handler(req, res) {
  const back = new URL(req.url, 'https://vaib.co.za').searchParams.has('back');
  const host = String(req.headers.host || '').split(':')[0], all = /(^|\.)vaib\.co\.za$/.test(host) ? '; Domain=vaib.co.za' : '';
  res.setHeader('Set-Cookie', `va-disable=${back ? '' : 1}; Path=/; Max-Age=${back ? 0 : 34560000}; SameSite=Lax; Secure${all}`);
  res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Robots-Tag', 'noindex');
  res.end(`<!doctype html><html lang="en-ZA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${back ? 'Counted again' : 'Not counted'} | vaib</title>
<style>body{margin:0;min-height:100svh;display:grid;align-content:center;gap:14px;padding:24px;box-sizing:border-box;max-width:520px;margin:0 auto;background:#fff;color:#0c0f13;font:400 18px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color-scheme:light}h1{margin:0;font-size:34px;line-height:1.1;letter-spacing:-.03em}p{margin:0;color:#414a54}a{color:#1557ff}</style></head><body>
<h1>${back ? 'This browser counts again' : "This browser isn't counted"}</h1>
<p>${back ? 'Your visits show in the vaib visitor numbers again.' : 'Your visits from here stay out of the vaib visitor numbers from now on. Open this page once in every browser you use, because each one keeps its own note.'}</p>
<p><a href="/">Go to vaib</a> or <a href="${back ? '/notme">stop counting me' : '/notme?back=1">count me again'}</a></p>
<script>try{${back ? "localStorage.removeItem('va-disable')" : "localStorage.setItem('va-disable','1')"}}catch(e){}</script></body></html>`);
}
