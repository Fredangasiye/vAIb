// One-off: hand signups saved before MailerLite was switched on to the same form. Preview only, answers with counts, never addresses.
import { createHmac, hkdfSync, timingSafeEqual } from 'node:crypto';
import { list, get } from '@vercel/blob';
export default async function handler(req, res) {
  const key = createHmac('sha256', Buffer.from(hkdfSync('sha256', process.env.SKILL_GATE_KEY || '', '', 'carry', 32))).update('once').digest('base64url');
  const a = Buffer.from(String(new URL(req.url, 'http://x').searchParams.get('k') || '')), b = Buffer.from(key);
  if (!process.env.SKILL_GATE_KEY || a.length !== b.length || !timingSafeEqual(a, b) || process.env.VERCEL_ENV !== 'preview') { res.statusCode = 404; return res.end('Not found'); }
  const out = { saved: 0, skipped: 0, passed: 0, failed: [] };
  for (const f of (await list({ prefix: 'signups/', limit: 200 })).blobs) {
    out.saved++;
    const got = await get(f.pathname, { access: 'private' });
    const { email, signedUp } = JSON.parse(await new Response(got.stream).text());
    if (email === 'fred@vaib.co.za') { out.skipped++; continue; }
    if (new URL(req.url, 'http://x').searchParams.get('go') !== '1') { (out.waiting ||= []).push(signedUp); continue; }
    const r = await fetch(process.env.MAILERLITE_FORM_URL, { method: 'POST', headers: { Accept: 'application/json' }, body: new URLSearchParams({ 'fields[email]': email, 'ml-submit': '1', anticsrf: 'true' }) });
    const said = await r.json().catch(() => ({}));
    if (r.ok && said.success) out.passed++; else out.failed.push(r.status);
  }
  res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(out));
}
