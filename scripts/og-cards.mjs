// Post-build: renders a 1200x630 social card for every page whose og:image points at /og/.
//
// Input is the built HTML itself (og:title, og:description, article:published_time and the
// JSON-LD breadcrumb), so the card always says what the page says and there is no second
// list of routes to keep in sync. BaseHead decides which pages get a card (src/lib/og.ts).
//
// Visual language matches public/og-default.png (scripts/og-card.mjs): monochrome surface,
// Archivo for text, IBM Plex Mono for facts, accent only on a measured number.
//
// Run automatically as part of `bun run build`. Fails the build if a referenced card is missing,
// because a broken og:image silently kills every share preview of that page.
import { chromium } from 'playwright';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const SITE = 'https://nivelais.com';
const OG_PREFIX = `${SITE}/og/`;

const fonts = path.join(root, 'node_modules');
const archivo = path.join(fonts, '@fontsource-variable/archivo/files/archivo-latin-wght-normal.woff2');
const plex = path.join(fonts, '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2');

const decode = (s = '') =>
	s
		.replace(/&#x27;|&#39;|&apos;/g, "'")
		.replace(/&quot;/g, '"')
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&amp;/g, '&');

const meta = (html, attr, key) => {
	const m = html.match(new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`));
	return m ? decode(m[1]) : undefined;
};

function walk(dir) {
	return readdirSync(dir).flatMap((name) => {
		const p = path.join(dir, name);
		if (name === '_astro' || name === 'pagefind' || name === 'og') return [];
		return statSync(p).isDirectory() ? walk(p) : p.endsWith('.html') ? [p] : [];
	});
}

function jsonLdNodes(html) {
	return [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].flatMap((m) => {
		try {
			const j = JSON.parse(m[1]);
			return j['@graph'] ?? [j];
		} catch {
			return [];
		}
	});
}

/** Everything the card needs, read from one built page. */
function cardFor(file) {
	const html = readFileSync(file, 'utf8');
	const image = meta(html, 'property', 'og:image');
	if (!image?.startsWith(OG_PREFIX)) return undefined;

	const nodes = jsonLdNodes(html);
	const crumbs = nodes.find((n) => n['@type'] === 'BreadcrumbList')?.itemListElement ?? [];
	const collection = nodes.find((n) => n['@type'] === 'CollectionPage');
	const published = meta(html, 'property', 'article:published_time');
	const ogTitle = meta(html, 'property', 'og:title') ?? '';

	// Page titles carry a " | Site" suffix; the card already shows the name, so drop it.
	const title = published ? ogTitle : ogTitle.split(' | ')[0];
	const route = path.relative(dist, file).replace(/index\.html$/, '');

	let eyebrow;
	let fact;
	let detail;
	if (published) {
		// Home > Articles > <Group> > <Title>: the group is the series name.
		eyebrow = crumbs.length >= 4 ? crumbs[2].name : 'Article';
		detail = new Date(published).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
	} else if (collection) {
		const count = collection.mainEntity?.numberOfItems;
		eyebrow = route.startsWith('articles/') && route !== 'articles/' ? 'Article series' : 'Index';
		if (count) fact = { value: String(count), label: count === 1 ? 'article' : route.startsWith('projects') ? 'projects' : 'articles' };
	} else if (route.startsWith('projects/')) {
		eyebrow = 'Project';
	}

	return {
		out: path.join(dist, new URL(image).pathname),
		title,
		eyebrow,
		// Articles are carried by their title alone; listing pages need the sentence.
		description: published ? undefined : meta(html, 'property', 'og:description'),
		fact,
		detail,
	};
}

const template = `<!doctype html>
<html><head><meta charset="utf-8"><style>
@font-face { font-family: 'Archivo'; src: url('file://${archivo}') format('woff2-variations'); font-weight: 100 900; }
@font-face { font-family: 'Plex'; src: url('file://${plex}') format('woff2'); font-weight: 500; }
* { margin: 0; padding: 0; box-sizing: border-box; }
body {
  width: 1200px; height: 630px; overflow: hidden; background: #101418; color: #aeb7c0;
  font-family: 'Archivo', sans-serif; -webkit-font-smoothing: antialiased;
  padding: 72px 80px 60px; display: flex; flex-direction: column; justify-content: space-between;
}
#eyebrow { font-family: 'Plex', monospace; font-size: 22px; color: #9ba3ac; letter-spacing: 0.02em; text-transform: uppercase; }
#title { font-weight: 600; color: #eef1f4; letter-spacing: -0.03em; line-height: 1.04; margin-top: 28px; max-width: 1040px; text-wrap: balance; }
#description { font-size: 28px; line-height: 1.35; margin-top: 28px; max-width: 980px;
  display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
footer { display: flex; justify-content: space-between; align-items: flex-end; border-top: 1px solid #262d35; padding-top: 26px; }
.who { font-size: 26px; font-weight: 600; color: #eef1f4; letter-spacing: -0.01em; }
.site { font-family: 'Plex', monospace; font-size: 18px; color: #9ba3ac; margin-top: 6px; }
.right { text-align: right; }
#fact { font-family: 'Plex', monospace; font-size: 30px; color: #ff6a3d; }
#fact-label { font-size: 18px; color: #9ba3ac; margin-top: 4px; }
#detail { font-family: 'Plex', monospace; font-size: 20px; color: #9ba3ac; }
[hidden] { display: none !important; }
</style></head>
<body>
  <main>
    <div id="eyebrow"></div>
    <h1 id="title"></h1>
    <p id="description"></p>
  </main>
  <footer>
    <div><div class="who">Quentin Nivelais</div><div class="site">nivelais.com</div></div>
    <div class="right">
      <div id="fact"></div><div id="fact-label"></div>
      <div id="detail"></div>
    </div>
  </footer>
</body></html>`;

/** Runs in the page: fills the template and shrinks the title until it fits its box. */
function fill(card) {
	const set = (id, text) => {
		const el = document.getElementById(id);
		el.textContent = text ?? '';
		el.hidden = !text;
	};
	set('eyebrow', card.eyebrow);
	set('title', card.title);
	set('description', card.description);
	set('fact', card.fact?.value);
	set('fact-label', card.fact?.label);
	set('detail', card.detail);

	// Title gets three lines at most, two when a description shares the space.
	const title = document.getElementById('title');
	const maxLines = card.description ? 2 : 3;
	let size = card.description ? 68 : 76;
	for (; size > 40; size -= 2) {
		title.style.fontSize = `${size}px`;
		if (title.scrollHeight <= size * 1.04 * maxLines + 2) break;
	}
	return size;
}

const cards = walk(dist).map(cardFor).filter(Boolean);
if (cards.length === 0) {
	console.log('og-cards: no page references /og/, nothing to render');
	process.exit(0);
}

const tmp = path.join(os.tmpdir(), `og-cards-${process.pid}.html`);
writeFileSync(tmp, template, 'utf8');

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.goto(`file://${tmp}`);
await page.evaluate(() => document.fonts.ready);

const shrunk = [];
for (const card of cards) {
	const size = await page.evaluate(fill, card);
	if (size <= 40) shrunk.push(card.title);
	mkdirSync(path.dirname(card.out), { recursive: true });
	await page.screenshot({ path: card.out, type: 'png' });
}
await browser.close();

const missing = cards.filter((c) => !existsSync(c.out));
console.log(`og-cards: rendered ${cards.length - missing.length}/${cards.length} social cards`);
if (shrunk.length) console.warn(`og-cards: WARNING title hit the minimum size, check: ${shrunk.join(' / ')}`);
if (missing.length) {
	console.error(`og-cards: missing ${missing.map((c) => path.relative(dist, c.out)).join(', ')}`);
	process.exit(1);
}
