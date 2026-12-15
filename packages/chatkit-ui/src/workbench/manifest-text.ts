import { normalizeRequestLanguage } from '@xpert-ai/chatkit-types';
import { resolveLocalizedText } from '../i18n/localized-text';

export function resolveManifestText(
  value:
    | string
    | { en_US: string; zh_Hans?: string; zh_Hant?: string }
    | undefined,
  fallback: string,
  locale: string,
) {
  return (
    resolveLocalizedText(value, normalizeRequestLanguage(locale)) ?? fallback
  );
}
