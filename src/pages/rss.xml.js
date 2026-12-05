import { getCollection } from 'astro:content';
import rss from '@astrojs/rss';
import { AUTHOR_NAME, SITE_DESCRIPTION, SITE_TITLE, SITE_URL } from '../consts';
import { ARTICLE_GROUPS } from '../articleGroups';
import { OG_CARD_HEIGHT, OG_CARD_WIDTH, ogCardPath } from '../lib/og';

const escapeXml = (s) =>
	s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Readers and aggregators (Feedly, Inoreader, daily.dev, newsletter curators) take the
// first items as "latest" and show the media image as the thumbnail, so the feed is
// newest-first and every item carries the same image as its page's og:image.
export async function GET(context) {
	const posts = (await getCollection('articles'))
		.filter((post) => !post.data.draft)
		.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());

	return rss({
		title: SITE_TITLE,
		description: SITE_DESCRIPTION,
		site: context.site,
		xmlns: {
			atom: 'http://www.w3.org/2005/Atom',
			dc: 'http://purl.org/dc/elements/1.1/',
			media: 'http://search.yahoo.com/mrss/',
		},
		customData: [
			'<language>en</language>',
			`<lastBuildDate>${new Date().toUTCString()}</lastBuildDate>`,
			`<atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml"/>`,
		].join(''),
		items: posts.map((post) => {
			const link = `/articles/${post.id}/`;
			const hero = post.data.heroImage;
			const image = hero
				? { url: new URL(hero.src, context.site).href, width: hero.width, height: hero.height }
				: { url: new URL(ogCardPath(link), context.site).href, width: OG_CARD_WIDTH, height: OG_CARD_HEIGHT };
			const group = post.data.group ? ARTICLE_GROUPS[post.data.group]?.name : undefined;

			return {
				title: post.data.title,
				description: post.data.description,
				pubDate: post.data.date,
				link,
				categories: [...new Set([group, ...post.data.tags].filter(Boolean))],
				customData:
					`<dc:creator>${escapeXml(AUTHOR_NAME)}</dc:creator>` +
					`<media:content url="${escapeXml(image.url)}" medium="image" width="${image.width}" height="${image.height}"/>`,
			};
		}),
	});
}
