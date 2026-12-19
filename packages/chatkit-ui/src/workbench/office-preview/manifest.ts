import type { XpertExtensionViewManifest } from '@xpert-ai/xpert-sdk';
import type { FileKind } from '../../lib/files/file-types';

export const READ_PREVIEW = 'workbench.office.preview.read';

const renderers = {
  docx: {
    key: 'docx_editor.files__docx_editor.preview',
    plugin: '@xpert-ai/plugin-docx-editor',
    entry: 'docx-preview',
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    part: 'word/document.xml',
    limit: 40,
  },
  pptx: {
    key: 'pptx_editor.views__pptx_editor.preview',
    plugin: '@xpert-ai/plugin-pptx-editor',
    entry: 'pptx-preview',
    mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    part: 'ppt/presentation.xml',
    limit: 25,
  },
  spreadsheet: {
    key: 'office.files__office.preview',
    plugin: '@xpert-ai/plugin-office-editor',
    entry: 'office-preview',
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    part: 'xl/workbook.xml',
    limit: 25,
  },
};

export function officeRenderer(kind: FileKind) {
  return kind === 'docx' || kind === 'pptx' || kind === 'spreadsheet'
    ? renderers[kind]
    : undefined;
}

export function reservedPreview(view: XpertExtensionViewManifest) {
  return (
    Object.values(renderers).some((renderer) => renderer.key === view.key) ||
    !!view.clientCommands?.some((command) => command.key === READ_PREVIEW)
  );
}

/** Check both the authorized listing and the fresh manifest before handing over any bytes. */
export function trustedPreview(
  view: XpertExtensionViewManifest,
  renderer: OfficeRenderer,
) {
  return (
    view.key === renderer.key &&
    view.source.provider === renderer.key.split('__')[0] &&
    view.source.plugin === renderer.plugin &&
    view.hostType === 'agent' &&
    view.slot === 'agent.workbench' &&
    view.visible !== false &&
    view.workbench?.menu?.enabled === false &&
    view.workbench.openMode === 'on-demand' &&
    view.view.type === 'remote_component' &&
    view.view.runtime === 'react' &&
    view.view.protocolVersion === 1 &&
    view.view.component.isolation === 'iframe' &&
    view.view.component.entry === renderer.entry &&
    !view.actions?.length &&
    !view.fileAccess &&
    view.clientCommands?.length === 1 &&
    view.clientCommands[0].key === READ_PREVIEW &&
    view.clientCommands[0].required === true
  );
}

export type OfficeRenderer = (typeof renderers)[keyof typeof renderers];
