import { docsPage } from '@vanilla-bean/components/app/docsPage';

import icon from './icon.svg';

// On GitHub, which strips players, a clip is a link; here it plays where it stands, and downloads nothing until asked
document.querySelectorAll('#plain-page a[href$=".mp3"]').forEach(link => {
	const player = Object.assign(document.createElement('audio'), { controls: true, preload: 'none', src: link.href });

	player.setAttribute('aria-label', link.textContent);
	player.style.cssText = 'display: block; width: 100%; max-width: 420px; margin-top: 6px;';
	link.after(player);
	link.replaceWith(link.textContent);
});

// Someone who asked for less motion gets a moving picture's first frame
if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
	document.querySelectorAll('#plain-page img:is([src$="dig.webp"], [src$="charge.webp"])').forEach(async moving => {
		const canvas = document.createElement('canvas');

		await moving.decode();
		Object.assign(canvas, { width: moving.naturalWidth, height: moving.naturalHeight });
		canvas.getContext('2d').drawImage(moving, 0, 0);
		moving.src = canvas.toDataURL('image/png');
	});
}

docsPage({ icon });
