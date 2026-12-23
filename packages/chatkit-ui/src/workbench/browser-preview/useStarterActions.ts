import type { StartScreenPrompt } from '@xpert-ai/chatkit-types';
import { useWorkbench } from '../context';
import { useWorkbenchRuntime } from '../WorkbenchRuntime';
import { resolveWorkbenchAddress } from './workbench-address';

export function useStarterActions(
  prompts: StartScreenPrompt[] | undefined,
  onSelect?: (prompt: string) => void,
) {
  const { openBrowser } = useWorkbench();
  const apiUrl = useWorkbenchRuntime()?.apiUrl ?? '/';
  return (prompts ?? []).map((item) => {
    if (item.url === undefined) {
      const prompt = item.prompt;
      return {
        label: item.label,
        icon: item.icon,
        link: false,
        unavailable: false,
        select: () => onSelect?.(prompt),
      };
    }
    const address = resolveWorkbenchAddress(item.url, apiUrl);
    return {
      label: item.label,
      icon: item.icon ?? ('globe' as const),
      link: true,
      unavailable: address.kind !== 'url' || !openBrowser,
      select() {
        if (address.kind === 'url') {
          openBrowser?.({
            ...address.preview,
            title: item.label || address.preview.title,
          });
        }
      },
    };
  });
}
