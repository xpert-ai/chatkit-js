import type { AgentRunInfo } from '../../../lib/agent-runs';
import type { ChatkitAvatarData } from '../../ui/chatkit-avatar';

type DynamicAvatarIcon = {
  background: string;
  foreground: string;
};

// These small, local SVGs follow the pastel geometric language used by the
// Codex execution list. Keeping them in the UI bundle avoids a runtime
// dependency on the desktop app's private assets.
const DYNAMIC_AVATAR_ICONS: readonly DynamicAvatarIcon[] = [
  { background: '#dbeafe', foreground: '#3b82f6' },
  { background: '#fce7f3', foreground: '#ec4899' },
  { background: '#ede9fe', foreground: '#8b5cf6' },
  { background: '#e0e7ff', foreground: '#6366f1' },
  { background: '#d1fae5', foreground: '#10b981' },
  { background: '#ffedd5', foreground: '#f97316' },
  { background: '#cffafe', foreground: '#06b6d4' },
  { background: '#e5e7eb', foreground: '#374151' },
];

function stableHash(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) | 0;
  }
  return hash >>> 0;
}

function iconSvg(icon: DynamicAvatarIcon, variant: number): string {
  const shapes = [
    `<path fill="${icon.foreground}" d="M20 5c4.5 0 7.7 5.5 5.2 9.4-2.6 4-8.8 4-10.4-.6C13.5 9.9 16 5 20 5Zm0 30c-4.5 0-7.7-5.5-5.2-9.4 2.6-4 8.8-4 10.4.6C26.5 30.1 24 35 20 35ZM5 20c0-4.5 5.5-7.7 9.4-5.2 4 2.6 4 8.8-.6 10.4C9.9 26.5 5 24 5 20Zm30 0c0 4.5-5.5 7.7-9.4 5.2-4-2.6-4-8.8.6-10.4C30.1 13.5 35 16 35 20Z"/>`,
    `<path fill="${icon.foreground}" d="m20 5 4.5 10.5L35 20l-10.5 4.5L20 35l-4.5-10.5L5 20l10.5-4.5L20 5Z"/><circle cx="20" cy="20" r="4" fill="${icon.background}"/>`,
    `<path fill="${icon.foreground}" d="M20 4a16 16 0 1 0 0 32 16 16 0 0 0 0-32Zm0 5a11 11 0 0 1 8.8 4.4l-5.1 3a5.5 5.5 0 0 0-7.4 0l-5.1-3A11 11 0 0 1 20 9Zm-8.8 8.4 5.1 3a5.5 5.5 0 0 0 0 3.2l-5.1 3a11 11 0 0 1 0-9.2Zm3.6 12.1 5.1-3a5.5 5.5 0 0 0 3.2 0l5.1 3a11 11 0 0 1-13.4 0Zm14.8-3-5.1-3a5.5 5.5 0 0 0 0-3.2l5.1-3a11 11 0 0 1 0 9.2Z"/>`,
    `<path fill="${icon.foreground}" d="M20 4 33 17l-5 2 5 4-13 13L7 23l5-2-5-4L20 4Z"/><path fill="${icon.background}" d="m20 11 6 6-6 6-6-6 6-6Z"/>`,
    `<circle cx="20" cy="20" r="14" fill="none" stroke="${icon.foreground}" stroke-width="4"/><path fill="${icon.foreground}" d="M20 6a14 14 0 0 1 0 28l-4-5 4-4a5 5 0 0 0 0-10l-4-4 4-5Z"/>`,
    `<path fill="${icon.foreground}" d="M20 4c4.4 0 8 3.6 8 8 0 2.3-1 4.4-2.5 5.9C31.3 19.2 35 23.2 35 28H5c0-4.8 3.7-8.8 9.5-10.1A8 8 0 0 1 12 12c0-4.4 3.6-8 8-8Z"/><circle cx="20" cy="27" r="3" fill="${icon.background}"/>`,
    `<path fill="${icon.foreground}" d="M20 5a15 15 0 1 0 0 30 15 15 0 0 0 0-30Zm0 5a10 10 0 0 1 8.7 5H23v-5h-3Zm-5 0v5H8.3a10 10 0 0 1 6.7-5ZM8 20c0-1.1.2-2.1.5-3H15v6H8.5c-.3-1-.5-1.9-.5-3Zm7 10a10 10 0 0 1-6.7-5H15v5Zm3 0v-5h4v5h-4Zm0-8v-6h4v6h-4Zm7 8v-5h6.7a10 10 0 0 1-6.7 5Zm0-8v-6h6.5c.3 1 .5 1.9.5 3s-.2 2-.5 3H25Z"/>`,
    `<path fill="${icon.foreground}" d="m8 8 9 2 6-5 9 9-5 6 2 9-12 4-4-9-8-5 3-11Zm7 5-4 4 4 4 4-4-4-4Zm8 6-4 4 4 4 4-4-4-4Z"/>`,
  ];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" role="img" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="${icon.background}"/>${shapes[variant % shapes.length]}</svg>`;
}

function isDynamicSubAgent(info: AgentRunInfo): boolean {
  return info.invocationKind === 'sub_agent' && Boolean(info.worker);
}

/**
 * Resolve the avatar used by every external-assistant surface.
 *
 * Fixed assistants keep their configured avatar. Dynamic worker executions
 * receive a stable local icon derived from their execution id, even when the
 * execution payload also contains the parent team's avatar. This keeps dynamic
 * workers visually distinct across rerenders and navigation.
 */
export function resolveExternalAssistantAvatar(
  info: AgentRunInfo,
): ChatkitAvatarData | undefined {
  if (!isDynamicSubAgent(info)) return info.avatar;

  const iconIndex = stableHash(info.id) % DYNAMIC_AVATAR_ICONS.length;
  const icon = DYNAMIC_AVATAR_ICONS[iconIndex];
  return {
    url: `data:image/svg+xml,${encodeURIComponent(iconSvg(icon, iconIndex))}`,
  };
}
