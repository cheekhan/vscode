declare function acquireVsCodeApi(): {
	postMessage(message: unknown): void;
	getState(): unknown;
	setState(state: unknown): void;
};

type Tool = 'rect' | 'ellipse' | 'arrow' | 'text' | 'crop';

interface RectangleOp {
	kind: 'rect' | 'ellipse';
	x: number;
	y: number;
	width: number;
	height: number;
	color: string;
}

interface ArrowOp {
	kind: 'arrow';
	x1: number;
	y1: number;
	x2: number;
	y2: number;
	color: string;
}

interface TextOp {
	kind: 'text';
	x: number;
	y: number;
	text: string;
	color: string;
}

interface CropOp {
	kind: 'crop';
	x: number;
	y: number;
	width: number;
	height: number;
}

type Op = RectangleOp | ArrowOp | TextOp | CropOp;

const vscode = acquireVsCodeApi();

const baseImage = document.getElementById('base-image') as HTMLImageElement;
const stage = document.getElementById('stage') as HTMLElement;
const canvas = document.getElementById('canvas') as HTMLCanvasElement;
const context = canvas.getContext('2d')!;
const undoButton = document.getElementById('undo') as HTMLButtonElement;
const redoButton = document.getElementById('redo') as HTMLButtonElement;
const doneButton = document.getElementById('done') as HTMLButtonElement;
const cancelButton = document.getElementById('cancel') as HTMLButtonElement;
const toolButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('button[data-tool]'));
const colorButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('button[data-color]'));

let ready = false;
let scale = 1;
let offsetX = 0;
let offsetY = 0;
let dpr = 1;
let strokeWidth = 4;
let fontSize = 28;

let tool: Tool = 'rect';
let color = '#ff3b30';
let ops: Op[] = [];
let redoStack: Op[] = [];
let draft: Op | undefined;
let dragStart: { x: number; y: number } | undefined;

void init();

async function init(): Promise<void> {
	try {
		await baseImage.decode();
	} catch {
		vscode.postMessage({ type: 'error', message: 'The captured image could not be loaded.' });
		return;
	}

	strokeWidth = Math.max(3, Math.round(baseImage.naturalWidth / 400));
	fontSize = Math.min(96, Math.max(20, Math.round(baseImage.naturalWidth / 48)));

	bindToolbar();
	bindCanvas();
	bindKeyboard();
	new ResizeObserver(() => {
		resize();
		draw();
	}).observe(stage);

	resize();
	ready = true;
	draw();
}

function resize(): void {
	dpr = window.devicePixelRatio || 1;
	canvas.width = Math.max(1, Math.round(stage.clientWidth * dpr));
	canvas.height = Math.max(1, Math.round(stage.clientHeight * dpr));
	canvas.style.width = `${stage.clientWidth}px`;
	canvas.style.height = `${stage.clientHeight}px`;

	const viewWidth = stage.clientWidth;
	const viewHeight = stage.clientHeight;
	scale = Math.min(viewWidth / baseImage.naturalWidth, viewHeight / baseImage.naturalHeight);
	offsetX = (viewWidth - baseImage.naturalWidth * scale) / 2;
	offsetY = (viewHeight - baseImage.naturalHeight * scale) / 2;
}

function toImage(event: PointerEvent): { x: number; y: number } {
	const rect = canvas.getBoundingClientRect();
	const x = (event.clientX - rect.left - offsetX) / scale;
	const y = (event.clientY - rect.top - offsetY) / scale;
	return {
		x: clamp(x, 0, baseImage.naturalWidth),
		y: clamp(y, 0, baseImage.naturalHeight),
	};
}

function draw(): void {
	if (!ready) {
		return;
	}

	const viewWidth = stage.clientWidth;
	const viewHeight = stage.clientHeight;
	context.setTransform(dpr, 0, 0, dpr, 0, 0);
	context.clearRect(0, 0, viewWidth, viewHeight);

	context.imageSmoothingEnabled = scale < 1;
	context.drawImage(baseImage, offsetX, offsetY, baseImage.naturalWidth * scale, baseImage.naturalHeight * scale);

	context.save();
	context.translate(offsetX, offsetY);
	for (const op of ops) {
		if (op.kind !== 'crop') {
			drawOp(context, op, scale);
		}
	}
	context.restore();

	const crop = effectiveCrop();
	if (crop) {
		drawDim(crop);
	}

	if (draft) {
		if (draft.kind === 'crop') {
			drawCropDraft(draft);
		} else {
			context.save();
			context.translate(offsetX, offsetY);
			drawOp(context, draft, scale);
			context.restore();
		}
	}
}

function drawOp(target: CanvasRenderingContext2D, op: Op, factor: number): void {
	target.save();
	target.lineWidth = Math.max(1, strokeWidth * factor);
	target.lineCap = 'round';
	target.lineJoin = 'round';

	switch (op.kind) {
		case 'rect':
			target.strokeStyle = op.color;
			target.strokeRect(op.x * factor, op.y * factor, op.width * factor, op.height * factor);
			break;
		case 'ellipse':
			target.strokeStyle = op.color;
			target.beginPath();
			target.ellipse(
				(op.x + op.width / 2) * factor,
				(op.y + op.height / 2) * factor,
				Math.abs(op.width / 2) * factor,
				Math.abs(op.height / 2) * factor,
				0, 0, Math.PI * 2
			);
			target.stroke();
			break;
		case 'arrow': {
			target.strokeStyle = op.color;
			target.beginPath();
			target.moveTo(op.x1 * factor, op.y1 * factor);
			target.lineTo(op.x2 * factor, op.y2 * factor);
			target.stroke();

			const angle = Math.atan2(op.y2 - op.y1, op.x2 - op.x1);
			const head = Math.max(8, strokeWidth * 4) * factor;
			target.beginPath();
			target.moveTo(op.x2 * factor, op.y2 * factor);
			target.lineTo(op.x2 * factor - head * Math.cos(angle - Math.PI / 7), op.y2 * factor - head * Math.sin(angle - Math.PI / 7));
			target.lineTo(op.x2 * factor - head * Math.cos(angle + Math.PI / 7), op.y2 * factor - head * Math.sin(angle + Math.PI / 7));
			target.closePath();
			target.fillStyle = op.color;
			target.fill();
			break;
		}
		case 'text':
			target.fillStyle = op.color;
			target.font = `${Math.max(1, fontSize * factor)}px sans-serif`;
			target.textBaseline = 'top';
			target.fillText(op.text, op.x * factor, op.y * factor);
			break;
	}

	target.restore();
}

function drawDim(crop: CropOp): void {
	const x = offsetX + crop.x * scale;
	const y = offsetY + crop.y * scale;
	const width = crop.width * scale;
	const height = crop.height * scale;

	context.save();
	context.beginPath();
	context.rect(0, 0, stage.clientWidth, stage.clientHeight);
	context.rect(x, y, width, height);
	context.fillStyle = 'rgba(0, 0, 0, 0.45)';
	context.fill('evenodd');
	context.strokeStyle = 'rgba(255, 255, 255, 0.9)';
	context.lineWidth = 1;
	context.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
	context.restore();
}

function drawCropDraft(crop: CropOp): void {
	const x = offsetX + crop.x * scale;
	const y = offsetY + crop.y * scale;
	const width = crop.width * scale;
	const height = crop.height * scale;

	context.save();
	context.beginPath();
	context.rect(0, 0, stage.clientWidth, stage.clientHeight);
	context.rect(x, y, width, height);
	context.fillStyle = 'rgba(0, 0, 0, 0.45)';
	context.fill('evenodd');
	context.setLineDash([6, 4]);
	context.strokeStyle = 'rgba(255, 255, 255, 0.9)';
	context.lineWidth = 1;
	context.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
	context.restore();
}

function effectiveCrop(): CropOp | undefined {
	for (let i = ops.length - 1; i >= 0; i--) {
		const op = ops[i];
		if (op.kind === 'crop') {
			return op;
		}
	}
	return undefined;
}

function bindToolbar(): void {
	for (const button of toolButtons) {
		button.addEventListener('click', () => {
			tool = button.dataset.tool as Tool;
			updateToolbarState();
		});
	}
	for (const button of colorButtons) {
		button.addEventListener('click', () => {
			color = button.dataset.color!;
			updateToolbarState();
		});
	}
	undoButton.addEventListener('click', undo);
	redoButton.addEventListener('click', redo);
	cancelButton.addEventListener('click', () => vscode.postMessage({ type: 'cancel' }));
	doneButton.addEventListener('click', () => void done());
	updateToolbarState();
}

function updateToolbarState(): void {
	for (const button of toolButtons) {
		button.classList.toggle('active', button.dataset.tool === tool);
	}
	for (const button of colorButtons) {
		button.classList.toggle('active', button.dataset.color === color);
	}
	canvas.style.cursor = tool === 'text' ? 'text' : 'crosshair';
}

function bindCanvas(): void {
	canvas.addEventListener('pointerdown', event => {
		if (!ready || event.button !== 0 || tool === 'text') {
			return;
		}
		canvas.setPointerCapture(event.pointerId);
		dragStart = toImage(event);
	});

	canvas.addEventListener('click', event => {
		if (!ready || tool !== 'text') {
			return;
		}
		openTextInput(event, toImage(event));
	});

	canvas.addEventListener('pointermove', event => {
		if (!dragStart) {
			return;
		}
		draft = makeDraft(dragStart, toImage(event));
		draw();
	});

	canvas.addEventListener('pointerup', event => {
		if (!dragStart) {
			return;
		}
		const op = makeDraft(dragStart, toImage(event));
		dragStart = undefined;
		draft = undefined;
		if (commit(op)) {
			ops.push(op);
			redoStack = [];
		}
		draw();
	});

	canvas.addEventListener('pointercancel', () => {
		dragStart = undefined;
		draft = undefined;
		draw();
	});
}

function makeDraft(start: { x: number; y: number }, end: { x: number; y: number }): Op {
	if (tool === 'crop') {
		return { kind: 'crop', ...normalizeRect(start, end) };
	}
	if (tool === 'arrow') {
		return { kind: 'arrow', x1: start.x, y1: start.y, x2: end.x, y2: end.y, color };
	}
	return { kind: tool === 'ellipse' ? 'ellipse' : 'rect', ...normalizeRect(start, end), color };
}

function normalizeRect(a: { x: number; y: number }, b: { x: number; y: number }): { x: number; y: number; width: number; height: number } {
	return {
		x: Math.min(a.x, b.x),
		y: Math.min(a.y, b.y),
		width: Math.abs(a.x - b.x),
		height: Math.abs(a.y - b.y),
	};
}

function commit(op: Op): boolean {
	if (op.kind === 'crop') {
		const x = Math.round(clamp(op.x, 0, baseImage.naturalWidth));
		const y = Math.round(clamp(op.y, 0, baseImage.naturalHeight));
		op.x = x;
		op.y = y;
		op.width = Math.round(Math.min(op.width, baseImage.naturalWidth - x));
		op.height = Math.round(Math.min(op.height, baseImage.naturalHeight - y));
		return op.width >= 8 && op.height >= 8;
	}
	if (op.kind === 'arrow') {
		return Math.hypot(op.x2 - op.x1, op.y2 - op.y1) >= 2;
	}
	if (op.kind === 'rect' || op.kind === 'ellipse') {
		return op.width >= 2 || op.height >= 2;
	}
	return true;
}

function openTextInput(event: MouseEvent, point: { x: number; y: number }): void {
	const rect = canvas.getBoundingClientRect();
	const input = document.createElement('input');
	input.type = 'text';
	input.className = 'text-input';
	input.style.left = `${event.clientX - rect.left}px`;
	input.style.top = `${event.clientY - rect.top}px`;
	input.style.font = `${Math.max(12, fontSize * scale)}px sans-serif`;
	input.style.color = color;
	stage.appendChild(input);
	input.focus();

	let settled = false;
	const settle = (keep: boolean) => {
		if (settled) {
			return;
		}
		settled = true;
		const text = input.value.trim();
		input.remove();
		if (keep && text) {
			ops.push({ kind: 'text', x: point.x, y: point.y, text, color });
			redoStack = [];
			draw();
		}
	};

	input.addEventListener('keydown', keyEvent => {
		if (keyEvent.key === 'Enter') {
			keyEvent.preventDefault();
			settle(true);
		} else if (keyEvent.key === 'Escape') {
			keyEvent.stopPropagation();
			settle(false);
		}
	});
	input.addEventListener('blur', () => settle(true));
}

function undo(): void {
	const op = ops.pop();
	if (op) {
		redoStack.push(op);
		draw();
	}
}

function redo(): void {
	const op = redoStack.pop();
	if (op) {
		ops.push(op);
		draw();
	}
}

async function done(): Promise<void> {
	if (!ready || doneButton.disabled) {
		return;
	}
	doneButton.disabled = true;

	try {
		const crop: CropOp = effectiveCrop() ?? {
			kind: 'crop',
			x: 0,
			y: 0,
			width: baseImage.naturalWidth,
			height: baseImage.naturalHeight,
		};

		const exportCanvas = document.createElement('canvas');
		exportCanvas.width = Math.max(1, Math.round(crop.width));
		exportCanvas.height = Math.max(1, Math.round(crop.height));
		const exportContext = exportCanvas.getContext('2d')!;
		exportContext.drawImage(
			baseImage,
			crop.x, crop.y, crop.width, crop.height,
			0, 0, exportCanvas.width, exportCanvas.height
		);
		exportContext.save();
		exportContext.beginPath();
		exportContext.rect(0, 0, exportCanvas.width, exportCanvas.height);
		exportContext.clip();
		exportContext.translate(-crop.x, -crop.y);
		for (const op of ops) {
			if (op.kind !== 'crop') {
				drawOp(exportContext, op, 1);
			}
		}
		exportContext.restore();

		const blob = await new Promise<Blob | null>(resolve => exportCanvas.toBlob(resolve, 'image/png'));
		if (!blob) {
			throw new Error('The annotated image could not be encoded as PNG.');
		}
		vscode.postMessage({ type: 'done', png: toBase64(new Uint8Array(await blob.arrayBuffer())) });
	} catch (error) {
		doneButton.disabled = false;
		vscode.postMessage({ type: 'error', message: error instanceof Error ? error.message : String(error) });
	}
}

function bindKeyboard(): void {
	window.addEventListener('keydown', event => {
		if (event.key === 'Escape') {
			vscode.postMessage({ type: 'cancel' });
		} else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
			event.preventDefault();
			if (event.shiftKey) {
				redo();
			} else {
				undo();
			}
		}
	});

	window.addEventListener('message', event => {
		if (event.data?.type === 'save-failed') {
			doneButton.disabled = false;
		}
	});
}

function toBase64(bytes: Uint8Array): string {
	let binary = '';
	const chunkSize = 0x8000;
	for (let i = 0; i < bytes.length; i += chunkSize) {
		binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
	}
	return btoa(binary);
}

function clamp(value: number, min: number, max: number): number {
	return Math.min(Math.max(value, min), max);
}
