#!/usr/bin/env bun

import os from 'os';
import path from 'path';

import Argi from 'argi-cli';

import { Server } from '@vanilla-bean/web-game-framework';
import { serverLog, setVerbosity } from '../utils/logger.js';

import { handleDevCommand } from './devConsole.js';
import Game from './Game';
import router from './router';

const { options } = new Argi({
	options: {
		database: {
			type: 'string',
			alias: 'd',
			defaultValue: path.join(os.homedir(), '.void-driller.json'),
			description: 'Database json file to use',
		},
		port: {
			type: 'number',
			alias: 'p',
			defaultValue: 1040,
		},
		verbosity: {
			type: 'number',
			alias: 'v',
			defaultValue: process.env.NODE_ENV === 'production' ? 1 : 3,
			description: 'How much is logged: -1 nothing, 0 errors and warnings, 1 what happens too, 2 and 3 more detail',
		},
	},
});

// Set logger verbosity based on options
setVerbosity(options.verbosity);

// The Server owns the way out: a stop or a crash writes every game's pending save first (its flush)
const server = new Server({
	port: options.port,
	database: options.database,
	verbosity: options.verbosity,
	Game,
	router,
	logger: serverLog,
	devConsole: handleDevCommand,
});

await server.ready;

serverLog.info('Server started', {
	url: server.url.href,
	database: options.database,
	verbosity: options.verbosity,
	nodeEnv: process.env.NODE_ENV,
});

export default server;
