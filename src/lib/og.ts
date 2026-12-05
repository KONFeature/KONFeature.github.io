// Per-page social cards.
//
// Every indexable page without its own hero image points its og:image at
// /og/<path>.png. scripts/og-cards.mjs renders those files after `astro build`
// by reading each built page's own meta, so this path scheme is the only thing
// the two sides share. The homepage keeps the hand-made personal card.

export const DEFAULT_OG_PATH = '/og-default.png';
export const OG_CARD_WIDTH = 1200;
export const OG_CARD_HEIGHT = 630;

/** `/articles/frak/x/` -> `/og/articles/frak/x.png`; `/` -> the default card. */
export function ogCardPath(pathname: string): string {
	const trimmed = pathname.replace(/^\/+/, '').replace(/\/+$/, '');
	return trimmed ? `/og/${trimmed}.png` : DEFAULT_OG_PATH;
}

/** True for images whose size is known without reading the file. */
export function isGeneratedCard(image: string): boolean {
	return image === DEFAULT_OG_PATH || image.startsWith('/og/');
}
