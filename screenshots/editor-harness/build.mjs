import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const extDir = join(here, '..', '..', 'extensions', 'notes-screenshot');

const script = readFileSync(join(extDir, 'media', 'editor.js'), 'utf8');
const style = readFileSync(join(extDir, 'media', 'editor.css'), 'utf8');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>editor harness</title>
<style>${style}</style>
<script>
window.__messages = [];
window.acquireVsCodeApi = function () {
	return {
		postMessage: (message) => window.__messages.push(message),
		getState: () => undefined,
		setState: () => { },
	};
};
</script>
</head>
<body>
<header class="toolbar">
	<div class="group" role="group" aria-label="Tools">
		<button class="tool" data-tool="rect" title="Rectangle">▭</button>
		<button class="tool" data-tool="ellipse" title="Ellipse">◯</button>
		<button class="tool" data-tool="arrow" title="Arrow">↗</button>
		<button class="tool" data-tool="text" title="Text">T</button>
		<button class="tool" data-tool="crop" title="Crop">⛶</button>
	</div>
	<div class="group" role="group" aria-label="Color">
		<button class="color color-red" data-color="#ff3b30" title="Red"></button>
		<button class="color color-yellow" data-color="#ffcc00" title="Yellow"></button>
		<button class="color color-blue" data-color="#0a84ff" title="Blue"></button>
	</div>
	<div class="group" role="group" aria-label="History">
		<button id="undo" title="Undo">↶</button>
		<button id="redo" title="Redo">↷</button>
	</div>
	<div class="spacer"></div>
	<button id="cancel" title="Discard the screenshot (Esc)">Cancel</button>
	<button id="done" class="primary" title="Copy and save the screenshot">Done</button>
</header>
<main id="stage">
	<canvas id="canvas"></canvas>
</main>
<img id="base-image" alt="">
<script>
(() => {
	const canvas = document.createElement('canvas');
	canvas.width = 640;
	canvas.height = 400;
	const context = canvas.getContext('2d');
	const gradient = context.createLinearGradient(0, 0, 640, 400);
	gradient.addColorStop(0, '#1d3557');
	gradient.addColorStop(1, '#457b9d');
	context.fillStyle = gradient;
	context.fillRect(0, 0, 640, 400);
	context.strokeStyle = 'rgba(255,255,255,0.35)';
	for (let x = 0; x <= 640; x += 40) {
		context.beginPath(); context.moveTo(x, 0); context.lineTo(x, 400); context.stroke();
	}
	for (let y = 0; y <= 400; y += 40) {
		context.beginPath(); context.moveTo(0, y); context.lineTo(640, y); context.stroke();
	}
	document.getElementById('base-image').src = canvas.toDataURL('image/png');
})();
</script>
<script type="module">${script}</script>
</body>
</html>`;

writeFileSync(join(here, 'index.html'), html);
console.log('harness written');
