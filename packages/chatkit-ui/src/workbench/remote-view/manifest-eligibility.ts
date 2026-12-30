import type { XpertExtensionViewManifest } from '@xpert-ai/xpert-sdk';

export function allowsDisplay(view: XpertExtensionViewManifest) {
  return (
    view.workbench?.fixed !== false && view.workbench?.openMode !== 'on-demand'
  );
}

export function acceptsFrameManifest(
  current: XpertExtensionViewManifest | null | undefined,
  key: string,
  display: boolean,
): current is XpertExtensionViewManifest {
  return (
    !!current &&
    current.key === key &&
    current.hostType === 'agent' &&
    current.visible !== false &&
    current.view.type === 'remote_component' &&
    current.view.component.isolation === 'iframe' &&
    (!display || allowsDisplay(current))
  );
}
