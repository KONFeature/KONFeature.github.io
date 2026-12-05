// Flags articles that contain math so ArticleLayout loads the KaTeX stylesheet only there.
// It is render-blocking, and only a handful of articles use it.
// Must run after remark-math, which is what turns `$...$` into math nodes.
const MATH_NODES = new Set(['math', 'inlineMath']);

function containsMath(node) {
	if (MATH_NODES.has(node.type)) return true;
	return Array.isArray(node.children) && node.children.some(containsMath);
}

export function remarkHasMath() {
	return function (tree, file) {
		file.data.astro ??= {};
		file.data.astro.frontmatter ??= {};
		file.data.astro.frontmatter.hasMath = containsMath(tree);
	};
}
