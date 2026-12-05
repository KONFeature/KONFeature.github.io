// IndexNow: tells Bing, Yandex, Seznam, Naver and Yep which URLs changed, so a new article
// is crawled within minutes instead of whenever the bot next reads the sitemap. Bing's
// index also feeds ChatGPT search, Copilot and DuckDuckGo. Google does not take IndexNow;
// it reads the sitemap.
//
// A URL is submitted when its <lastmod> in the freshly built dist/sitemap-0.xml is newer
// than the commit given to --since. Every <lastmod> is a git commit date
// (scripts/add-sitemap-lastmod.mjs), so in CI, with --since set to the previous head of
// master, that is exactly the set of pages this push changed.
//
// This used to diff against the live sitemap instead, but Cloudflare answers 403 to
// GitHub's runners, so the CI step silently submitted nothing.
//
//   node scripts/indexnow.mjs --since <ref>    URLs changed after <ref> (e.g. HEAD~1)
//   node scripts/indexnow.mjs --all            every URL in the sitemap (full reindex)
//   add --submit to also POST them (the key file must already be live)
//
// In CI the payload goes to $GITHUB_OUTPUT as `payload`, and the deploy job POSTs it once
// the new pages are live, since the engines fetch the URLs right away.
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HOST = 'nivelais.com';
const SITE = `https://${HOST}`;
// Public by design: proves ownership by being served at the site root (public/<key>.txt).
const KEY = '98fe88fd2d7ca34eff7075ad7046d2f0';
const ENDPOINT = 'https://api.indexnow.org/indexnow';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const flag = (name) => argv.includes(name);
const option = (name) => {
	const i = argv.indexOf(name);
	return i >= 0 ? argv[i + 1] : undefined;
};

if (!existsSync(path.join(root, 'public', `${KEY}.txt`))) {
	console.error(`indexnow: public/${KEY}.txt is missing, engines would reject every submission`);
	process.exit(1);
}

/** url -> lastmod ('' when the entry has none). */
function parseSitemap(xml) {
	const entries = new Map();
	for (const [, body] of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
		const loc = body.match(/<loc>([^<]+)<\/loc>/)?.[1];
		if (loc) entries.set(loc, body.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1] ?? '');
	}
	return entries;
}

/** Committer date of a ref, or undefined for an empty, all-zero or unknown ref. */
function commitDate(ref) {
	if (!ref || /^0+$/.test(ref)) return undefined;
	try {
		return execFileSync('git', ['log', '-1', '--format=%cI', ref], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || undefined;
	} catch {
		return undefined;
	}
}

const built = parseSitemap(readFileSync(path.join(root, 'dist', 'sitemap-0.xml'), 'utf8'));

let urls = [];
if (flag('--all')) {
	urls = [...built.keys()];
} else {
	const since = option('--since');
	const sinceDate = commitDate(since);
	if (!sinceDate) {
		// First push, force push, manual run: no baseline, and guessing beats nothing only
		// until it spams. Run with --all by hand when a full reindex is wanted.
		console.warn(`indexnow: no usable --since ref (${since || 'none'}), submitting nothing`);
	} else {
		const cutoff = Date.parse(sinceDate);
		urls = [...built].filter(([, lastmod]) => lastmod && Date.parse(lastmod) > cutoff).map(([loc]) => loc);
		const undated = [...built].filter(([, lastmod]) => !lastmod).length;
		if (undated) console.warn(`indexnow: ${undated} URL(s) have no <lastmod> and were skipped`);
	}
}

const payload = { host: HOST, key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList: urls };
console.log(`indexnow: ${urls.length} changed URL(s)${urls.length ? `\n  ${urls.join('\n  ')}` : ''}`);

if (process.env.GITHUB_OUTPUT) {
	appendFileSync(process.env.GITHUB_OUTPUT, `count=${urls.length}\npayload=${JSON.stringify(payload)}\n`);
}

if (flag('--submit') && urls.length > 0) {
	const res = await fetch(ENDPOINT, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json; charset=utf-8' },
		body: JSON.stringify(payload),
	});
	// 200 and 202 both mean accepted; 202 is the normal answer while the key is being verified.
	console.log(`indexnow: ${ENDPOINT} answered HTTP ${res.status}`);
	if (!res.ok) process.exit(1);
}
