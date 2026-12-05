// Related articles for the end of each article.
//
// Prev/next only ever link inside a series, so before this a new article got contextual
// inbound links only when someone edited an older post by hand. Scoring by shared tags,
// weighted by how rare each tag is, links across series: a "Kubernetes" match (13
// articles) counts less than an "ERC-2612" one (3), so the strongest topical neighbours
// win, and ties go to the newer article.

import type { CollectionEntry } from 'astro:content';

type Article = CollectionEntry<'articles'>;

const normalize = (tag: string) => tag.trim().toLowerCase();

export function getRelatedArticles(
	current: Article,
	all: Article[],
	{ exclude = [], limit = 3 }: { exclude?: string[]; limit?: number } = {}
): Article[] {
	const docFrequency = new Map<string, number>();
	for (const article of all) {
		for (const tag of new Set(article.data.tags.map(normalize))) {
			docFrequency.set(tag, (docFrequency.get(tag) ?? 0) + 1);
		}
	}

	const ownTags = new Set(current.data.tags.map(normalize));
	const skip = new Set([current.id, ...exclude]);
	const byRecency = (a: Article, b: Article) => b.data.date.getTime() - a.data.date.getTime();

	const candidates = all.filter((article) => !skip.has(article.id));
	const scored = candidates
		.map((article) => {
			let score = 0;
			for (const tag of new Set(article.data.tags.map(normalize))) {
				if (ownTags.has(tag)) score += Math.log(all.length / (docFrequency.get(tag) ?? 1));
			}
			return { article, score };
		})
		.filter(({ score }) => score > 0)
		.sort((a, b) => b.score - a.score || byRecency(a.article, b.article))
		.map(({ article }) => article);

	// An article with no tag in common with anything still gets links out, to the newest posts.
	const fill = candidates.filter((article) => !scored.includes(article)).sort(byRecency);
	return [...scored, ...fill].slice(0, limit);
}
