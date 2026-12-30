import type { XpertExtensionViewManifest } from '@xpert-ai/xpert-sdk';

export function allowsDisplay(view: XpertExtensionViewManifest) {
  return (
    view.workbench?.fixed !== false && view.workbench?.openMode !== 'on-demand'
  );
}

export function acceptsFrameManifest(
  current: XpertExtensionViewManifest | null | undefined,
  listed: XpertExtensionViewManifest,
  display: boolean,
): current is XpertExtensionViewManifest {
  return (
    !!current &&
    current.key === listed.key &&
    current.hostType === 'agent' &&
    current.visible !== false &&
    current.view.type === 'remote_component' &&
    current.view.component.isolation === 'iframe' &&
    (!display ||
      allowsDisplay(current) ||
      (listed.workbench?.openMode === 'on-demand' &&
        listed.workbench.menu?.enabled !== false &&
        current.workbench?.openMode === 'on-demand' &&
        current.workbench.fixed !== false &&
        current.workbench.menu?.enabled !== false))
  );
}
