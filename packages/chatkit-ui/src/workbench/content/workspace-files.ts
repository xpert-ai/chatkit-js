import { z } from 'zod';
import type { XpertWorkspaceFile } from '@xpert-ai/xpert-sdk';
import { fileKind } from '../../lib/files/file-types';
import { validRelativePath } from '../native/files/workspace-file-utils';

export const WORKSPACE_FILES_PROVIDER = 'platform.workspace-files';
export const WORKSPACE_FILES_VIEW = `${WORKSPACE_FILES_PROVIDER}__files`;
export const OPEN_FILE_EDITOR = 'workspace.files.editor.open';

export const fileEditorPayload = z
  .object({
    path: z
      .string()
      .min(1)
      .max(2000)
      .refine(validRelativePath)
      .refine((path) => !/^[a-z]:\//i.test(path) && !/[\r\n]/.test(path)),
  })
  .strict();

/** Direct file links and the platform Files View share the same editor policy. */
export function fileEditorTarget(
  file: XpertWorkspaceFile,
  assistantId?: string | null,
  projectId?: string | null,
) {
  const kind = fileKind(file.filePath, file.mimeType);
  if (!['pptx', 'docx', 'pdf', 'spreadsheet'].includes(kind)) return 'native';
  if (!assistantId || (!projectId && kind !== 'spreadsheet'))
    return 'unavailable';
  return { assistantId, ...(projectId ? { projectId } : {}) };
}
