// IndexNow: tells Bing, Yandex, Seznam, Naver and Yep which URLs changed, so a new article
// is crawled within minutes instead of whenever the bot next reads the sitemap. Bing's
// index also feeds ChatGPT search, Copilot and DuckDuckGo. Google does not take IndexNow;
// it reads the sitemap.
//
// Diffs the freshly built dist/sitemap-0.xml against the live one (the pre-deploy state):
// a URL is submitted when it is new or its <lastmod> moved. Run it after `bun run build`
// and before the deploy replaces the live sitemap.
//
//   node scripts/indexnow.mjs            print the changed URLs
//   node scripts/indexnow.mjs --all      every URL in the sitemap (one-off full reindex)
//   node scripts/indexnow.mjs --submit   also POST them (key file must already be live)
//
// In CI the payload goes to $GITHUB_OUTPUT as `payload`, and the deploy job POSTs it once
// the new pages are live, since the engines fetch the URLs right away.
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HOST = 'nivelais.com';
const SITE = `https://${HOST}`;
// Public by design: proves ownership by being served at the site root (public/<key>.txt).
const KEY = '98fe88fd2d7ca34eff7075ad7046d2f0';
const ENDPOINT = 'https://api.indexnow.org/indexnow';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = new Set(process.argv.slice(2));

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

const built = parseSitemap(readFileSync(path.join(root, 'dist', 'sitemap-0.xml'), 'utf8'));

let urls;
if (args.has('--all')) {
	urls = [...built.keys()];
} else {
	let live;
	try {
		// Query string sidesteps the 10-minute edge cache on GitHub Pages.
		const res = await fetch(`${SITE}/sitemap-0.xml?indexnow=${Date.now()}`);
		if (!res.ok) throw new Error(`HTTP ${res.status}`);
		live = parseSitemap(await res.text());
	} catch (error) {
		// Without a baseline there is no telling what changed; skipping beats spamming.
		console.warn(`indexnow: could not read the live sitemap (${error.message}), submitting nothing`);
		live = undefined;
	}
	urls = live ? [...built].filter(([loc, lastmod]) => live.get(loc) !== lastmod).map(([loc]) => loc) : [];
}

const payload = { host: HOST, key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList: urls };
console.log(`indexnow: ${urls.length} changed URL(s)${urls.length ? `\n  ${urls.join('\n  ')}` : ''}`);

if (process.env.GITHUB_OUTPUT) {
	appendFileSync(process.env.GITHUB_OUTPUT, `count=${urls.length}\npayload=${JSON.stringify(payload)}\n`);
}

if (args.has('--submit') && urls.length > 0) {
	const res = await fetch(ENDPOINT, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json; charset=utf-8' },
		body: JSON.stringify(payload),
	});
	// 200 and 202 both mean accepted; 202 is the normal answer while the key is being verified.
	console.log(`indexnow: ${ENDPOINT} answered HTTP ${res.status}`);
	if (!res.ok) process.exit(1);
}
