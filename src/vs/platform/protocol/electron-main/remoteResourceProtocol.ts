/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { net } from 'electron';
import { Schemas, VSCODE_AUTHORITY } from '../../../base/common/network.js';
import { ILogService } from '../../log/common/log.js';

const NATIVE_WORKBENCH_ORIGIN = `${Schemas.vscodeFileResource}://${VSCODE_AUTHORITY}`;

/**
 * The headers that a resource served over the `vscode-remote-resource` scheme carries. The scheme
 * serves the resources of a remote window, which the webview loads cross-origin, so the response
 * has to allow the workbench origin.
 */
export function getRemoteResourceResponseHeaders(requestOrigin: string | undefined, isAllowedWebEndpointOrigin: (origin: string) => boolean): Record<string, string> {
	const headers: Record<string, string> = {
		'Content-Security-Policy': `default-src 'none'; sandbox`,
		'X-Content-Type-Options': 'nosniff',
		'Vary': 'Origin',
	};

	if (requestOrigin && (requestOrigin === NATIVE_WORKBENCH_ORIGIN || isAllowedWebEndpointOrigin(requestOrigin))) {
		headers['Access-Control-Allow-Origin'] = requestOrigin;
	}

	return headers;
}

type RemoteResourceRequestHandler = (request: GlobalRequest) => Promise<GlobalResponse>;

export function createRemoteResourceRequestHandler(logService: ILogService): RemoteResourceRequestHandler {
	return async request => {
		try {
			return await net.fetch(
				request.url.replace(`${Schemas.vscodeRemoteResource}:`, `${Schemas.http}:`),
				{
					method: request.method,
					headers: request.headers,
					body: request.body,
					bypassCustomProtocolHandlers: true
				}
			);
		} catch (error) {
			logService.warn('error loading remote resource', error);
			return Response.error();
		}
	};
}
