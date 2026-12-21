import type { XpertExtensionViewManifest } from '@xpert-ai/xpert-sdk';
import JSZip from 'jszip';
import { assert } from 'vitest';
import { officeRenderer, READ_PREVIEW } from './manifest';

const renderer = officeRenderer('docx');
assert.isDefined(renderer);
export const docx = renderer;
export const view: XpertExtensionViewManifest = {
  key: 'docx_editor.files__docx_editor.preview',
  slot: 'agent.workbench',
  hostType: 'agent',
  title: { en_US: 'Word' },
  source: {
    provider: 'docx_editor.files',
    plugin: '@xpert-ai/plugin-docx-editor',
  },
  workbench: { openMode: 'on-demand', menu: { enabled: false } },
  view: {
    type: 'remote_component',
    runtime: 'react',
    protocolVersion: 1,
    component: { isolation: 'iframe', entry: 'docx-preview' },
    dataSource: { mode: 'platform' },
  },
  dataSource: { mode: 'platform' },
  clientCommands: [{ key: READ_PREVIEW, required: true }],
};
export async function file(part: string, version = '1') {
  const zip = new JSZip();
  zip.file('[Content_Types].xml', '<Types/>');
  zip.file(part, version);
  return new Blob([
    Uint8Array.from(await zip.generateAsync({ type: 'uint8array' })),
  ]);
}
