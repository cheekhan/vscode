import { spawn } from 'child_process';
import { promises as fs } from 'fs';
import * as os from 'os';
import * as path from 'path';

export class CaptureError extends Error { }

let tempFileCounter = 0;

/**
 * Runs the macOS interactive screenshot picker and returns the PNG bytes of the selected region,
 * or `undefined` when the user cancels the picker. Throws {@link CaptureError} when the picker
 * fails, for example because screen recording permission is missing.
 */
export async function captureScreenRegion(): Promise<Uint8Array | undefined> {
	const tempFile = path.join(os.tmpdir(), `notes-screenshot-${process.pid}-${tempFileCounter++}.png`);
	try {
		const { code, stderr } = await new Promise<{ code: number; stderr: string }>((resolve, reject) => {
			const child = spawn('/usr/sbin/screencapture', ['-i', '-t', 'png', tempFile], { stdio: ['ignore', 'ignore', 'pipe'] });
			let stderr = '';
			child.stderr.on('data', chunk => stderr += String(chunk));
			child.on('error', reject);
			child.on('close', code => resolve({ code: code ?? 1, stderr }));
		});

		if (code !== 0) {
			if (stderr.trim()) {
				throw new CaptureError(stderr.trim());
			}
			return undefined;
		}

		let data: Buffer;
		try {
			data = await fs.readFile(tempFile);
		} catch {
			// On some macOS versions, cancelling the picker exits with code 0
			// but writes no file.
			return undefined;
		}
		return data.length > 0 ? new Uint8Array(data) : undefined;
	} finally {
		await fs.unlink(tempFile).catch(() => undefined);
	}
}
