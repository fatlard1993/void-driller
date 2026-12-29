import { getSurroundingRadius } from '../utils';
import { gameLog } from '../utils/logger.js';

export const explode = ({ game, position, radius, playerId = null }) => {
	gameLog.info('Explosion triggered', { position, radius, playerId });

	const playersToFall = [];

	// First pass: check for chain reactions before destruction (minerals are destroyed, not collected)
	const chainReactions = [];
	getSurroundingRadius(position, radius).forEach(({ x, y }) => {
		if (game.world.grid[x]?.[y]) {
			const cell = game.world.grid[x][y];

			// Check for chain reactions from items
			cell.items.forEach(item => {
				game.dropDetonators({ x, y }, item.name);

				const isFuel = ['oil', 'battery', 'super_oxygen_liquid_nitrogen'].includes(item.name);
				const isExplosive = ['timed_charge', 'remote_charge'].includes(item.name);
				const isImplosive = ['gravity_charge', 'void_implosion'].includes(item.name);

				if ((isFuel || isExplosive || isImplosive) && !(x === position.x && y === position.y)) {
					chainReactions.push({ x, y, item: item.name });
				}
			});
		}
	});

	// Second pass: destroy everything
	getSurroundingRadius(position, radius).forEach(({ x, y }) => {
		if (game.world.grid[x]?.[y]) {
			game.world.grid[x][y] = { ground: {}, items: [], hazards: [] };
		}

		if (game.world.spaceco.position.x === x && game.world.spaceco.position.y === y) {
			game.world.spaceco.health = Math.max(0, game.world.spaceco.health - 1);
		}

		game.players.forEach(player => {
			if (player.position.x === x && player.position.y === y) playersToFall.push(player.id);
		});
	});

	game.broadcast('explodeBomb', { radius, position, playerId });

	game.spacecoFall();

	playersToFall.forEach(playerId => game.playerFall(playerId));

	// Check for additional players who lost wheel support due to explosion (multiple times with delays)
	game.checkForPlayerFalls();
	game.after(100, () => game.checkForPlayerFalls());
	game.after(300, () => game.checkForPlayerFalls());

	// Check for lava adjacent to explosion area that should spill into newly opened spaces
	getSurroundingRadius(position, radius + 1).forEach(({ x, y }) => {
		const cell = game.world.grid[x]?.[y];
		if (cell?.hazards?.some(h => h.type === 'lava')) {
			// Trigger lava spilling from this position
			game.after(200, () => game.spillLava({ x, y }));
		}
	});

	// Trigger chain reactions with delay for visual effect
	chainReactions.forEach(({ x, y, item }) => {
		game.after(200, () => {
			// Only explode if the position still exists and is valid
			if (game.world.grid[x]?.[y]) {
				if (item === 'gravity_charge') {
					// Chain reactions award to original triggering player
					game.implode({
						position: { x, y },
						radius: 4,
						playerId: playerId, // Pass through original player
						implosionType: 'gravity',
					});
				} else if (item === 'void_implosion') {
					game.implode({
						position: { x, y },
						radius: 6,
						playerId: playerId, // Pass through original player
						implosionType: 'void',
					});
				} else {
					// Standard explosion for fuel items and explosive charges
					explode({ game, position: { x, y }, radius: 3, playerId });
				}
			}
		});
	});
};
