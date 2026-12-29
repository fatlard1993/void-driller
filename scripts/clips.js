// The few seconds of the game's own sound the site plays, cut from its wavs into small mp3s in site/audio/. It needs ffmpeg.
//
//   bun run clips
import path from 'path';

const ROOT = path.join(import.meta.dir, '..');

// `to` falls in a pause, so no word is cut
const clips = {
	slogan: { from: 'client/audio/alert_spaceco_slogan.wav' },
	briefing: { from: 'docs/briefings/audio/L1_Training_Shallows_briefing.wav', to: 34.6 },
	bulletin: { from: 'docs/briefings/audio/L1_Training_Shallows_bulletin.wav', to: 27.2 },
	music: { from: 'client/audio/music/L1_Training_Shallows.wav', to: 30, fade: 4, stereo: true },
};

for (const [name, { from, to, fade = 0.2, stereo }] of Object.entries(clips)) {
	const { exitCode, stderr } = Bun.spawnSync([
		...['ffmpeg', '-y', '-loglevel', 'error', '-i', path.join(ROOT, from)],
		...(to ? ['-t', String(to), '-af', `afade=t=out:st=${to - fade}:d=${fade}`] : []),
		...['-map_metadata', '-1', '-metadata', `title=Void Driller: ${name}`],
		...['-metadata', 'artist=fatlard1993', '-metadata', 'copyright=CC BY-NC 4.0'],
		...['-ac', stereo ? '2' : '1', '-b:a', stereo ? '96k' : '56k', path.join(ROOT, 'site/audio', `${name}.mp3`)],
	]);

	if (exitCode) {
		console.error(`${name}: ${stderr}`);
		process.exit(1);
	}
	console.log(
		`site/audio/${name}.mp3: ${Math.round(Bun.file(path.join(ROOT, 'site/audio', `${name}.mp3`)).size / 1024)} KB`,
	);
}
