async page => {
	const canvas = await page.$('#canvas');
	if (!canvas) {
		return { error: 'canvas not found' };
	}
	await page.waitForTimeout(300);
	const box = await canvas.boundingBox();
	if (!box) {
		return { error: 'canvas has no box' };
	}

	const results = {};

	async function messageCount() {
		return page.evaluate(() => window.__messages.length);
	}

	async function lastMessage() {
		return page.evaluate(() => window.__messages[window.__messages.length - 1] ?? null);
	}

	async function done() {
		await page.evaluate(() => {
			const button = document.getElementById('done');
			if (button) {
				button.disabled = false;
			}
		});
		const before = await messageCount();
		await page.click('#done');
		for (let i = 0; i < 40; i++) {
			await page.waitForTimeout(100);
			if ((await messageCount()) > before) {
				return lastMessage();
			}
		}
		return { error: 'done message timeout' };
	}

	async function dimensions(base64) {
		return page.evaluate(async png => {
			const image = new Image();
			const loaded = new Promise((resolve, reject) => {
				image.onload = () => resolve(undefined);
				image.onerror = () => reject(new Error('decode failed'));
			});
			image.src = `data:image/png;base64,${png}`;
			await loaded;
			return { width: image.naturalWidth, height: image.naturalHeight };
		}, base64);
	}

	async function drag(x1, y1, x2, y2) {
		await page.mouse.move(box.x + x1, box.y + y1);
		await page.mouse.down();
		await page.mouse.move(box.x + x2, box.y + y2, { steps: 6 });
		await page.mouse.up();
		await page.waitForTimeout(100);
	}

	async function exportSummary() {
		const message = await done();
		if (!message || message.type !== 'done') {
			return { error: JSON.stringify(message) };
		}
		const size = await dimensions(message.png);
		return { length: message.png.length, ...size, png: message.png };
	}

	const baseline = await exportSummary();
	results.baseline = { length: baseline.length, width: baseline.width, height: baseline.height };

	await drag(100, 100, 300, 250);
	const rectExport = await exportSummary();
	results.rect = { changed: rectExport.png !== baseline.png, length: rectExport.length };

	await page.click('#undo');
	const undone = await exportSummary();
	results.undo = { matchesBaseline: undone.png === baseline.png };

	await page.click('#redo');
	const redone = await exportSummary();
	results.redo = { matchesRect: redone.png === rectExport.png };

	await page.click('button[data-tool=ellipse]');
	await drag(350, 80, 500, 200);
	const ellipseExport = await exportSummary();
	results.ellipse = { changed: ellipseExport.png !== redone.png };

	await page.click('button[data-tool=arrow]');
	await drag(120, 320, 380, 260);
	const arrowExport = await exportSummary();
	results.arrow = { changed: arrowExport.png !== ellipseExport.png };

	await page.click('button[data-tool=text]');
	await page.mouse.click(box.x + 420, box.y + 300);
	await page.keyboard.type('Hello notes');
	await page.keyboard.press('Enter');
	await page.waitForTimeout(150);
	const textExport = await exportSummary();
	results.text = { changed: textExport.png !== arrowExport.png };

	await page.click('button[data-tool=crop]');
	await drag(50, 50, 350, 250);
	const cropExport = await exportSummary();
	results.crop = {
		width: cropExport.width,
		height: cropExport.height,
		smallerThanBase: cropExport.width < baseline.width && cropExport.height < baseline.height,
	};

	await page.keyboard.press('Escape');
	await page.waitForTimeout(150);
	results.escape = { lastMessage: (await lastMessage())?.type };

	delete results.baseline.png;
	return results;
}
