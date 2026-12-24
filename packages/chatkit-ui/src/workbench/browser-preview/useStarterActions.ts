import type { StartScreenPrompt } from '@xpert-ai/chatkit-types';
import { useWorkbench } from '../context';
import { useWorkbenchRuntime } from '../WorkbenchRuntime';
import { resolveWorkbenchAddress } from './workbench-address';

export function useStarterActions(
  prompts: StartScreenPrompt[] | undefined,
  onSelect?: (prompt: string) => void,
) {
  const { openBrowser, viewMenu, available } = useWorkbench();
  const apiUrl = useWorkbenchRuntime()?.apiUrl ?? '/';
  return (prompts ?? []).map((item) => {
    if (item.viewKey !== undefined) {
      const canOpenView =
        available === true &&
        viewMenu !== undefined &&
        viewMenu.views.some((view) => view.key === item.viewKey);
      return {
        label: item.label,
        icon: item.icon ?? ('analytics' as const),
        link: true,
        view: true,
        unavailable: !canOpenView,
        select: () => {
          if (canOpenView) viewMenu.onSelect(item.viewKey);
        },
      };
    }
    if (item.url === undefined) {
      const prompt = item.prompt;
      return {
        label: item.label,
        icon: item.icon,
        link: false,
        view: false,
        unavailable: false,
        select: () => onSelect?.(prompt),
      };
    }
    const address = resolveWorkbenchAddress(item.url, apiUrl);
    return {
      label: item.label,
      icon: item.icon ?? ('globe' as const),
      link: true,
      view: false,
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
