import type { ChatKitOptions } from './options.js';

/** Keep a host's mutable options and credential callback bound to the same session. */
export function snapshotChatKitOptions<T extends ChatKitOptions>(input: T) {
  const { api, workbench, sessionKey } = input;
  const projectId = 'projectId' in api ? api.projectId : undefined;
  const options = {
    ...input,
    api:
      'getClientSecret' in api
        ? {
            ...api,
            apiUrl: api.apiUrl,
            xpertId: api.xpertId,
            projectId,
            getClientSecret: api.getClientSecret.bind(api),
          }
        : api,
    workbench: workbench && {
      ...workbench,
      enabled: workbench.enabled,
      readOnly: workbench.readOnly,
      onClientCommand: workbench.onClientCommand?.bind(workbench),
      onNavigationChange: workbench.onNavigationChange?.bind(workbench),
    },
  };
  const readOnlyKey =
    options.workbench?.readOnly === true
      ? JSON.stringify([
          options.api.apiUrl,
          options.api.xpertId,
          sessionKey,
          projectId,
        ])
      : null;
  return { options, readOnlyKey };
}
