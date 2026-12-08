import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';

let currentPanel: vscode.WebviewPanel | undefined;

export function revealEditor(): boolean {
	if (currentPanel) {
		currentPanel.reveal();
		return true;
	}
	return false;
}

export function openEditor(context: vscode.ExtensionContext, png: Uint8Array): void {
	if (currentPanel) {
		currentPanel.reveal();
		return;
	}

	const panel = vscode.window.createWebviewPanel(
		'notes.screenshotEditor',
		'Screenshot',
		vscode.ViewColumn.Active,
		{
			enableScripts: true,
			retainContextWhenHidden: true,
			localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, 'media')],
		}
	);
	currentPanel = panel;

	const mediaUri = (file: string) => panel.webview.asWebviewUri(vscode.Uri.joinPath(context.extensionUri, 'media', file));
	const nonce = createNonce();
	const base64 = Buffer.from(png).toString('base64');

	panel.webview.html = getHtml(panel.webview, nonce, mediaUri('editor.css').toString(), mediaUri('editor.js').toString(), base64);

	panel.webview.onDidReceiveMessage(async message => {
		switch (message?.type) {
			case 'cancel':
				panel.dispose();
				break;
			case 'done':
				if (typeof message.png === 'string') {
					await finish(panel, new Uint8Array(Buffer.from(message.png, 'base64')));
				}
				break;
			case 'error':
				vscode.window.showErrorMessage(`Failed to prepare the screenshot: ${message.message}`);
				break;
		}
	});

	panel.onDidDispose(() => {
		if (currentPanel === panel) {
			currentPanel = undefined;
		}
	});
}

async function finish(panel: vscode.WebviewPanel, png: Uint8Array): Promise<void> {
	try {
		await vscode.commands.executeCommand('workbench.action.notes.copyImageToClipboard', png);
	} catch (error) {
		vscode.window.showErrorMessage(`Failed to copy the screenshot to the clipboard: ${getErrorMessage(error)}`);
	}

	const target = await vscode.window.showSaveDialog({
		title: 'Save Screenshot',
		defaultUri: vscode.Uri.file(path.join(os.homedir(), 'Pictures', defaultFileName())),
		filters: { 'PNG Image': ['png'] },
	});
	if (!target) {
		panel.dispose();
		return;
	}

	try {
		await vscode.workspace.fs.writeFile(target, png);
		panel.dispose();
	} catch (error) {
		vscode.window.showErrorMessage(`Failed to save the screenshot: ${getErrorMessage(error)}`);
		void panel.webview.postMessage({ type: 'save-failed' });
	}
}

function defaultFileName(): string {
	const now = new Date();
	const pad = (value: number) => String(value).padStart(2, '0');
	return `Screenshot-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}.png`;
}

function getErrorMessage(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

function createNonce(): string {
	const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
	let nonce = '';
	for (let i = 0; i < 32; i++) {
		nonce += alphabet.charAt(Math.floor(Math.random() * alphabet.length));
	}
	return nonce;
}

function getHtml(webview: vscode.Webview, nonce: string, styleUri: string, scriptUri: string, base64: string): string {
	return /* html */ `<!DOCTYPE html>
<html lang="en">
<head>
	<meta charset="UTF-8">
	<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}';">
	<link rel="stylesheet" href="${styleUri}">
	<title>Screenshot</title>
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
	<img id="base-image" alt="" src="data:image/png;base64,${base64}">
	<script type="module" nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
}
