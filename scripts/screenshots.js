// The pictures in the README and docs/, taken from a throwaway server in Chrome. Its saves are the made-up games of
// screenshotScene.js, in a temporary folder on a port of its own: the real save file is never opened. A shot that shows
// this computer's address, name or user fails rather than being saved.
//
//   bun run screenshots               every shot, into img/
//   bun run screenshots play dig      only the shots named
//
// It needs Chrome (or CHROME, set to where one is) and, for the moving pictures, ffmpeg.
import { AsyncLocalStorage } from 'async_hooks';
import { mkdir, mkdtemp, rm } from 'fs/promises';
import os from 'os';
import path from 'path';

import puppeteer from 'puppeteer-core';

import { vehicles } from '../constants';

import { ASTEROIDS, scenes } from './screenshotScene';

const ROOT = path.join(import.meta.dir, '..');
const IMG = path.join(ROOT, 'img');
const AT_ONCE = 3;
const DESKTOP = { width: 1280, height: 720 };
const PHONE = { width: 390, height: 780, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const TILE = 64;
// What the server gives a rig for each tile, in ms
const STEP = 500;
const CHROMES = [
	process.env.CHROME,
	'/usr/bin/google-chrome',
	'/usr/bin/chromium',
	'/usr/bin/chromium-browser',
	'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];
// What a phone would open to join, in place of this computer's own address
const MADE_UP_ADDRESS = 'http://void-driller.local:1040';

// In place of the game's hundreds of MB of sound, which a picture doesn't need: a WAV header and no samples to speak of
const SILENCE = Buffer.from(
	'524946462600000057415645666d74201000000001000100401f0000803e0000020010006461746102000000' + '0000',
	'hex',
);

const wanted = process.argv.slice(2);
const folder = await mkdtemp(path.join(os.tmpdir(), 'void-driller-screenshots-'));

const freePort = async () => {
	const probe = Bun.serve({ port: 0, fetch: () => new Response() });
	const { port } = probe;

	await probe.stop(true);

	return port;
};

const startServer = async games => {
	const port = await freePort();
	const database = path.join(folder, 'saves.json');

	await Bun.write(database, JSON.stringify({ games }));

	const server = Bun.spawn(['bun', 'server/index.js', '--port', String(port), '--database', database], {
		cwd: ROOT,
		env: { ...process.env, NODE_ENV: 'production', HOME: folder },
		stdout: 'ignore',
		stderr: 'inherit',
	});
	const url = `http://localhost:${port}`;

	for (let tries = 0; tries < 100; tries++) {
		if (await fetch(url).catch(() => null)) return { url, stop: () => (server.kill(), server.exited) };
		await Bun.sleep(100);
	}

	server.kill();
	throw new Error("The server didn't start");
};

/** Runs `takes` a few at a time */
const eachOf = async (entries, take) => {
	const queue = [...entries];

	await Promise.all(
		Array.from({ length: AT_ONCE }, async () => {
			while (queue.length) await take(...queue.shift());
		}),
	);
};

let server;
let browser;
let cleaning;

const cleanUp = () =>
	(cleaning ??= (async () => {
		await browser?.close();
		await server?.stop();
		await rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
	})());

for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => cleanUp().finally(() => process.exit(1)));

const addresses = Object.values(os.networkInterfaces())
	.flat()
	.filter(({ internal }) => !internal)
	.map(({ address }) => address);
const secrets = [...addresses, os.hostname(), os.userInfo().username].map(
	secret => new RegExp(`(?<![\\w.])${secret.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w.])`, 'i'),
);

/** Fails when the page shows something of this computer's own */
const checkPrivate = async page => {
	const shown = await page.evaluate(() =>
		[document.body.outerHTML, ...[...document.querySelectorAll('input')].map(({ value }) => value)].join('\n'),
	);
	const secret = secrets.find(each => each.test(shown));

	if (secret) throw new Error(`The page shows something of this computer's own: ${secret}`);
};

const contexts = new AsyncLocalStorage();

/** Takes a shot, and closes every page it opened: one left open goes on drawing its game */
const closingPages = take =>
	contexts.run([], async () => {
		try {
			return await take();
		} finally {
			await Promise.all(contexts.getStore().map(context => context.close()));
		}
	});

/** A page that only ever hears from the throwaway server */
const newPage = async (viewport = DESKTOP) => {
	const context = await browser.createBrowserContext();
	const page = await context.newPage();

	contexts.getStore().push(context);

	page.setDefaultTimeout(40_000);
	await page.setViewport(viewport);
	await page.setRequestInterception(true);
	page.on('request', request => {
		const { origin, pathname } = new URL(request.url());

		if (request.url().startsWith('http') && origin !== server.url) return request.abort();
		if (pathname.endsWith('.wav')) return request.respond({ contentType: 'audio/wav', body: SILENCE });
		if (pathname === '/join-url') {
			return request.respond({ contentType: 'application/json', body: JSON.stringify({ url: MADE_UP_ADDRESS }) });
		}

		return request.continue();
	});
	page.on('pageerror', error => console.error(`A page failed: ${error.message}`));

	return page;
};

/** The game `id` open as the driller in `seat`, once its rig is on the screen */
const play = async (id, { seat = 0, scale = 1, briefed = true, viewport, view = 'play' } = {}) => {
	const page = await newPage(viewport);
	const world = games[id].world.name;

	await page.evaluateOnNewDocument(
		({ id, seat, scale, seen }) => {
			localStorage.setItem(`wgf.seat.${id}`, `${id}-${seat}`);
			localStorage.setItem(`wgf.secret.${id}-${seat}`, `made-up-${id}-${seat}`);
			localStorage.setItem('scale', String(scale));
			localStorage.setItem('briefings', JSON.stringify(seen));
		},
		{ id, seat, scale, seen: briefed ? { [world]: true } : {} },
	);
	await page.goto(`${server.url}/#/${view}/${id}`);
	await page.waitForSelector('canvas');
	if (view === 'play') {
		await page.waitForFunction(() => document.body.innerText.includes('SYSTEM BOOT'));
		await page.waitForFunction(() => !document.body.innerText.includes('SYSTEM BOOT'));
	}
	await Bun.sleep(700);

	return page;
};

const driller = async (id, seat = 0) => {
	const { players } = await (await fetch(`${server.url}/games/${id}`)).json();

	return players.find(player => player.id === `${id}-${seat}`);
};

/** Where a cell is on the page, for a rig standing at `from`: the camera keeps the rig in the canvas's middle */
const pointAt = async (page, from, cell, scale = 1) => {
	const canvas = await (await page.$('canvas')).boundingBox();

	return [
		canvas.x + canvas.width / 2 + (cell.x - from.x) * TILE * scale,
		canvas.y + canvas.height / 2 + (cell.y - from.y) * TILE * scale,
	];
};

/** Draws a path from the rig through `cells`, [x, y] each, as a hand would; `release` sets the rig going */
const dragPath = async (page, id, cells, { scale = 1, release = true, pace = 90 } = {}) => {
	const { position } = await driller(id);

	await page.mouse.move(...(await pointAt(page, position, position, scale)));
	await page.mouse.down();
	for (const [x, y] of cells) {
		await page.mouse.move(...(await pointAt(page, position, { x, y }, scale)), { steps: 2 });
		await Bun.sleep(pace);
	}
	if (release) await page.mouse.up();
};

const press = async (page, text, scope = 'body') => {
	const button = await page.waitForFunction(
		(wantedText, within) =>
			[...document.querySelectorAll(`${within} button, ${within} a, ${within} [role="tab"]`)].findLast(
				each => each.checkVisibility() && each.textContent.trim() === wantedText,
			),
		{},
		text,
		scope,
	);

	await button.asElement().click();
	await Bun.sleep(300);
};

const boxOf = async (page, selector) => {
	const { x, y, width, height } = await (await page.waitForSelector(selector)).boundingBox();

	return { x, y, width, height };
};

const picture = async (page, options) => {
	await checkPrivate(page);

	return page.screenshot(options);
};

const dialogShot = async page => {
	await page.mouse.move(2, 2);
	await Bun.sleep(600);

	return picture(page, { type: 'webp', quality: 88, clip: await boxOf(page, 'dialog[open]') });
};

const offer = async (page, { credits, item, mineral }) => {
	const fill = async (selector, act) => {
		await act(await page.waitForSelector(`dialog[open] ${selector}`));
		await Bun.sleep(700);
	};

	if (credits) {
		await fill('.credits-input', async input => {
			await input.click({ count: 3 });
			await input.type(String(credits));
			await page.keyboard.press('Tab');
		});
	}
	for (const value of [item, mineral].filter(Boolean)) {
		await fill(`select:has(option[value="${value}"])`, select => select.select(value));
	}
};

/** Presses the Trade tag over the outpost, from beside it */
const openOutpost = async (id, options) => {
	const page = await play(id, options);
	const { position } = await driller(id);
	const { x, y } = games[id].world.spaceco.position;

	await page.mouse.click(...(await pointAt(page, position, { x, y: y - 2.5 })));
	await page.waitForSelector('dialog[open]');

	return page;
};

/**
 * What `act` looks like, as a moving WebP: Chrome's own frames with the time each was up
 * @param {object} page - The page
 * @param {Function} act - What happens in it
 * @param {object} [options] - Options
 * @param {object} [options.crop] - The part of the page to keep, { x, y, width, height }
 * @param {number} [options.width] - How wide the picture is
 * @param {number} [options.fps] - Its frames a second
 * @param {number} [options.quality] - WebP's
 * @returns {Promise<Buffer>} The picture
 */
const film = async (page, act, { crop, width = 640, fps = 9, quality = 32 } = {}) => {
	await page.bringToFront();

	const reel = await mkdtemp(path.join(folder, 'film-'));
	const session = await page.createCDPSession();
	const frames = [];
	const writing = [];

	session.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
		const file = path.join(reel, `${String(frames.length).padStart(5, '0')}.jpg`);

		frames.push({ file, at: metadata.timestamp });
		writing.push(Bun.write(file, Buffer.from(data, 'base64')));
		session.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
	});
	await session.send('Page.startScreencast', { format: 'jpeg', quality: 95 });
	await act();
	await session.send('Page.stopScreencast');
	await checkPrivate(page);
	await Promise.all(writing);
	if (!frames.length) throw new Error('Chrome sent no frames');

	const list = frames
		.map(({ file, at }, index) => `file '${file}'\nduration ${((frames[index + 1]?.at ?? at + 0.1) - at).toFixed(4)}`)
		.join('\n');
	const out = path.join(reel, 'film.webp');

	await Bun.write(path.join(reel, 'list.txt'), list);

	const cut = crop ? `crop=${[crop.width, crop.height, crop.x, crop.y].map(Math.round).join(':')},` : '';
	const { exitCode, stderr } = Bun.spawnSync([
		...['ffmpeg', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(reel, 'list.txt')],
		...['-vf', `fps=${fps},${cut}scale=${width}:-2:flags=lanczos`],
		...['-c:v', 'libwebp_anim', '-loop', '0', '-quality', String(quality), '-compression_level', '3', out],
	]);

	if (exitCode) throw new Error(`ffmpeg: ${stderr.toString().slice(-600)}`);

	return Buffer.from(await Bun.file(out).arrayBuffer());
};

/** The canvas below the toolbar and the gauges */
const rock = async page => {
	const { x, y, width, height } = await boxOf(page, 'canvas');

	return { x, y: y + 44, width, height: height - 44 };
};

/** A page of the game's own sprites, laid out by `body` */
const sheet = async (viewport, body) => {
	const page = await newPage(viewport);

	await page.setContent(
		`<style>
			body { margin: 0; background: #05070d url(${server.url}/img/background.svg); color: #dfe8e6; font: 14px/1.3 monospace; }
			.sprite { image-rendering: pixelated; }
			.name { display: inline-block; width: 120px; padding: 4px 0; background: #05070d; }
		</style>${body}`,
	);
	await page.waitForNetworkIdle();

	return page;
};

// No further than the screen: a pointer that leaves the canvas lets go of the path
const DIG = [
	[60, 22],
	[60, 23],
	[61, 24],
	[61, 25],
	[62, 26],
];

const shots = {
	// The rig in the rock between a lava pool and a cavern, with its next path drawn
	'play.png': async () => {
		const page = await play('play');

		await dragPath(page, 'play', DIG.slice(0, 4), { release: false });
		await Bun.sleep(400);

		return picture(page);
	},

	'dig.webp': async () => {
		const page = await play('dig');

		return film(
			page,
			async () => {
				await dragPath(page, 'dig', DIG);
				await Bun.sleep(DIG.length * STEP + 1000);
			},
			{ crop: await rock(page) },
		);
	},

	'charge.webp': async () => {
		const page = await play('charge');

		await press(page, 'Console');
		await press(page, 'Items', 'dialog[open]');

		await press(page, 'Use', 'dialog[open]');

		return film(page, () => Bun.sleep(6500), { crop: await rock(page) });
	},

	...Object.fromEntries(
		['Sell', 'Upgrade', 'Shop', 'Transport'].map(tab => [
			`spaceco-${tab.toLowerCase()}.webp`,
			async () => {
				const page = await openOutpost('outpost');

				await press(page, tab, 'dialog[open]');

				return dialogShot(page);
			},
		]),
	),

	'outpost.webp': async () => picture(await play('outpost'), { type: 'webp', quality: 85 }),

	'console.webp': async () => {
		const page = await play('outpost');

		await press(page, 'Console');
		await press(page, 'Status', 'dialog[open]');

		return dialogShot(page);
	},

	'briefing.webp': async () => {
		const page = await play('first', { briefed: false });

		await page.waitForFunction(() => document.querySelector('dialog[open]')?.innerText.includes('TRAINING SHALLOWS'));

		return dialogShot(page);
	},

	'trade.webp': async () => {
		const [mine, theirs] = await Promise.all([play('crew'), play('crew', { seat: 1 })]);

		for (const page of [mine, theirs]) {
			const { x, y, width, height } = await boxOf(page, 'canvas');

			await page.mouse.click(x + width / 2, y + height / 2 - 80);
			await page.waitForSelector('dialog[open]');
		}
		await offer(theirs, { credits: 120, item: 'spaceco_teleporter' });
		await offer(mine, { credits: 0, item: 'oil', mineral: 'mineral_green' });

		await mine.waitForFunction(() => !document.body.innerText.includes('updated their offer'));

		return dialogShot(mine);
	},

	'crew.webp': async () => picture(await play('crew'), { type: 'webp', quality: 85 }),

	'contact.webp': async () => {
		const page = await play('contact');

		await dragPath(page, 'contact', [
			[26, 25],
			[27, 25],
		]);
		await page.waitForFunction(() => document.body.innerText.includes('says:'), { timeout: 15_000 });
		await Bun.sleep(400);

		return picture(page, { type: 'webp', quality: 85 });
	},

	// The whole asteroid on a TV, with the transport ship towing the code to join by
	'watch.webp': async () => {
		const page = await play('crew', { view: 'watch' });

		await Bun.sleep(6000);

		return picture(page, { type: 'webp', quality: 85 });
	},

	'phone.webp': async () => {
		const page = await play('phone', { viewport: PHONE, scale: 0.8 });

		return picture(page, { type: 'webp', quality: 80 });
	},

	'rigs.webp': async () => {
		const page = await sheet(
			{ width: 1280, height: 420 },
			`<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:18px 0;padding:22px 8px;text-align:center">${Object.values(
				vehicles,
			)
				.map(
					({ name, spriteIndex }) =>
						`<div><div class="sprite" style="width:128px;height:128px;margin:0 auto;background:url(${server.url}/img/vehicles.png) -${spriteIndex * 128}px 0/${128 * 14}px 128px"></div><span class="name">${name}</span></div>`,
				)
				.join('')}</div>`,
		);

		return picture(page, { type: 'webp', quality: 90 });
	},
	...Object.fromEntries(
		Object.keys(ASTEROIDS).map(level => [
			`worlds/${level}.webp`,
			async () => {
				const page = await play(level, { scale: 0.3 });

				return picture(page, { type: 'webp', quality: 72, clip: { ...(await rock(page)), scale: 0.7 } });
			},
		]),
	),
};

const asked = Object.entries(shots).filter(
	([name]) => !wanted.length || wanted.some(each => name === each || name.replace(/\.\w+$/, '') === each),
);
const games = Object.fromEntries(Object.entries(scenes).map(([id, make]) => [id, make()]));

try {
	if (!asked.length)
		throw new Error(`No shot is named ${wanted.join(', ')}: there are ${Object.keys(shots).join(', ')}`);

	server = await startServer(games);
	browser = await puppeteer.launch({
		executablePath: CHROMES.find(candidate => candidate && Bun.file(candidate).size),
		userDataDir: path.join(folder, 'chrome'),
		env: { ...process.env, TMPDIR: folder, TZ: 'UTC' },
		pipe: true,
		args: [
			'--lang=en-US',
			'--mute-audio',
			'--use-angle=vulkan',
			'--ignore-gpu-blocklist',
			'--enable-unsafe-swiftshader',
			'--disable-renderer-backgrounding',
			'--disable-backgrounding-occluded-windows',
			'--disable-background-timer-throttling',
		],
	});
	await mkdir(path.join(IMG, 'worlds'), { recursive: true });

	await eachOf(asked, async (name, take) => {
		const started = Date.now();
		const taken = await closingPages(take).catch(error => {
			throw new Error(`${name}: ${error.message}`, { cause: error });
		});

		await Bun.write(path.join(IMG, name), taken);
		console.log(`img/${name}: ${Math.round(taken.length / 1024)} KB, ${((Date.now() - started) / 1000).toFixed(1)}s`);
	});
} catch (error) {
	console.error(error.message);
	process.exitCode = 1;
} finally {
	await cleanUp();
}
