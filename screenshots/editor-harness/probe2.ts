async page => {
	const errors = [];
	page.on('pageerror', error => errors.push(String(error)));
	const consoleErrors = [];
	page.on('console', message => {
		if (message.type() === 'error') {
			consoleErrors.push(message.text());
		}
	});

	await page.click('button[data-tool=text]');
	await page.waitForTimeout(100);
	const toolActive = await page.evaluate(() => document.querySelector('button[data-tool=text]')?.classList.contains('active'));

	await page.mouse.click(500, 300);
	await page.waitForTimeout(200);

	const input = await page.evaluate(() => {
		const element = document.querySelector('.text-input');
		return element ? { connected: element.isConnected } : null;
	});

	return { toolActive, input, errors, consoleErrors };
}
