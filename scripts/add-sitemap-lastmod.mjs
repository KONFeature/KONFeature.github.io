// Post-build: injects <lastmod> into dist/sitemap-0.xml from git history.
// Run automatically as part of `bun run build` (after `astro build`).
//
// Google only trusts <lastmod> on a site where it is consistently accurate, so each page
// gets the date its own content last changed, never the build date:
//   article          last commit touching the article file
//   group hub        newest article added to the group (the day the list changed), or the
//                    group copy in src/articleGroups.ts
//   /articles/, /    newest article added anywhere, or the page's own source files
//   project page     last commit touching the project file
//   /projects/       newest project change
//   /about/          the page and the career data it renders
// Hubs are what crawlers re-read to find new articles, so their date moving is the signal
// that matters most for discovery.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)) + '/..');
const sitemapPath = path.join(root, 'dist', 'sitemap-0.xml');
const SITE = 'https://nivelais.com';

if (!existsSync(sitemapPath)) {
	console.error('add-sitemap-lastmod: dist/sitemap-0.xml not found, skipping');
	process.exit(0);
}

function git(args) {
	try {
		return execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
	} catch {
		return '';
	}
}

// --follow keeps the real content history across renames. Without it, moving a file resets
// its date to the rename commit (or drops it while the rename is uncommitted), which
// misreports freshness to crawlers.
const lastCommit = (file) => git(['log', '--follow', '-1', '--format=%cI', '--', file]) || undefined;
const firstCommit = (file) =>
	git(['log', '--follow', '--diff-filter=A', '--format=%cI', '--', file]).split('\n').filter(Boolean).pop();

const newest = (dates) => dates.filter(Boolean).sort((a, b) => Date.parse(b) - Date.parse(a))[0];

function contentFiles(dir) {
	const base = path.join(root, dir);
	if (!existsSync(base)) return [];
	return readdirSync(base, { recursive: true })
		.filter((f) => /\.mdx?$/.test(f))
		.map((f) => path.join(dir, f));
}

// Draft articles still sit in the folder but have no page; the sitemap is the source of truth.
const xml = readFileSync(sitemapPath, 'utf8');
const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const routes = new Set(locs.map((loc) => loc.replace(SITE, '')));

const articles = contentFiles('src/content/articles')
	.map((file) => {
		const id = file.replace(/^src\/content\/articles\//, '').replace(/\.mdx?$/, '');
		return { file, id, group: id.split('/')[0] };
	})
	.filter((a) => routes.has(`/articles/${a.id}/`))
	.map((a) => ({ ...a, updated: lastCommit(a.file), added: firstCommit(a.file) }));

const projects = contentFiles('src/content/projects')
	.map((file) => ({ file, id: path.basename(file).replace(/\.mdx?$/, '') }))
	.filter((p) => routes.has(`/projects/${p.id}/`))
	.map((p) => ({ ...p, updated: lastCommit(p.file) }));

const latestAdded = newest(articles.map((a) => a.added));
const groupsCopy = lastCommit('src/articleGroups.ts');

/** route -> lastmod, or undefined when nothing trustworthy is known. */
function lastmodFor(route) {
	if (route === '/') {
		return newest([latestAdded, lastCommit('src/pages/index.astro'), lastCommit('src/components/LandingPage.tsx')]);
	}
	if (route === '/articles/') return newest([latestAdded, lastCommit('src/components/ArticlesPage.tsx')]);
	if (route === '/projects/') return newest(projects.map((p) => p.updated));
	if (route === '/about/') return newest([lastCommit('src/pages/about.astro'), lastCommit('src/data/career.ts')]);

	const article = articles.find((a) => route === `/articles/${a.id}/`);
	if (article) return article.updated;

	const hub = route.match(/^\/articles\/([^/]+)\/$/);
	if (hub) {
		const members = articles.filter((a) => a.group === hub[1]);
		if (members.length) return newest([...members.map((a) => a.added), groupsCopy]);
	}

	const project = projects.find((p) => route === `/projects/${p.id}/`);
	if (project) return project.updated;
	return undefined;
}

let injected = 0;
const missing = [];
const out = xml.replace(/<url><loc>([^<]+)<\/loc>(?:<lastmod>[^<]*<\/lastmod>)?/g, (match, loc) => {
	const lastmod = lastmodFor(loc.replace(SITE, ''));
	if (!lastmod) {
		missing.push(loc.replace(SITE, ''));
		return `<url><loc>${loc}</loc>`;
	}
	injected += 1;
	return `<url><loc>${loc}</loc><lastmod>${lastmod}</lastmod>`;
});

writeFileSync(sitemapPath, out);
console.log(`add-sitemap-lastmod: injected ${injected}/${locs.length} <lastmod> entries`);

// Guard: a silent drop means a page ships without a freshness signal. A just-moved or
// brand-new file has no history at its path until committed, so this warns, not fails.
if (missing.length > 0) {
	console.warn(
		`add-sitemap-lastmod: WARNING ${missing.length} URL(s) shipped without <lastmod>: ${missing.join(', ')}` +
			'\n  If you just added or moved these files, commit and rebuild.'
	);
}
