# vaib.co.za

Fred's site for selling custom AI apps. Static Vite build, no framework: three.js for the 3D, plain JS and CSS for the rest.

- `index.html`: the two-pill entrance and the whole site. `/site` opens past the entrance.
- `src/door.js`: entrance. Two cards (blue, the site, first; red, the street, second), one capsule each, in their own colours with "or" between them; side by side on wide screens, stacked on phones (`.half` in `src/site.css`). `tools/pill.py` renders them in Blender, `tools/pill-cut.py` adds the glow and cuts the files. `src/site.js`: page, scrolling, menu, forms, overlay. `src/room.js`: the white 3D room. Its ring of panels is fitted above the buttons for each screen height (`frame()`), and turns on a spring. `src/vault.js`: the six relics below it (`src/artifacts.js` draws them). `src/apps.js`: app texts, order, email address, `WHATSAPP` (digits only; empty means email alone).
- `api/joburg.js` and `vercel.json`: `/joburg/` serves the separate street project; `/skill` is the email signup in front of the 3D world skill (`api/skill.js`; signups are single files in the private Blob store `vaib-skill-signups`, the skill is locked in `private/`, relock with `tools/lock-skill.mjs`). Keep `/skill` working, it is in a YouTube description, and never put the unlocked file in this public repo.
- `stairway.html`, `src/main.js`, `src/hub.js`, `src/post.js`, `src/style.css`: the old staircase, dark, kept but not built.
- Branch `vaib-films`: unfinished animation section and client logos (white logos: need dark versions on this theme).

## Rules
- White page, ink text, one blue (`#1557ff`, the blue pill). Rich colour only in the pills, the relics and the film. Sora and Inter.
- Scrolling: the picture is tied to `scrollY` (`read()` in site.js). No dead zones, no page snapping, nothing that moves the page by itself except a tap on a button. No bloom or other finishing passes: phones need the time.
- The vision film must never be blank: first picture underneath, film fetched early and started once by the pill tap (iPhone Low Power Mode refuses otherwise), `vision-*-moving.webp` where a phone still refuses. Changing the film means remaking all eight files in `public/media/vision*`. About opens on the film's last view (`vision-*-end.webp`).
- Quote joke stays, once a visit. Entrance wording stays. Only facts already on the site: no invented clients, reviews, numbers or prices.
- Repo is public: no licensed street models, no client originals.

## Build, test, deploy
`npm ci`, `npx vite build`, `npx vite preview`. `npm run build` also fetches the song. `?q=low|mid|high` sets quality, `?dbg=1` exposes `window.__site`. Vercel project `vaib-stairway`; production serves branch `vaib-one`. A push gives a preview, production is a separate deploy on Fred's yes.
