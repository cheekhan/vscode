/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IClipboardService } from '../../../../platform/clipboard/common/clipboardService.js';
import { CommandsRegistry } from '../../../../platform/commands/common/commands.js';

CommandsRegistry.registerCommand('workbench.action.notes.copyImageToClipboard', async (accessor, image: Uint8Array) => {
	const clipboardService = accessor.get(IClipboardService);
	await clipboardService.writeImage(image);
});
