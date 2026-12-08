async page => {
	async function editorFrame() {
		for (const frame of page.frames()) {
			try {
				const has = await frame.evaluate(() => !!document.getElementById('canvas'));
				if (has) {
					return frame;
				}
			} catch { }
		}
		return null;
	}

	const frame = await editorFrame();
	if (!frame) {
		return { error: 'no editor frame' };
	}

	const metrics = await frame.evaluate(() => {
		const img = document.getElementById('base-image');
		const canvas = document.getElementById('canvas');
		const stage = document.getElementById('stage');
		const viewWidth = stage.clientWidth;
		const viewHeight = stage.clientHeight;
		const scale = Math.min(viewWidth / img.naturalWidth, viewHeight / img.naturalHeight);
		return {
			naturalWidth: img.naturalWidth,
			naturalHeight: img.naturalHeight,
			viewWidth,
			viewHeight,
			scale,
			offsetX: (viewWidth - img.naturalWidth * scale) / 2,
			offsetY: (viewHeight - img.naturalHeight * scale) / 2,
			dpr: canvas.width / viewWidth,
		};
	});

	const canvasHandle = await frame.$('#canvas');
	const box = await canvasHandle.boundingBox();
	if (!box) {
		return { error: 'no canvas box', metrics };
	}

	const drag = async (x1, y1, x2, y2) => {
		await page.mouse.move(box.x + x1, box.y + y1);
		await page.mouse.down();
		await page.mouse.move(box.x + x2, box.y + y2, { steps: 6 });
		await page.mouse.up();
		await page.waitForTimeout(120);
	};

	const probe = async () => frame.evaluate(({ ox, oy, dpr }) => {
		const canvas = document.getElementById('canvas');
		const ctx = canvas.getContext('2d');
		const countRed = (x, y, w, h) => {
			const data = ctx.getImageData(Math.round(x * dpr), Math.round(y * dpr), Math.max(1, Math.round(w * dpr)), Math.max(1, Math.round(h * dpr))).data;
			let count = 0;
			for (let i = 0; i < data.length; i += 4) {
				if (data[i] > 200 && data[i + 1] < 120 && data[i + 2] < 120) {
					count++;
				}
			}
			return count;
		};
		return {
			atExpected: countRed(ox + 10, oy + 10, 230, 20),
			marginLeftRed: ox > 30 ? countRed(0, 0, ox - 10, canvas.height / dpr) : 0,
		};
	}, { ox: metrics.offsetX, oy: metrics.offsetY, dpr: metrics.dpr });

	const results = { metrics };

	await drag(metrics.offsetX + 20, metrics.offsetY + 20, metrics.offsetX + 220, metrics.offsetY + 160);
	results.placement = await probe();

	await frame.click('button[data-tool=ellipse]');
	await drag(metrics.offsetX + 300, metrics.offsetY + 60, metrics.offsetX + 460, metrics.offsetY + 180);

	await frame.click('button[data-tool=arrow]');
	await drag(metrics.offsetX + 250, metrics.offsetY + 300, metrics.offsetX + 450, metrics.offsetY + 260);

	await frame.click('button[data-tool=text]');
	await page.mouse.click(box.x + metrics.offsetX + 260, box.y + metrics.offsetY + 220);
	await page.waitForTimeout(100);
	await page.keyboard.type('Smoke test');
	await page.keyboard.press('Enter');
	await page.waitForTimeout(150);

	const snap = () => frame.evaluate(() => document.getElementById('canvas').toDataURL());
	const beforeUndo = await snap();
	await frame.click('#undo');
	await page.waitForTimeout(100);
	const afterUndo = await snap();
	await frame.click('#redo');
	await page.waitForTimeout(100);
	const afterRedo = await snap();
	results.undoRedo = { textChanged: beforeUndo !== afterUndo, redoRestored: afterRedo === beforeUndo };

	await frame.click('button[data-tool=crop]');
	await drag(metrics.offsetX + 400, metrics.offsetY + 100, metrics.offsetX + 620, metrics.offsetY + 420);
	results.expectedExport = {
		width: Math.round(220 / metrics.scale),
		height: Math.round(320 / metrics.scale),
	};

	await frame.click('#done');

	let dialogSeen = false;
	for (let i = 0; i < 40; i++) {
		await page.waitForTimeout(100);
		dialogSeen = await page.evaluate(() => !!document.querySelector('.quick-input-widget:not(.hidden)'));
		if (dialogSeen) {
			break;
		}
	}
	results.dialogSeen = dialogSeen;
	return results;
}
