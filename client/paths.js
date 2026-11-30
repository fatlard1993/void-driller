import { href, pathsWith } from '@vanilla-bean/web-game-framework/client';

/** The app's routes: the framework's, with the dev tools' own; the router is built from these, and so is every link */
export const paths = pathsWith({ dev: '/dev' });

export { href };
