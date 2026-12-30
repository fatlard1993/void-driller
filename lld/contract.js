import { generateAsteroid } from '../server/generateAsteroid.js';
import { worlds } from '../constants/index.js';
import { validateMovement } from '../utils/movement.js';
import { setVerbosity } from '../utils/logger.js';

// What the documents' claims run in: a contract on a small asteroid drawn in the claim, with nothing saved and no server
// listening, and asteroids rolled from a seed. A document names this as its companion.

setVerbosity(-1);

const quiet = { info() {}, debug() {}, warning() {}, warn() {}, error() {} };

const rock = { '#': 'white', O: 'orange', G: 'green', R: 'red', K: 'black' };
const hazards = { '~': 'lava', '%': 'gas' };
const named = (names, value) => Object.keys(names).find(mark => names[mark] === value);

const cellFrom = mark => ({
	ground: rock[mark] ? { type: rock[mark] } : {},
	items: [],
	hazards: hazards[mark] ? [{ type: hazards[mark] }] : [],
});

const markOf = ({ ground, hazards: [hazard] }) => named(hazards, hazard?.type) ?? named(rock, ground?.type) ?? '.';

const driller = {
	orientation: 'right',
	configuration: { vehicle: 'T1', drill: 'T1', engine: 'T1' },
	credits: 0,
	xp: 0,
	health: 25,
	maxHealth: 25,
	fuel: 25,
	maxFuel: 25,
	fuelEfficiency: 1,
	cargo: 0,
	maxCargo: 20,
	maxItemSlots: 6,
	torque: 175,
	moving: false,
	achievements: {},
};

const stats = () => ({
	tilesMoved: 0,
	tilesDug: 0,
	deepestDepthReached: 0,
	itemsUsed: {},
	modulesEquipped: 0,
	totalConsumedFuel: 0,
	outOfFuelEvents: 0,
	emergencyTeleports: 0,
	oreTypesCollected: {},
	creditsEarned: 0,
	creditsSpent: 0,
	asteroidsVisited: 0,
	alienEncounters: 0,
	tradesCompleted: 0,
	worldsVisited: {},
});

// mulberry32: the same rolls for the same seed
const rollsFrom = seed => () => {
	seed = (seed + 0x6d2b79f5) | 0;
	let mixed = Math.imul(seed ^ (seed >>> 15), 1 | seed);
	mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;

	return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
};

const rolling = (random, run) => {
	const real = Math.random;

	Math.random = random;
	try {
		return run();
	} finally {
		Math.random = real;
	}
};

/**
 * A contract drawn as rows of rock: # O G R K are tritanium, duranium, byzanium, adamantite and quadium, ~ is lava, % is
 * gas and . is open. One rig, `me`, is at `at`; the outpost is out of the way at the top left unless it's placed.
 */
export default class Contract {
	constructor({ Game, map = ['....', '....', '####'], at = [2, 1], rig = {}, outpost = [0, 0], spaceco = {} }) {
		const [first] = worlds;
		const world = {
			name: first.name,
			width: map[0].length,
			depth: map.length,
			airGap: 0,
			grid: [...map[0]].map((_, x) => map.map(row => cellFrom(row[x]))),
			transports: Object.fromEntries(
				worlds.map(({ name, transportPrice, transportRequirements }) => [
					name,
					{ price: transportPrice, requirements: transportRequirements },
				]),
			),
			transportPrice: first.transportPrice,
			config: first,
			newPlayer: first.newPlayer,
			spaceco: {
				position: { x: outpost[0], y: outpost[1] },
				health: 9,
				xp: 0,
				hull: {},
				achievements: {},
				stats: {
					itemsSold: 0,
					creditsEarned: 0,
					creditsSpent: 0,
					fuelSold: 0,
					repairsSold: 0,
					transportsCompleted: 0,
					levelsVisited: {},
				},
				shop: {},
				vehicles: [],
				drills: [],
				engines: [],
				parts: [],
				...spaceco,
			},
		};

		this.heard = [];
		this.game = new Game({
			server: { games: {}, logger: quiet, socketBroadcast: event => this.heard.push(structuredClone(event)) },
			logger: quiet,
			saveState: { world, players: [] },
		});
		// Achievements pay credits of their own, which would blur a price
		this.game.afterBroadcast = () => {};
		this.join('me', at, rig);
	}

	join(id, [x, y], rig = {}) {
		this.game.players.set(id, {
			...driller,
			hull: {},
			items: {},
			stats: stats(),
			...rig,
			id,
			name: id,
			position: { x, y },
		});
	}

	get me() {
		return this.game.players.get('me');
	}

	get at() {
		return `${this.me.position.x},${this.me.position.y}`;
	}

	get map() {
		const { grid, depth } = this.game.world;

		return Array.from({ length: depth }, (_, y) => grid.map(column => markOf(column[y])).join(''));
	}

	get outpost() {
		return this.game.world.spaceco;
	}

	cell(x, y) {
		return this.game.world.grid[x][y];
	}

	/** The rig sets off through these cells: the first at once, and one each half second after */
	drive(...cells) {
		this.game.movePlayer(
			'me',
			cells.map(([x, y]) => ({ x, y })),
		);
	}

	/** The same, with every chance that could come up coming up on the first step */
	driveUnlucky(...cells) {
		rolling(
			() => 0,
			() => this.drive(...cells),
		);
	}

	/** What the page says of this path before it's sent: 'fine', or why its first bad cell is refused */
	preview(...cells) {
		const path = cells.map(([x, y]) => ({ x, y }));
		const refused = path
			.map((targetPosition, step) =>
				validateMovement({
					player: this.me,
					targetPosition,
					currentPath: path.slice(0, step),
					grid: this.game.world.grid,
				}),
			)
			.find(({ valid }) => !valid);

		return refused?.reason ?? 'fine';
	}

	/** Every cell a hazard has spread to so far */
	reached(update) {
		return this.heard
			.filter(event => event.update === update)
			.flatMap(({ addedLava, addedGas }) => addedLava ?? addedGas);
	}

	count(update) {
		return this.heard.filter(event => event.update === update).length;
	}

	/** An asteroid rolled from a seed, on L1's plan but for what's given */
	static asteroid(plan = {}, seed = 1) {
		return rolling(rollsFrom(seed), () => generateAsteroid({ ...worlds[0], ...plan }));
	}

	static cells({ grid }) {
		return grid.flatMap((column, x) => column.map((cell, y) => ({ ...cell, x, y })));
	}

	/** Where an asteroid has an item, by its name */
	static withItem(asteroid, item) {
		return Contract.cells(asteroid).filter(({ items }) => items.some(({ name }) => name === item));
	}

	/** Each open run of a column, top to bottom, as ~ lava, % gas and . air */
	static shafts({ grid }) {
		return grid.flatMap(column =>
			column
				.map(({ ground, hazards }) => (ground?.type ? '#' : markOf({ hazards })))
				.join('')
				.split('#')
				.filter(Boolean),
		);
	}

	/** The patterns whose cells carry their vein's index, each drawn as the second vein of an asteroid of its own */
	static marking(...patterns) {
		return patterns.filter(pattern => {
			const veins = [
				{ color: 'orange', density: 2, size: 1, yield: 1 },
				{ color: 'black', density: 12, size: 2, yield: 1, pattern },
			];
			const drawn = Contract.cells(Contract.asteroid({ ground: { base: 'white', veins } })).filter(
				({ ground }) => ground?.type === 'black',
			);

			return drawn.length > 0 && drawn.every(({ ground }) => ground.veinIndex === 1);
		});
	}
}
