// vaib.co.za/skill: leave an email address, get the 3D world skill.
// Each signup is one small file in the private Blob store "vaib-skill-signups" (Cape Town), named after the address.
// The skill itself is kept locked in private/ and only leaves here through a signed link that lasts a day.
import { readFile } from 'node:fs/promises';
import { createDecipheriv, createHmac, hkdfSync, timingSafeEqual } from 'node:crypto';
import { resolveMx } from 'node:dns/promises';
import { put, head } from '@vercel/blob';

const DAY = 864e5;
// MailerLite's public sign-up address for the "vaib skill" form. It sends the email with the link and handles leaving the list. Empty = off.
const LIST = process.env.MAILERLITE_FORM_URL || '';
const CONSENT = "By signing up you agree to get emails from vaib about our skills, apps and videos. You can leave the list at any time.";
const sub = (name) => Buffer.from(hkdfSync('sha256', process.env.SKILL_GATE_KEY || '', '', name, 32));
const sign = (until) => createHmac('sha256', sub('link')).update(String(until)).digest('base64url');
const ticket = () => { const until = Date.now() + DAY; return `${until}.${sign(until)}`; };
function good(t) {
  const [until, mac] = String(t || '').split('.');
  if (!process.env.SKILL_GATE_KEY || !/^\d+$/.test(until) || !mac || Number(until) < Date.now()) return false;
  const a = Buffer.from(mac), b = Buffer.from(sign(until));
  return a.length === b.length && timingSafeEqual(a, b);
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const page = (title, body, extra = '') => `<!doctype html>
<html lang="en-ZA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${title}</title><meta name="description" content="Free skill for Claude: a finished 3D street you turn into your own place, that people can walk through in a web browser.">
<meta name="theme-color" content="#ffffff"><meta property="og:title" content="Build your own walkable 3D world"><meta property="og:image" content="https://vaib.co.za/skill-page/street.webp">
<link rel="preload" href="/skill-page/sora-600.woff2" as="font" type="font/woff2" crossorigin>
<script>window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)}</script><script defer src="/_vercel/insights/script.js"></script>${extra}
<style>
@font-face{font-family:Sora;font-weight:600;font-display:swap;src:url(/skill-page/sora-600.woff2) format("woff2")}
:root{--ink:#0c0f13;--mid:#414a54;--line:#8b96a2;--blue:#1557ff;--shade:#f0f3f6;color-scheme:light}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:#fff;color:var(--ink);font:400 17px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
h1,.logo,.big{font-family:Sora,sans-serif;font-weight:600}h1,p,ol{margin:0}
.top{padding:calc(14px + env(safe-area-inset-top,0px)) 20px 10px}.logo{font-size:25px;line-height:44px;letter-spacing:-.04em;color:var(--ink);text-decoration:none}.logo b{font-weight:600;color:var(--blue)}
main{width:min(1080px,100%);margin:0 auto;padding:4px 20px calc(40px + env(safe-area-inset-bottom,0px));display:grid;gap:22px}
.pic{width:100%;height:auto;aspect-ratio:2.1;object-position:50% 40%;object-fit:cover;border-radius:24px;display:block;background:var(--shade)}
h1{font-size:clamp(32px,8.6vw,54px);line-height:1.08;letter-spacing:-.038em;text-wrap:balance}
.lead{margin-top:12px;font-size:18px;color:var(--mid);max-width:44ch}
form{margin-top:22px;display:grid;gap:8px;max-width:460px}label{font-size:15px;font-weight:600}
input[type=email]{width:100%;min-height:54px;padding:0 16px;border:1.5px solid var(--line);border-radius:14px;background:#fff;color:var(--ink);font:inherit;font-size:18px}
.go{display:flex;align-items:center;justify-content:center;min-height:54px;margin-top:4px;padding:0 24px;border:0;border-radius:27px;background:var(--blue);color:#fff;font-family:inherit;font-weight:600;font-size:17px;line-height:1.2;letter-spacing:-.01em;text-decoration:none;cursor:pointer}
.go[disabled]{opacity:.6}:focus-visible{outline:2.5px solid var(--blue);outline-offset:3px}
.fine{font-size:14px;line-height:1.5;color:var(--mid);max-width:52ch}.fine a,.more a{color:var(--blue)}
.err{padding:12px 14px;border-radius:12px;background:#ffeceb;color:#8d0d12;font-size:16px}
.hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
ol{margin-top:22px;padding-left:22px;display:grid;gap:10px;max-width:46ch}.more{margin-top:26px}
.done .go{max-width:320px;margin-top:22px}
@media(min-width:820px){main{grid-template-columns:1fr 1.05fr;align-items:center;gap:56px;padding-top:5vh}.pic{order:2;aspect-ratio:1/1}}
</style></head><body>
<header class="top"><a class="logo" href="/" aria-label="vaib, home">v<b>AI</b>b</a></header>${body}</body></html>`;

const PIC = '<img class="pic" src="/skill-page/street.webp" width="975" height="650" alt="The starter street: shops, jacaranda trees and a tower at the end of the road">';
const formPage = (error = '', email = '') => page('Free 3D world skill | vaib', `
<main>${PIC}<div>
<h1>Build your own walkable 3D world</h1>
<p class="lead">A free skill for Claude. It starts with a finished 3D street, and you turn it into your own place that people walk through in their browser.</p>
<form method="post" action="/skill">
${error ? `<p class="err" role="alert">${esc(error)}</p>` : ''}
<label for="email">Your email</label>
<input id="email" name="email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" required maxlength="254" placeholder="you@example.com" value="${esc(email)}">
<div class="hp" aria-hidden="true"><label>Leave this empty<input name="company" tabindex="-1" autocomplete="off"></label></div>
<p class="fine">${CONSENT}${LIST ? " We'll send one email to confirm your address, then the skill link." : ''}</p>
<button class="go" type="submit">Get the free skill</button>
<p class="fine">We keep only your email address and when you signed up, ${LIST ? 'and MailerLite sends our emails for us. To be removed, tap unsubscribe in any email or write to' : "and we don't share it. To be removed, write to"} <a href="mailto:Fred@vaib.co.za?subject=Take%20me%20off%20the%20list">Fred@vaib.co.za</a>.</p>
</form></div></main>
<script>document.querySelector('form').addEventListener('submit',function(e){var b=e.target.querySelector('.go');setTimeout(function(){b.disabled=true;b.textContent='One moment'},0)});addEventListener('pageshow',function(){var b=document.querySelector('.go');b.disabled=false;b.textContent='Get the free skill'})</script>`);

const readyPage = (t, fresh) => page('Your skill is ready | vaib', `
<main class="done">${PIC}<div>
<h1>Your skill is ready</h1>
<p class="lead">The download starts by itself. If it doesn't, tap the button.</p>
<a class="go" href="/skill/file?t=${encodeURIComponent(t)}">Download the skill</a>
<ol><li>Save the file, walkable-3d-world.skill.</li><li>Add it to Claude as a skill.</li><li>Ask Claude to build a 3D street of your own place.</li></ol>
${LIST && fresh ? '<p class="more">We also sent you an email. Confirm your address there and the link comes to your inbox, so you can open it on your computer.</p>\n' : ''}<p class="more">Want one built for your business? <a href="/site">See what we make</a>.</p>
</div></main>
<script>setTimeout(function(){location.href=document.querySelector('.go').href},900)</script>`, '<meta name="robots" content="noindex">');

async function reachable(email) {
  // catches typos like gmial.con. When the check itself fails, the person gets the benefit of the doubt
  const name = email.split('@')[1];
  try {
    const mx = await Promise.race([resolveMx(name), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 2000))]);
    return mx.some((m) => m.exchange && m.exchange !== '.');
  } catch (e) { return e.code !== 'ENOTFOUND'; }
}

async function keep(email) {
  const path = `signups/${encodeURIComponent(email).replace(/%40/g, '@')}.json`;
  const note = { email, signedUp: new Date().toISOString(), from: 'vaib.co.za/skill', agreedTo: CONSENT };
  try { await put(path, JSON.stringify(note, null, 1), { access: 'private', addRandomSuffix: false, allowOverwrite: false, contentType: 'application/json' }); } catch (e) {
    // already on the list: the first signup stays as it is
    const there = await head(path).catch(() => null);
    if (!there) throw e;
    return console.log('signup: already on the list');
  }
  // read it back, so a signup only counts once it is really there
  const saved = await head(path);
  console.log('signup saved,', saved.size, 'bytes');
}

async function pass(email) {
  // hand the address to MailerLite. A hiccup there never costs anyone the download, and the signup is already saved
  if (!LIST) return;
  for (let go = 0; go < 2; go++) {
    try {
      const r = await fetch(LIST, { method: 'POST', signal: AbortSignal.timeout(3000), headers: { Accept: 'application/json' }, body: new URLSearchParams({ 'fields[email]': email, 'ml-submit': '1', anticsrf: 'true' }) });
      const said = await r.json().catch(() => ({}));
      if (r.ok && said.success) return console.log('passed on to the mailing list');
      console.error('mailing list said', r.status, JSON.stringify(said.errors || said).replaceAll(email, '(address)').slice(0, 200));
      if (r.status < 500 && r.status !== 429) return;
    } catch (e) { console.error('mailing list not reached:', e.message); }
  }
}

async function form(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  let s = typeof req.body === 'string' ? req.body : '';
  if (!s) for await (const c of req) { s += c; if (s.length > 5000) break; }
  return Object.fromEntries(new URLSearchParams(s));
}

export default async function handler(req, res) {
  const url = new URL(req.url, 'https://vaib.co.za'), step = url.searchParams.get('step') || '', t = url.searchParams.get('t');
  const html = (code, body) => { res.statusCode = code; res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(body); };
  const go = (to) => { res.statusCode = 303; res.setHeader('Location', to); res.setHeader('Cache-Control', 'no-store'); res.end(); };

  if (step === 'file') {
    if (!good(t)) return go('/skill');
    const raw = await readFile(new URL('../private/walkable-3d-world.locked', import.meta.url));
    const d = createDecipheriv('aes-256-gcm', sub('file'), raw.subarray(0, 12)); d.setAuthTag(raw.subarray(12, 28));
    const file = Buffer.concat([d.update(raw.subarray(28)), d.final()]);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="walkable-3d-world.skill"');
    res.setHeader('Content-Length', file.length); res.setHeader('Cache-Control', 'private, no-store'); res.setHeader('X-Robots-Tag', 'noindex');
    return res.end(req.method === 'HEAD' ? undefined : file);
  }
  if (step === 'get') { // the button in our email: never runs out, each tap gets a fresh one-day link
    const a = Buffer.from(String(url.searchParams.get('k') || '')), b = Buffer.from(process.env.SKILL_MAIL_KEY || '');
    return go(b.length && a.length === b.length && timingSafeEqual(a, b) ? `/skill/ready?t=${encodeURIComponent(ticket())}` : '/skill');
  }
  if (step === 'ready') return good(t) ? html(200, readyPage(t, url.searchParams.has('new'))) : go('/skill');
  if (req.method !== 'POST') return html(200, formPage());

  const f = await form(req), email = String(f.email || '').trim().toLowerCase();
  if (f.company) return go('/skill'); // a robot filled in the hidden box
  if (email.length > 254 || !/^[^\s@"<>/\\]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(email)) return html(400, formPage("That email address doesn't look right. Please check it.", email));
  if (!(await reachable(email))) return html(400, formPage("We can't find that email address's provider. Please check the spelling after the @.", email));
  try { await keep(email); } catch (e) {
    console.error('signup not saved:', e.message);
    return html(503, formPage('Something went wrong on our side. Please try once more.', email));
  }
  await pass(email);
  return go(`/skill/ready?new=1&t=${encodeURIComponent(ticket())}`);
}
