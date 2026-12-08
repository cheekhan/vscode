async page => {
	await page.goto('http://127.0.0.1:8471/index.html');
	await page.waitForTimeout(300);
	const canvas = await page.$('#canvas');
	const box = await canvas.boundingBox();
	const steps = {};

	await page.click('button[data-tool=text]');
	steps.toolActive = await page.evaluate(() => document.querySelector('button[data-tool=text]')?.classList.contains('active'));

	await page.mouse.click(box.x + 300, box.y + 200);
	await page.waitForTimeout(200);
	steps.inputExists = await page.evaluate(() => !!document.querySelector('.text-input'));
	steps.activeTag = await page.evaluate(() => document.activeElement?.className || document.activeElement?.tagName);

	await page.keyboard.type('Hello');
	await page.waitForTimeout(100);
	steps.inputValue = await page.evaluate(() => document.querySelector('.text-input')?.value ?? '(gone)');

	await page.keyboard.press('Enter');
	await page.waitForTimeout(150);
	steps.inputGoneAfterEnter = await page.evaluate(() => !document.querySelector('.text-input'));

	await page.evaluate(() => {
		const button = document.getElementById('done');
		if (button) { button.disabled = false; }
	});
	await page.click('#done');
	await page.waitForTimeout(500);
	steps.messages = await page.evaluate(() => window.__messages.map(message => message.type));
	return steps;
}
