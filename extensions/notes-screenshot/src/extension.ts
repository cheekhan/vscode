import * as vscode from 'vscode';
import { captureScreenRegion } from './capture';
import { openEditor, revealEditor } from './editorPanel';

const SCREEN_RECORDING_SETTINGS_URL = 'x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture';

let capturing = false;

export function activate(context: vscode.ExtensionContext): void {
	context.subscriptions.push(vscode.commands.registerCommand('notes.screenshot.capture', async () => {
		if (process.platform !== 'darwin') {
			vscode.window.showInformationMessage('Screenshot & Annotate is not supported on this platform yet.');
			return;
		}
		if (capturing || revealEditor()) {
			return;
		}

		capturing = true;
		let png: Uint8Array | undefined;
		try {
			png = await captureScreenRegion();
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			const action = await vscode.window.showErrorMessage(`Screenshot failed: ${message}`, 'Open System Settings');
			if (action) {
				await vscode.env.openExternal(vscode.Uri.parse(SCREEN_RECORDING_SETTINGS_URL));
			}
			return;
		} finally {
			capturing = false;
		}

		if (!png) {
			return;
		}
		openEditor(context, png);
	}));
}

export function deactivate(): void { }
