import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { buildSite } from '@vanilla-bean/components/app/docsSite';
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';

import { drills, engines, items, minerals, parts, vehicles, worlds } from '../constants';

import { pageOrder, readable, site } from './site';

const root = join(import.meta.dir, '..');
const read = source => readFileSync(join(root, source), 'utf8');
const count = number => number.toLocaleString('en-US');

test("the pages follow the README's Learn more, then any it leaves out", () => {
	const readme =
		'# A game\n\nSee [On a server](docs/servers.md).\n\n## Learn more\n\n- [Sharing](docs/sharing.md)\n- [On a server](docs/servers.md)\n';

	expect(pageOrder(readme, ['docs/arcade.md', 'docs/servers.md', 'docs/sharing.md'])).toEqual([
		'docs/sharing.md',
		'docs/servers.md',
		'docs/arcade.md',
	]);
});

test("the console's callouts are written as a page can show them", () => {
	expect(readable('docs/code.md', '> [!IMPORTANT] Mind the lava.')).toBe('> **Important:** Mind the lava.');
	expect(readable('docs/help.md', '## Welcome')).toMatch(/^# .+\n\n## Welcome$/);
});

describe('the docs themselves', () => {
	let outdir;
	let pages;

	// The build throws on a link to no page or section, and on a picture that isn't there
	beforeAll(async () => {
		outdir = mkdtempSync(join(tmpdir(), 'docs-site-'));
		pages = await buildSite(site, {
			root,
			shell: join(root, 'site/index.html'),
			outdir,
			read: source => readable(source, read(source)),
		});
	});

	afterAll(() => rmSync(outdir, { recursive: true, force: true }));

	test('every page is built, and a link to a section stays on its page', () => {
		for (const { route } of pages) {
			const html = readFileSync(join(outdir, route, 'index.html'), 'utf8');

			expect(html).toContain('<main id="plain-page">');
			expect(html).not.toMatch(/href="#/);
		}
	});

	test('a link to a file on GitHub names one the repository has', () => {
		const files = pages.flatMap(({ html }) =>
			[...html.matchAll(new RegExp(`href="${site.repository}/blob/main/([^"#]+)`, 'g'))].map(([, file]) => file),
		);

		expect(files.filter(file => !existsSync(join(root, file)))).toEqual([]);
	});

	test('every picture named is in img/, says what it shows, and none is left over', () => {
		const written = pages.map(({ source }) => read(source));
		const all = pattern => written.flatMap(markdown => [...markdown.matchAll(pattern)].map(([, found]) => found));
		const pictures = [
			...all(/!\[[^\]]+\]\((?:\.\.\/)?img\/([^)]+)\)/g),
			...all(/<img src="(?:\.\.\/)?img\/([^"]+)" alt="[^"]+"/g),
		];

		expect(pictures).toHaveLength(all(/(!\[(?!\w+\] )|<img)/g).length);
		expect([...new Set(pictures)].sort()).toEqual(
			readdirSync(join(root, 'img'), { recursive: true })
				.filter(name => name !== 'logo.png' && name.includes('.'))
				.sort(),
		);
	});

	test('a page with art or sound on it credits them', () => {
		const showing = pages.filter(({ source }) => /\.(webp|png|mp3)\)/.test(read(source)));

		expect(showing.length).toBeGreaterThan(5);
		expect(showing.filter(({ source }) => !read(source).includes('CC BY-NC 4.0')).map(({ source }) => source)).toEqual(
			[],
		);
	});

	test('the sound it plays is there, and is only a few short clips', () => {
		const named = pages.flatMap(({ source }) =>
			[...read(source).matchAll(new RegExp(`${site.address}audio/([^)]+)`, 'g'))].map(([, clip]) => clip),
		);
		const clips = readdirSync(join(root, 'site/audio'));

		expect([...new Set(named)].sort()).toEqual([...clips].sort());
		expect(clips.filter(clip => statSync(join(root, 'site/audio', clip)).size > 400_000)).toEqual([]);
	});

	test("the README's Learn more names every page", () => {
		const learnMore = read('README.md').split('## Learn more')[1];

		expect(pages.slice(1).filter(({ source }) => !learnMore.includes(`](${source})`))).toEqual([]);
	});
});

describe('what the guide says of the game is so', () => {
	const rigs = read('docs/rigs.md').replace(/ +/g, ' ');
	const lines = rigs.split('\n');
	const fuels = { oil: 'Oil', battery: 'Battery', super_oxygen_liquid_nitrogen: 'SOLN' };
	const row = cells => `| ${cells.join(' | ')} |`;

	test.each([
		[
			'vehicle',
			vehicles,
			each => [each.maxHealth, each.maxFuel, each.maxCargo, each.maxItemSlots, each.fuelEfficiency],
		],
		['drill', drills, each => [each.strength, each.requirements[0][1], each.maxHealth]],
		['engine', engines, each => [fuels[each.fuelType], each.torque, each.fuelEfficiency, each.maxHealth]],
	])('every %s', (_, listed, cells) => {
		Object.values(listed).forEach(each => expect(lines).toContain(row([each.name, count(each.price), ...cells(each)])));
	});

	test('every part and item for sale, by its price', () => {
		Object.values(parts).forEach(({ name, price }) => expect(rigs).toContain(`| ${name} | ${count(price)} | `));

		const sold = new Set(worlds.flatMap(({ spaceco }) => Object.keys(spaceco.shop)));
		const table = rigs.split('## Items')[1];

		expect([...table.matchAll(/^\| .+ \| (\d+) \| /gm)].map(([, price]) => Number(price)).sort()).toEqual(
			[...sold].map(name => items[name].price).sort(),
		);
	});

	test('every asteroid, with what it takes to get there', () => {
		const page = read('docs/worlds.md');

		expect(page.match(/^## /gm)).toHaveLength(worlds.length);
		worlds.forEach(({ name, summary, size, transportPrice, transportRequirements }) => {
			const section = page.split(`## ${name}\n`)[1]?.split('\n## ')[0];

			expect(section).toContain(`> "${summary}"`);
			expect(section).toContain(`**Size:** ${size}\n`);
			expect(section).toContain(`${count(transportPrice)} credits`);
			transportRequirements.forEach(([wanted, amount]) =>
				expect(section).toContain(
					wanted === 'xp'
						? `a market share of ${count(amount)}`
						: `${count(amount)} ${minerals[wanted].name.toLowerCase()} sold`,
				),
			);
		});
	});
});
