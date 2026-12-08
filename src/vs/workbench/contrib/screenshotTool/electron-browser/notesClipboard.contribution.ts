/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { VSBuffer } from '../../../../base/common/buffer.js';
import { IClipboardService } from '../../../../platform/clipboard/common/clipboardService.js';
import { CommandsRegistry } from '../../../../platform/commands/common/commands.js';

CommandsRegistry.registerCommand('workbench.action.notes.copyImageToClipboard', async (accessor, image: Uint8Array | VSBuffer) => {
	const clipboardService = accessor.get(IClipboardService);
	// Arguments from the extension host arrive as VSBuffer instances.
	await clipboardService.writeImage(image instanceof VSBuffer ? image.buffer : image);
});
