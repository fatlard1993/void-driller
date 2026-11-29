import { Body } from '@vanilla-bean/web-game-framework/ui/layout';

// The drifting starfield behind every view. Its own module, imported ahead of the router, because the router builds the
// first view as it loads
Body.backgroundImage = 'img/background.svg';
