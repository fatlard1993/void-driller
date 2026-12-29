// The made-up games the pictures are taken in: every asteroid comes out of the game's own generator, from a seed, so a
// picture retaken is a picture of the same rock. Nobody's saves are read, and the drillers are callsigns.
import { playerAchievements, worlds } from '../constants';
import Game from '../server/Game';
import { setVerbosity } from '../utils/logger';

setVerbosity(-1);

// Every achievement is earned already, so none is announced over a picture
const EARNED = Object.fromEntries(playerAchievements.map(({ id }) => [id, true]));

/** What a random number is while `make` runs: the same ones each time for the same seed */
const seeded = (seed, make) => {
	const { random } = Math;
	let state = seed;

	Math.random = () => {
		state = (state + 0x6d2b79f5) | 0;

		let mixed = Math.imul(state ^ (state >>> 15), 1 | state);

		mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;

		return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
	};

	try {
		return make();
	} finally {
		Math.random = random;
	}
};

export const worldNamed = level => worlds.find(({ name }) => name.startsWith(`${level}:`)).name;

/**
 * One game as the server saves it
 * @param {object} scene - What is in it
 * @param {string} scene.id - The game's id
 * @param {string} scene.name - The contract's name
 * @param {string} scene.level - The asteroid's, 'L1' to 'L11C'
 * @param {number} scene.seed - Which asteroid of all the ones the level could be
 * @param {object[]} scene.drillers - Each driller's own fields over a new one's, `configuration` over the level's rig
 * @param {Function} [scene.arrange] - Changes the world before anyone lands: `({ world, cell })`
 * @returns {object} The save
 */
export const savedGame = ({ id, name, level, seed, drillers, arrange }) =>
	seeded(seed, () => {
		const game = new Game({
			name,
			worldName: worldNamed(level),
			server: { games: {}, gameBroadcast() {}, publish() {} },
		});

		arrange?.({ world: game.world, cell: (x, y) => game.world.grid[x][y] });

		const seats = drillers.map(({ configuration, ...own }, index) => {
			const { id: made } = game.addPlayer(own.name);

			if (configuration) {
				game.updatePlayerConfiguration(made, { ...game.players.get(made).configuration, ...configuration });
			}

			const player = game.players.get(made);
			const at = typeof own.position === 'function' ? own.position(game.world) : own.position;

			return {
				...player,
				health: player.maxHealth,
				fuel: player.maxFuel,
				achievements: EARNED,
				...own,
				position: at ?? player.position,
				id: `${id}-${index}`,
			};
		});

		game.players.clear();
		seats.forEach(seat => game.players.set(seat.id, seat));
		seats.forEach(seat => game.updatePlayerCargo(seat.id));

		const save = {
			...game.toSaveState(),
			id,
			secrets: Object.fromEntries(seats.map(seat => [seat.id, `made-up-${seat.id}`])),
		};

		game.dispose?.();

		return JSON.parse(JSON.stringify(save));
	});

/** Digs these cells out, as if a rig had been through: [x, y] or [x, from, to] for a shaft */
const dug =
	(...cuts) =>
	({ cell }) =>
		cuts.forEach(([x, from, to = from]) => {
			for (let y = from; y <= to; y++) Object.assign(cell(x, y), { ground: {}, items: [], hazards: [] });
		});

const rig = tier => ({ vehicle: tier, drill: tier, engine: tier });
const besideOutpost = ({ spaceco: { position } }) => ({ x: position.x - 1, y: position.y });

/** The seed each asteroid is pictured from */
export const ASTEROIDS = {
	L1: 1,
	L2: 2,
	L3: 2,
	L3B: 2,
	L4: 1,
	L5: 2,
	L6: 2,
	L7: 1,
	L7B: 2,
	L8: 2,
	L9: 2,
	L9B: 2,
	L10: 2,
	L11: 2,
	L11B: 2,
	L11C: 2,
};

const inTheRock = id => () =>
	savedGame({
		id,
		name: 'Kessler Belt Survey',
		level: 'L7',
		seed: 1,
		arrange: dug([61, 9, 20], [60, 21]),
		drillers: [
			{
				name: 'Nightdrill',
				configuration: rig('T8'),
				position: { x: 60, y: 21 },
				orientation: 'down_left_angle',
				hull: { purple: 14, pink: 4, mineral_purple: 9 },
			},
		],
	});

/** Every game a picture is taken in, by id */
export const scenes = {
	// One each, as a rig that digs in one picture would have moved in the next
	play: inTheRock('play'),
	dig: inTheRock('dig'),
	phone: inTheRock('phone'),
	charge: () =>
		savedGame({
			id: 'charge',
			name: 'Cold Spindle IV',
			level: 'L5',
			seed: 2,
			arrange: dug([11, 22], [12, 22], [13, 22], [14, 22], [15, 22], [16, 22], [17, 22], [18, 22], [19, 22]),
			drillers: [
				{
					name: 'Vaultfox',
					configuration: { ...rig('T6'), drill: 'T7' },
					position: { x: 19, y: 22 },
					items: { timed_charge: 3 },
				},
			],
		}),
	crew: () =>
		savedGame({
			id: 'crew',
			name: 'Dusty Anchor 12',
			level: 'L4',
			seed: 1,
			arrange: dug([47, 11, 17], [46, 17], [45, 17], [44, 17], [43, 17]),
			drillers: [
				{
					name: 'Nightdrill',
					configuration: rig('T5'),
					position: { x: 45, y: 17 },
					credits: 640,
					hull: { green: 22, yellow: 8, mineral_green: 6, mineral_teal: 3 },
					items: { oil: 2, battery: 2, repair_nanites: 1 },
				},
				{
					name: 'Stonecut',
					configuration: { vehicle: 'T4', drill: 'T5', engine: 'T5' },
					position: { x: 44, y: 17 },
					orientation: 'left',
					credits: 310,
					fuel: 2,
					hull: { yellow: 34, mineral_yellow: 12 },
					items: { repair_nanites: 2, spaceco_teleporter: 1 },
				},
			],
		}),
	outpost: () =>
		savedGame({
			id: 'outpost',
			name: 'Hollow Hammer Zeta',
			level: 'L3',
			seed: 2,
			arrange: ({ world }) => Object.assign(world.spaceco.hull, { white: 240, orange: 210, yellow: 214 }),
			drillers: [
				{
					name: 'Vaultfox',
					position: besideOutpost,
					credits: 1480,
					health: 41,
					fuel: 17,
					xp: 1204,
					hull: { yellow: 27, orange: 11, mineral_yellow: 19, mineral_orange: 4 },
				},
			],
		}),
	contact: () =>
		savedGame({
			id: 'contact',
			name: 'Silent Vane Alpha',
			level: 'L6',
			seed: 3,
			arrange: scene => {
				dug([26, 15, 25], [27, 25], [28, 25], [29, 25], [30, 25], [31, 25], [29, 24], [30, 24], [31, 24])(scene);
				scene.cell(30, 25).hazards.push({ type: 'alien', name: 'psykick_scout', orientation: 'left' });
			},
			drillers: [{ name: 'Nightdrill', configuration: rig('T8'), position: { x: 26, y: 24 } }],
		}),
	first: () =>
		savedGame({
			id: 'first',
			name: 'Dusty Badger 7',
			level: 'L1',
			seed: 1,
			drillers: [{ name: 'Rookie' }],
		}),
	...Object.fromEntries(
		Object.entries(ASTEROIDS).map(([level, seed]) => [
			level,
			() =>
				savedGame({
					id: level,
					name: 'Survey',
					level,
					seed,
					drillers: [
						{
							name: 'Survey',
							position: ({ spaceco: { position } }) => ({ x: position.x, y: position.y + 11 }),
						},
					],
				}),
		]),
	),
};
