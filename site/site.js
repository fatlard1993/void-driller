import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..');

/**
 * The docs in the order the README's Learn more names them, then any it does not name, A to Z.
 * @param {string} readme - The README's text
 * @param {string[]} docs - The docs' paths in the repository
 * @returns {string[]} The paths in order
 */
export const pageOrder = (readme, docs) => {
	const learnMore = readme.split(/^## Learn more$/m)[1]?.split(/^## /m)[0] ?? readme;
	const named = [...learnMore.matchAll(/\]\((docs\/[^)#\s]+\.md)/g)].map(([, path]) => path);

	return [...new Set([...named.filter(path => docs.includes(path)), ...[...docs].sort()])];
};

/**
 * A page as the site shows it. The game's own help is written for the console, which draws `> [!NOTE] text` as a callout
 * and gives the page its heading.
 * @param {string} source - The page's path in the repository
 * @param {string} markdown - Its text
 * @returns {string} The text to build
 */
export const readable = (source, markdown) => {
	const text = markdown.replace(/^> \[!(\w+)\] /gm, (_, kind) => `> **${kind[0]}${kind.slice(1).toLowerCase()}:** `);

	return source === 'docs/help.md' ? `# The contractor's handbook\n\n${text}` : text;
};

const docs = readdirSync(join(ROOT, 'docs'))
	.filter(name => name.endsWith('.md'))
	.map(name => `docs/${name}`);

/** This repository as a docs site: what the library's buildSite needs to know about it. */
export const site = {
	name: 'Void Driller',
	title: 'Void Driller: a retro sci-fi mining game',
	repository: 'https://github.com/fatlard1993/void-driller',
	address: 'https://fatlard1993.github.io/void-driller/',
	preview: 'img/play.png',
	parts: ['audio/'],
	groups: [
		{
			title: 'Docs',
			pages: ['README.md', ...pageOrder(readFileSync(join(ROOT, 'README.md'), 'utf8'), docs)].map(source => ({
				source,
			})),
		},
	],
};
