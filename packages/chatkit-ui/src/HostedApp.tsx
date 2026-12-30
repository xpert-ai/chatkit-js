import type { ChatKitOptions } from '@xpert-ai/chatkit-types';
import App from './App';
import { useHostCredentials } from './hooks/useHostCredentials';
import type { ParentMessenger } from './providers/ParentMessenger';

/** Reset conversation UI on host navigation, while retaining the iframe/module graph. */
export function HostedApp({
  options,
  parent,
  initialClientSecret,
}: {
  options: ChatKitOptions | null;
  parent: Pick<ParentMessenger, 'isParentAvailable' | 'sendCommand'>;
  initialClientSecret: string;
}) {
  const readOnly = options?.workbench?.readOnly === true;
  const api = options?.api;
  const projectId = api && 'projectId' in api ? api.projectId : undefined;
  const credentials = useHostCredentials({
    initialClientSecret:
      readOnly && parent.isParentAvailable ? '' : initialClientSecret,
    readOnly,
    apiUrl: api?.apiUrl,
    assistantId: api?.xpertId,
    // A sibling creation changes the host's Project credential, not the mounted workbench.
    projectId:
      readOnly || options?.composer?.projects?.enabled ? projectId : undefined,
    groupId: options?.group?.id,
    sessionKey: options?.sessionKey,
    isParentAvailable: parent.isParentAvailable,
    sendCommand: parent.sendCommand,
  });
  const binding = JSON.stringify([
    api?.apiUrl,
    api?.xpertId,
    options?.group?.id,
    options?.sessionKey,
    readOnly,
    readOnly ? projectId : undefined,
  ]);
  return <App key={binding} options={options} {...credentials} />;
}
