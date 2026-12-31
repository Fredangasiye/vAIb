// Locks the skill file so the copy in this public repo is useless without the key.
// SKILL_GATE_KEY=... node tools/lock-skill.mjs path/to/walkable-3d-world.skill
import { readFileSync, writeFileSync } from 'node:fs';
import { createCipheriv, hkdfSync, randomBytes } from 'node:crypto';
const key = Buffer.from(hkdfSync('sha256', process.env.SKILL_GATE_KEY, '', 'file', 32));
const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv);
const body = Buffer.concat([c.update(readFileSync(process.argv[2])), c.final()]);
writeFileSync('private/walkable-3d-world.locked', Buffer.concat([iv, c.getAuthTag(), body]));
