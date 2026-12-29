/**
 * Shared pricing utilities for client and server consistency
 */

/**
 * Calculate scaled transport costs based on SpaceCo XP
 * @param {number} basePrice - Base transport price
 * @param {number} spacecoXp - Current SpaceCo experience points
 * @returns {number} Scaled transport cost
 */
export function getScaledTransportCost(basePrice, spacecoXp) {
	const scalingFactor = 1.0 + spacecoXp / 200000; // Up to 1.5x at 100k XP
	return Math.floor(basePrice * scalingFactor);
}

/**
 * Calculate scaled item prices based on SpaceCo XP
 * @param {number} basePrice - Base item price
 * @param {number} spacecoXp - Current SpaceCo experience points
 * @returns {number} Scaled item price
 */
export function getScaledItemPrice(basePrice, spacecoXp) {
	const scalingFactor = 1.0 + spacecoXp / 100000; // Up to 2x at 100k XP
	return Math.floor(basePrice * scalingFactor);
}

/**
 * What SpaceCo pays for one of a mineral: a credit less for every thousand of it already sold
 * @param {number} value - The mineral's value
 * @param {boolean} isPure - Pure mineral, rather than rock at half the value
 * @param {number} sold - How much of it, rock or pure, the contract has sold
 * @returns {number} Credits for each
 */
export function getMineralPrice(value, isPure, sold = 0) {
	return Math.max(0, Math.floor(isPure ? value : value / 2) - Math.floor(sold / 1000));
}

/**
 * What SpaceCo pays for an item: 70% of what it charges now
 * @param {number} basePrice - Base item price
 * @param {number} spacecoXp - Current SpaceCo experience points
 * @returns {number} Credits for each
 */
export function getItemResalePrice(basePrice, spacecoXp) {
	return Math.floor((getScaledItemPrice(basePrice, spacecoXp) * 7) / 10);
}

/**
 * What a service costs in whole credits, the last part of one charged as one
 * @param {number} units - Fuel or health
 * @param {number} pricePerUnit - Credits for each
 * @returns {number} Credits
 */
export function getServicePrice(units, pricePerUnit) {
	return Math.ceil(units * pricePerUnit - 1e-6); // a tank's float dust isn't a credit's worth
}

/**
 * Calculate scaled service costs (fuel, repair, rescue) based on SpaceCo XP
 * @param {number} spacecoXp - Current SpaceCo experience points
 * @returns {object} Object containing all scaled service costs
 */
export function getScaledServiceCosts(spacecoXp) {
	return {
		repairCostPerHealthPoint: Math.ceil(1.87 + spacecoXp / 10000), // 2 → 7 at 50k XP
		spacecoRepairCostPerHealthPoint: Math.ceil(14.4 + spacecoXp / 5000), // 15 → 25 at 50k XP
		rescueCost: Math.ceil(84.5 + spacecoXp / 1000), // 85 → 135 at 50k XP
		fuelPricePerUnit: {
			oil: Math.ceil(2.1 + spacecoXp / 25000), // 3 → 5 at 50k XP
			battery: Math.ceil(12.4 + spacecoXp / 15625), // 13 → 16 at 50k XP
			super_oxygen_liquid_nitrogen: Math.ceil(19.5 + spacecoXp / 10000), // 20 → 25 at 50k XP
		},
	};
}
