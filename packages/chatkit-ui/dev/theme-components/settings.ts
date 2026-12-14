export const radii = ['sharp', 'soft', 'round', 'pill'] as const;
export const densities = ['compact', 'normal', 'spacious'] as const;
export const schemes = ['light', 'dark'] as const;
export const sections = [
  'all',
  'buttons',
  'inputs',
  'selection',
  'surfaces',
  'calendar',
  'question',
] as const;
export type Settings = {
  radius: (typeof radii)[number];
  density: (typeof densities)[number];
  colorScheme: (typeof schemes)[number];
  section: (typeof sections)[number];
};

export function initialSettings(): Settings {
  const query = new URLSearchParams(location.search);
  return {
    radius: radii.find((value) => value === query.get('radius')) ?? 'pill',
    density:
      densities.find((value) => value === query.get('density')) ?? 'spacious',
    colorScheme:
      schemes.find((value) => value === query.get('colorScheme')) ?? 'light',
    section: sections.find((value) => value === query.get('section')) ?? 'all',
  };
}

export function isSettings(value: unknown): value is Settings {
  return (
    typeof value === 'object' &&
    value !== null &&
    'radius' in value &&
    radii.some((item) => item === value.radius) &&
    'density' in value &&
    densities.some((item) => item === value.density) &&
    'colorScheme' in value &&
    schemes.some((item) => item === value.colorScheme) &&
    'section' in value &&
    sections.some((item) => item === value.section)
  );
}

// Preview-only snapshot of the four tokens changed from HEAD (0469c9b8).
// The production components and every other theme token remain identical.
// Match both ThemeProvider and Radix portal styles inside the isolated iframe.
export function baselineCss(settings: Settings) {
  const tokens = [
    settings.radius === 'pill'
      ? '--chat-panel-radius: calc(var(--radius, 0.625rem) + 12px) !important; --chat-item-radius: calc(var(--radius, 0.625rem) + 4px) !important;'
      : '',
    settings.density === 'spacious'
      ? '--density-padding: 1.5rem !important; --density-gap: 1rem !important;'
      : '',
  ].join('\n');
  return `[data-theme-preview-baseline] [style*="--chat-panel-radius"] { ${tokens} }`;
}
