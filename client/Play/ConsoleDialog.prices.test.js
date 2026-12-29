import { beforeAll, expect, mock, test } from 'bun:test';

import { setVerbosity } from '../../utils/logger.js';

// Importing the client connects its socket; this one stays closed
globalThis.WebSocket = class extends EventTarget {
	send() {}
	close() {}
};

setVerbosity(1);

const quiet = { info() {}, warning() {}, warn() {}, error() {}, debug() {} };

let gameContext;
let ConsoleDialog;
let Game;

beforeAll(async () => {
	// Phaser asks a canvas what it can do as it loads, and there is none here
	const stub = new Proxy(function () {}, {
		get: (target, key) => (key in target ? target[key] : stub),
		apply: () => stub,
	});
	mock.module('phaser', () => ({ default: stub }));

	({ default: gameContext } = await import('../shared/gameContext'));
	({ default: ConsoleDialog } = await import('./ConsoleDialog'));
	({ default: Game } = await import('../../server/Game.js'));
});

test("the console's cargo comes to what a sale pays, rock and pure each at its own market's price", async () => {
	const server = { games: {}, url: 'http://test', logger: quiet, socketBroadcast() {} };
	const game = new Game({ server, logger: quiet, worldName: 'L1: Training Shallows' });
	const { id } = game.addPlayer('Seller');

	game.afterBroadcast = () => {}; // an achievement's credits aren't the sale's
	game.world.spaceco.hull = { black: 5000, mineral_black: 1000 };
	game.players.update(id, _ => ({
		..._,
		position: { ...game.world.spaceco.position },
		hull: { black: 1, mineral_black: 2 },
	}));
	gameContext.serverState = JSON.parse(JSON.stringify(game.toClient()));
	gameContext.playerId = id;
	gameContext.players.clear();
	gameContext.players.set(id, JSON.parse(JSON.stringify(game.players.get(id))));

	const { elem } = new ConsoleDialog({ view: 'cargo' });
	await new Promise(resolve => setTimeout(resolve));

	const total = Number(elem.querySelector('.amount').textContent.replaceAll(',', ''));

	expect(game.spacecoSell(id).success).toBe(true);
	expect(total).toBe(game.players.get(id).credits);
});
