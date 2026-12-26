# vaib

This file is read at the start of every Claude Code session. Keep it short.

## Token efficiency rules

Goal: minimise unnecessary token use, API cost and context without compromising code quality.

**Before every action, ask: is this necessary to complete the user's request? If not, don't do it.**

1. **Model selection:** Haiku for simple tasks and quick questions. Sonnet for everyday coding, debugging and implementation. Opus only for complex reasoning, architecture and difficult problems.
2. **Context:** Don't scan the entire project unnecessarily; inspect only files relevant to the current task. Don't read generated folders (`node_modules`, `dist`, `build`). Don't reread files already understood. Use `/compact` when a conversation gets lengthy. Start a new conversation for an unrelated task.
3. **Coding:** Identify the relevant files before changing anything. Make targeted changes, not whole-file rewrites. Preserve existing functionality and architecture. Don't modify unrelated components. Avoid unnecessary refactoring or feature additions. Reuse existing components, functions and styles.
4. **Testing:** Run only tests relevant to the change. Don't run the full suite repeatedly, or rerun passing tests unless something changed. Report errors concisely.
5. **Communication:** Keep responses short and factual. No lengthy explanations of straightforward changes. Don't repeat what is established. Summarise what changed, which files were modified and any outstanding issues. Ask questions only when clarification is genuinely necessary.
6. **Documentation:** Keep the project guide below up to date. Update it when a significant architectural change occurs.
7. **Task management:** Break large tasks into small independent stages: understand the requirement, identify relevant files, implement, run targeted tests, report completion. Skip unnecessary planning or investigation for straightforward tasks.

Prioritise efficient execution, minimal context, targeted code changes and reliable results.

## Project guide

**Overview:** vaib, Fred's showcase of his AI apps. This repo holds separate versions of the site on separate branches, with different code. Check which branch a task means before reading anything.

- `main` (this branch): the original Next.js gallery of app cards. One page that reads `data/projects.json`.
- `stairway`: the 3D site at vaib-stairway.vercel.app (Vite and three.js; it has its own README).
- `the-set`: an earlier 3D version at vaib-the-set.vercel.app.
- `vaib-one`: the next version, in progress as a preview.

**Stack (`main`):** Next.js 14 (pages router), React 18, styled-jsx. No tests.

**Key files (`main`)**
- `data/projects.json`: the apps shown. Edit this to add or change a card.
- `pages/index.js`: the whole page, with its styles.
- `styles/globals.css`: global styles.

**Conventions:** Content goes in `data/projects.json`, not in the page. Don't merge the 3D branches into `main`; they are different apps.

**Build and deploy:** `npm install`, `npm run dev` (port 3000), `npm run build`. Hosted on Vercel. Pushing `stairway` updates vaib-stairway.vercel.app.

**Limitations:** `package-lock.json` is gitignored on `main`, so installs are not pinned. The README's live links are old. `main` pins an old Next.js version; update it before deploying `main` again.
