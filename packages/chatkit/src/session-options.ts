import type { ChatKitOptions } from './options.js';

/** Keep a host's mutable options and credential callback bound to the same session. */
export function snapshotChatKitOptions<T extends ChatKitOptions>(input: T) {
  const { api, workbench, sessionKey } = input;
  const project = workbench?.publicProjectId;
  const options = {
    ...input,
    api:
      'getClientSecret' in api
        ? {
            ...api,
            apiUrl: api.apiUrl,
            xpertId: api.xpertId,
            getClientSecret: api.getClientSecret.bind(api),
          }
        : api,
    workbench: workbench && {
      ...workbench,
      enabled: workbench.enabled,
      publicProjectId: project,
      onClientCommand: workbench.onClientCommand?.bind(workbench),
      onNavigationChange: workbench.onNavigationChange?.bind(workbench),
    },
  };
  const readOnlyKey =
    project === undefined
      ? null
      : JSON.stringify([
          options.api.apiUrl,
          options.api.xpertId,
          sessionKey,
          project,
        ]);
  return { options, readOnlyKey };
}
