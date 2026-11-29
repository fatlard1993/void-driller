import { styled, throttle, debounce } from '@vanilla-bean/components';
import Phaser from 'phaser';

import socket from '@vanilla-bean/web-game-framework/client/socket';

import gameContext, { teardownGame } from '../shared/gameContext';
import audioPlayer from '../shared/AudioPlayer';
import DebugLog from '../shared/DebugLog';
import { onKeyDown, onKeyUp, onPointerDown, onPointerMove, onPointerOut, onPointerUp } from './inputs';
import GameScene from './GameScene';
import setupEventRouter from './eventRouter';
import { refetchGame } from './reconcile';

export default class Game extends (styled.Component`
	position: relative;
	height: 100%;
	width: 100%;

	/* Ensure proper mobile display */
	& canvas {
		display: block !important;
		width: 100% !important;
		height: 100% !important;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
		-webkit-touch-callout: none;
		-webkit-tap-highlight-color: transparent;
		background: transparent !important;
		position: relative !important;
		z-index: 1 !important;
	}
`) {
	constructor(options = {}) {
		super({ ...options, autoRender: false });

		// Initialize debug log component
		// Inside the game, so it goes with it; fixed, so it still lies over the screen when the Debug setting shows it
		this.debugLog = new DebugLog({ appendTo: this });

		try {
			gameContext.game = new Phaser.Game({
				type: Phaser.AUTO,
				parent: this.elem,
				width: window.innerWidth,
				height: window.innerHeight,
				scene: GameScene,
				transparent: true, // Transparent to show page background (stars)
				backgroundColor: 'rgba(0,0,0,0)', // Transparent background
				audio: {
					disableWebAudio: false,
					noAudio: false,
				},
			});

			setTimeout(() => {
				if (window.debugLog) window.debugLog('Phaser.Game created');
			}, 200);

			gameContext.game.events.once('ready', () => {
				if (window.debugLog) {
					window.debugLog('Phaser ready event fired');
					window.debugLog(`Canvas element: ${!!gameContext.game.canvas}`);

					if (gameContext.game.canvas) {
						const canvas = gameContext.game.canvas;
						window.debugLog(`Canvas dimensions: ${canvas.width}x${canvas.height}`);
						window.debugLog(`Canvas computed display: ${getComputedStyle(canvas).display}`);
						window.debugLog(`Canvas parent exists: ${!!canvas.parentElement}`);
					}
				}
				gameContext.scene = gameContext.game.scene.scenes[0];

				const resumeAudio = () => {
					if (gameContext.scene?.sound?.context) {
						gameContext.scene.sound.context.resume();
					}
					document.removeEventListener('pointerdown', resumeAudio);
					document.removeEventListener('keydown', resumeAudio);
				};
				document.addEventListener('pointerdown', resumeAudio);
				document.addEventListener('keydown', resumeAudio);

				setTimeout(() => {
					this.render();
					if (window.debugLog) {
						window.debugLog(`Phaser scene ready: ${!!gameContext.scene}`);
					}
				}, 300);
			});
		} catch (error) {
			setTimeout(() => {
				if (window.debugLog) window.debugLog('Phaser creation failed: ' + error.message);
			}, 200);
		}
	}

	build() {
		// Debug log initial system state
		if (window.debugLog) {
			window.debugLog('Game render() called');
			window.debugLog(`Window size: ${window.innerWidth}x${window.innerHeight}`);
			window.debugLog(`Game element: ${this.elem ? 'exists' : 'missing'}`);
			window.debugLog(`Phaser game: ${gameContext.game ? 'exists' : 'missing'}`);
		}

		// Setup EventRouter for all game events
		const eventRouter = setupEventRouter();
		this.addCleanup('eventRouter', () => eventRouter.destroy());

		// Broadcasts missed while the socket was down are not replayed: enterGame's fresh view brings the players and the
		// outpost back, and the grid, which views leave out, comes with a fetch of the whole game
		let connected = socket.readyState === socket.OPEN;
		const onOpen = () => {
			if (connected) refetchGame();
			connected = true;
		};
		socket.addEventListener('open', onOpen);
		this.addCleanup('reconnect', () => socket.removeEventListener('open', onOpen));

		// The canvas fills the view's body, below its toolbar
		const fit = new ResizeObserver(
			debounce(
				() => this.elem.clientHeight && gameContext.game.scale.resize(window.innerWidth, this.elem.clientHeight),
			),
		);
		fit.observe(this.elem);
		this.addCleanup('fit', () => fit.disconnect());
		this.addCleanup('phaser', () => {
			audioPlayer.stop();
			teardownGame();
		});

		gameContext.scene.input.on('pointerdown', onPointerDown);
		gameContext.scene.input.on('pointermove', throttle(onPointerMove, 30));
		gameContext.scene.input.on('pointerup', onPointerUp);
		gameContext.scene.input.on('gameout', onPointerOut);

		gameContext.scene.input.keyboard.on('keydown', onKeyDown);
		gameContext.scene.input.keyboard.on('keyup', onKeyUp);
	}
}
