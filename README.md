# vaib · The Stairway

Fred's AI apps as a climb: scroll or swipe up worn stone stairs into the clouds,
find each app as an object on a landing, and reach open sky at the top.

- Vite + three.js, vanilla JS. `npm run dev` / `npm run build`.
- Stairs, plinths and the five finds are made in code (`src/stairs.js`, `src/artifacts.js`).
  The gold cow is sculpted as a distance field and meshed with marching cubes.
- Sky, clouds, mist, dust and birds: `src/sky.js`. Light shafts and grade: `src/post.js`.
- Sound is made live with Web Audio (`src/audio.js`): wind, footsteps, a choir pad, chimes.
- Free CC0 assets in `public/assets`: Poly Haven HDRI (sky.exr), cloud sprite and normal maps
  (via @pmndrs/assets); stone colour and roughness maps made by `tools/stone.py`.
- Debug: `?at=career|mayor|fsu|lobola|sharp|summit`, `?u=metres`, `?q=low|mid|high`, `?shot=1`.

## Music
The climb plays Fred's song, `public/music/heaven.mp3`, quiet at the bottom and full at the top.
To change it, replace that file. If it's ever missing, the build fetches a free placeholder
(Handel's Hallelujah, MIT Concert Choir, CC BY-SA, Wikimedia Commons; set `MUSIC.credit` in
`src/apps.js` if so), and failing that the site plays a choir it makes itself.

## Controls
Phones: touch is handled directly (the page claims every swipe; pinch in also climbs, spread goes back). A Lock button sits top right from the start. Climbing (locked): swipe down to climb,
up to go back, sideways to turn your head. Looking (unlocked): you stay put and drag to look
all round. Computers: scroll to climb, drag with the mouse to look. Turn a full circle;
the round button top right turns you back to face the stairs.

## The storm
Stand still (or only look around) for about 14 seconds and the sky turns dark: lightning,
thunder, and Fred's storm footage (`public/media/storm.mp4`, cropped to the sky) playing far off.
Climbing brings the calm back. `?storm=1` starts it straight away.

## /notme

Open it once in a browser and that browser's visits stay out of Vercel Web Analytics, on every page with the counter.

## /skill

`api/skill.js` asks for an email address before handing over the 3D world skill. Signups are single files in the private Blob store `vaib-skill-signups` (Vercel, Storage). The skill is locked in `private/`; after changing it, run `SKILL_GATE_KEY=... node tools/lock-skill.mjs <file>`. With `MAILERLITE_FORM_URL` set in Vercel (the form's public subscribe address), each signup is also passed to MailerLite, which emails the link; without it nothing is passed on. That email's button opens `/skill/get?k=` with the value of `SKILL_MAIL_KEY`.
