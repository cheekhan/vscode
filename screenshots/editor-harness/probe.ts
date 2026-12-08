async page => {
	await page.mouse.click(300, 243);
	await page.waitForTimeout(200);
	const events = await page.evaluate(() => window.__events);
	const input = await page.evaluate(() => {
		const element = document.querySelector('.text-input');
		return element ? { cls: element.className, connected: element.isConnected } : null;
	});
	const active = await page.evaluate(() => ({ tag: document.activeElement?.tagName, cls: document.activeElement?.className }));
	return { events, input, active };
}
