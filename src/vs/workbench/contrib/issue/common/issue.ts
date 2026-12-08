/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { createDecorator } from '../../../../platform/instantiation/common/instantiation.js';

export interface IssueReporterData {
	issueTitle?: string;
	issueBody?: string;
	extensionId?: string;
}

/**
 * Minimal issue reporter service. The full issue reporter was removed with the
 * slim-to-notes-app change; reporting opens a no-op for now.
 */
export interface IWorkbenchIssueService {
	readonly _serviceBrand: undefined;
	openReporter(data: IssueReporterData): Promise<void>;
}

export const IWorkbenchIssueService = createDecorator<IWorkbenchIssueService>('workbenchIssueService');

import { Disposable } from '../../../../base/common/lifecycle.js';
import { InstantiationType, registerSingleton } from '../../../../platform/instantiation/common/extensions.js';
import { IDialogService } from '../../../../platform/dialogs/common/dialogs.js';
import { ILogService } from '../../../../platform/log/common/log.js';

class WorkbenchIssueService extends Disposable implements IWorkbenchIssueService {
	declare readonly _serviceBrand: undefined;

	constructor(
		@IDialogService private readonly _dialogService: IDialogService,
		@ILogService private readonly _logService: ILogService,
	) {
		super();
	}

	async openReporter(data: IssueReporterData): Promise<void> {
		this._logService.info('[issue] issue reporter removed', data.issueTitle ?? '');
		await this._dialogService.info(data.issueTitle ?? 'Report Issue', data.issueBody);
	}
}

registerSingleton(IWorkbenchIssueService, WorkbenchIssueService, InstantiationType.Delayed);
