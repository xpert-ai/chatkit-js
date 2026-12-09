import { describe, expect, it } from 'vitest';
import type { RuntimeCapabilitiesResponse } from '@xpert-ai/xpert-sdk';
import { getRuntimeCapabilitiesSelectionAvailability } from './conversation-runtime-capabilities';
import type { RuntimeCapabilitiesSelection } from './runtime-capabilities';

const id = 'runtime-skill/v1/xpert/assistant/skill-1';
const capabilities: RuntimeCapabilitiesResponse = {
  skills: [
    {
      id,
      label: 'Writing',
      workspaceId: 'workspace',
      meta: {
        skillSource: {
          type: 'xpert',
          ownerId: 'assistant',
          label: 'Assistant',
          skillId: 'skill-1',
        },
      },
    },
  ],
  plugins: [],
  subAgents: [],
};
const selection = (
  ids: string[],
  workspaceId = 'workspace',
): RuntimeCapabilitiesSelection => ({
  mode: 'allowlist',
  skills: { ids, workspaceId },
  plugins: { nodeKeys: [] },
});

describe('persisted skill identities', () => {
  it('restores legacy selections and recommendations without duplicate skills', () => {
    const saved = selection(['skill-1', id]);
    saved.recommended = selection(['skill-1']);
    const result = getRuntimeCapabilitiesSelectionAvailability(
      saved,
      capabilities,
    );
    expect(result.selection.skills.ids).toEqual([id]);
    expect(result.selection.recommended?.skills.ids).toEqual([id]);
    expect(result.missing.skillIds).toEqual([]);
  });
  it('does not restore a skill from a different Workspace', () => {
    const result = getRuntimeCapabilitiesSelectionAvailability(
      selection(['skill-1'], 'other'),
      capabilities,
    );
    expect(result.selection.skills.ids).toEqual([]);
    expect(result.missing.skillIds).toEqual(['skill-1']);
  });
  it('does not guess an ambiguous source', () => {
    const result = getRuntimeCapabilitiesSelectionAvailability(
      selection(['skill-1']),
      {
        ...capabilities,
        skills: [
          ...capabilities.skills,
          { ...capabilities.skills[0], id: 'another-source' },
        ],
      },
    );
    expect(result.selection.skills.ids).toEqual([]);
    expect(result.missing.skillIds).toEqual(['skill-1']);
  });
  it('preserves an explicit empty selection', () => {
    expect(
      getRuntimeCapabilitiesSelectionAvailability(selection([]), capabilities)
        .selection.skills.ids,
    ).toEqual([]);
  });
  it('prefers an exact current ID over legacy aliases', () => {
    const result = getRuntimeCapabilitiesSelectionAvailability(
      selection(['skill-1']),
      {
        ...capabilities,
        skills: [
          ...capabilities.skills,
          { id: 'skill-1', label: 'Current', workspaceId: 'workspace' },
        ],
      },
    );
    expect(result.selection.skills.ids).toEqual(['skill-1']);
  });
});
