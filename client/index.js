import { Page, appendStyles, theme } from '@vanilla-bean/components';

import './background';
import router from './router';
import { frameLoaderStyles, frameToolbarStyles } from './shared/frame';

import '@vanilla-bean/web-game-framework/client/socket';
import '@vanilla-bean/components/app/reloadOnBuild';

appendStyles(`
	@font-palette-values --void-driller-console-theme {
		font-family: 'FontWithASyntaxHighlighter';
		override-colors:
			0 ${theme.colors.white}, /* keywords */
			1 ${theme.colors.light(theme.colors.gray)}, /* comments */
			2 ${theme.colors.light(theme.colors.red)}, /* literals */
			3 ${theme.colors.light(theme.colors.orange)}, /* numbers */
			4 ${theme.colors.light(theme.colors.red)}, /* functions, [] */
			5 ${theme.colors.white}, /* others */
			6 ${theme.colors.black}, /* not in use */
			7 ${theme.colors.light(theme.colors.green)}, /* inside quotes, few chars */
			8 ${theme.colors.light(theme.colors.red)} /* quotes, tags */
	}
`);

appendStyles(frameToolbarStyles);
appendStyles(frameLoaderStyles);

new Page({ appendTo: document.body, append: router });
