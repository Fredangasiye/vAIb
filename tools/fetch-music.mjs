// Runs before the build. If there's no song at public/music/heaven.mp3 yet,
// fetch the free placeholder: Handel's Hallelujah chorus, MIT Concert Choir,
// CC BY-SA, from Wikimedia Commons. If it can't be fetched the site still
// works and uses the choir it makes itself.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
const out = 'public/music/heaven.mp3';
const url = 'https://upload.wikimedia.org/wikipedia/commons/transcoded/c/ce/Handel_-_messiah_-_44_hallelujah.ogg/Handel_-_messiah_-_44_hallelujah.ogg.mp3';
if (existsSync(out)) {
  console.log('music: using the song already in', out);
} else {
  try {
    mkdirSync('public/music', { recursive: true });
    const r = await fetch(url, { headers: { 'User-Agent': 'vaib-site-build/1.0 (static site build; music placeholder)' } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length < 100000) throw new Error(`too small (${buf.length} bytes)`);
    writeFileSync(out, buf);
    console.log('music: placeholder fetched,', buf.length, 'bytes');
  } catch (e) {
    console.log('music: could not fetch the placeholder, the made choir will play instead:', e.message);
  }
}
