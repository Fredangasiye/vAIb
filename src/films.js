// The animations we've made for clients, and the client logos that drift past under them.
// To add a film: put a web-sized MP4 (H.264, faststart) in public/media and set src. With no src the frame shows the client's logo.
const CLIENTS = [
  { id: 'transnet', name: 'Transnet', w: 811, h: 200, src: '' },
  { id: 'bwc', name: 'Black Womxn Caucus', w: 505, h: 300, src: '' },
];
const logo = (c, alt) => `<img class="logo ${c.id}" src="/clients/${c.id}.webp" width="${c.w}" height="${c.h}" alt="${alt}" loading="lazy" draggable="false" />`;

// hush(true) quiets the site's own sound while a film is heard
export function films(hush) {
  const box = document.getElementById('reels');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  box.innerHTML = CLIENTS.map((c) => `<figure class="cel" data-id="${c.id}">
    <div class="screen">${logo(c, '')}${c.src
      ? `<video muted loop playsinline preload="none" aria-label="Animation for ${c.name}"></video><button class="light listen" type="button" aria-label="Play the ${c.name} animation with sound">Play with sound</button>`
      : '<span class="soon">Film coming</span>'}</div>
    <figcaption>${c.name}</figcaption></figure>`).join('');

  const cels = [...box.children].map((el, i) => ({ el, src: CLIENTS[i].src, vid: el.querySelector('video'), btn: el.querySelector('.listen') }));
  const quiet = (c) => { c.vid.muted = true; c.vid.controls = false; c.vid.loop = true; c.btn.hidden = false; };
  const heard = () => hush(cels.some((c) => c.vid && !c.vid.muted && !c.vid.paused));
  const load = (c) => { if (c.vid && !c.vid.getAttribute('src')) c.vid.src = c.src; };
  // each frame opens as it arrives, and plays silently while it's on screen
  const seen = new IntersectionObserver((es) => es.forEach((e) => {
    const c = cels.find((x) => x.el === e.target);
    if (e.isIntersecting) c.el.classList.add('in');
    if (!c.vid) return;
    if (e.isIntersecting) { load(c); if (!calm && c.vid.muted) c.vid.play().catch(() => {}); }
    else { c.vid.pause(); if (!c.vid.muted) quiet(c); }
  }), { threshold: 0.35 });
  cels.forEach((c) => {
    seen.observe(c.el);
    if (!c.vid) return;
    c.vid.addEventListener('playing', () => c.el.classList.add('rolling'));
    ['play', 'pause', 'volumechange', 'ended'].forEach((n) => c.vid.addEventListener(n, heard));
    c.btn.addEventListener('click', () => {
      cels.forEach((o) => { if (o !== c && o.vid && !o.vid.muted) { quiet(o); } });
      load(c); c.vid.loop = false; c.vid.currentTime = 0; c.vid.muted = false; c.vid.controls = true; c.btn.hidden = true;
      c.vid.play().catch(() => quiet(c)); c.vid.focus({ preventScroll: true });
    });
    c.vid.addEventListener('ended', () => quiet(c));
  });

  // the belt: one readable set, then copies only the eye sees. Half of it is a full loop. It rests off screen, under a pointer, or after a tap.
  const belt = document.getElementById('clients'), run = belt.querySelector('.belt-run');
  const set = (first) => CLIENTS.map((c) => logo(c, first ? c.name : '')).join('');
  const half = (first) => `<div${first ? '' : ' aria-hidden="true"'}>${set(first)}</div>${calm ? '' : `<div aria-hidden="true">${set()}${set()}</div>`}`;
  run.innerHTML = half(true) + (calm ? '' : half(false));
  new IntersectionObserver((es) => es.forEach((e) => belt.classList.toggle('on', e.isIntersecting))).observe(belt);
  belt.querySelector('.belt').addEventListener('click', () => belt.classList.toggle('held'));
}
