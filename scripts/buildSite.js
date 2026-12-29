// The docs site: README.md and docs/*.md, each a page of plain HTML, for GitHub Pages, which serves files and nothing else
import { cp } from 'node:fs/promises';
import { join } from 'node:path';

import { buildSite } from '@vanilla-bean/components/app/docsSite';

import { readable, site } from '../site/site';

const ROOT = join(import.meta.dir, '..');

// What ends every page: the way to the front page of the sites beside this one
const MORE = '\n\n---\n\n[More from fatlard1993](https://fatlard1993.github.io/)\n';

const args = process.argv.slice(2);
const servedAt = args.includes('--pages') ? args[args.indexOf('--pages') + 1] : site.address;

if (!servedAt?.endsWith('/')) {
	console.error('bun scripts/buildSite.js [--pages <the address the site is served at, ending in />]');
	process.exit(2);
}

try {
	const pages = await buildSite(site, {
		root: ROOT,
		shell: join(ROOT, 'site/index.html'),
		outdir: join(ROOT, 'site/build'),
		servedAt,
		read: async source => `${readable(source, await Bun.file(join(ROOT, source)).text())}${MORE}`,
	});

	await cp(join(ROOT, 'site/audio'), join(ROOT, 'site/build/audio'), { recursive: true });

	console.log(`Wrote ${pages.length} pages for ${servedAt} into site/build`);
} catch (error) {
	console.error(error.message);
	process.exit(1);
}
