import React from 'react';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  chatkitLanguage,
  createToolComponent,
  render,
} from './ai.test-fixture';
import {
  getToolActivityLabel,
  ToolComponentGroup,
} from './tool-component-group';

describe('tool activity labels', () => {
  it('resolves the localized display title', () => {
    const item = createToolComponent('add_cube', {
      title: { en_US: 'Add Cube', zh_Hans: '添加 Cube' },
    });
    expect(getToolActivityLabel(item, 'zh-Hans')).toBe('添加 Cube');
    expect(getToolActivityLabel(item, 'en-US')).toBe('Add Cube');
  });

  it('renders an operation summary supplied through the display title', () => {
    const item = createToolComponent('add_cube', {
      title: '创建销售 Cube',
    });
    render(<ToolComponentGroup items={[item]} hasFollowingItem={false} />);
    fireEvent.click(screen.getByRole('button', { name: /创建销售 Cube/ }));
    expect(
      screen.getByRole('region', { name: 'Tool call details' }),
    ).toBeVisible();
    expect(screen.queryByText('Tool call')).not.toBeInTheDocument();
  });

  it('keeps the specific tool name for a failed call with no recorded input', () => {
    const item = createToolComponent('add_cube', {
      title: undefined,
      status: 'fail',
      error: 'Received tool input did not match expected schema',
    });
    render(<ToolComponentGroup items={[item]} hasFollowingItem={false} />);
    expect(
      screen.getByRole('button', { name: /^add_cube Failed/ }),
    ).toBeVisible();
  });

  it('retains a streamed title when a terminal event supplies no title', () => {
    const start = createToolComponent('add_cube', {
      title: '创建销售 Cube',
      status: 'running',
    });
    const end = {
      ...start,
      data: { category: 'Tool' as const, status: 'success' },
    };
    render(
      <ToolComponentGroup items={[start, end]} hasFollowingItem={false} />,
    );
    expect(
      screen.getByRole('button', { name: /^创建销售 Cube Completed/ }),
    ).toBeVisible();
  });

  it('uses the descriptive display message when the title repeats the tool name', () => {
    const item = createToolComponent('add_cube', { message: '创建销售 Cube' });
    expect(getToolActivityLabel(item, 'zh-Hans')).toBe('创建销售 Cube');
  });

  it('does not inspect tool inputs to choose a display title', () => {
    const item = createToolComponent('add_cube');
    Object.defineProperty(item.data, 'input', {
      get() {
        throw new Error('Tool input must not be read when resolving a title');
      },
    });
    expect(getToolActivityLabel(item, 'zh-Hans')).toBe('add_cube');
  });

  it('leaves the fallback to callers when the call has no display label', () => {
    const item = createToolComponent('unknown', {
      title: undefined,
      tool: undefined,
    });
    expect(getToolActivityLabel(item, 'zh-Hans')).toBeNull();
    expect(getToolActivityLabel(item, 'en-US')).toBeNull();
    expect(getToolActivityLabel(item, 'fr-FR')).toBeNull();
  });

  it.each([
    ['en-US', 'Tool call'],
    ['zh-CN', '工具调用'],
  ])(
    'uses the %s translation resource for an unnamed call',
    (language, label) => {
      chatkitLanguage.value = language;
      const item = createToolComponent('unknown', {
        title: undefined,
        tool: undefined,
      });
      render(<ToolComponentGroup items={[item]} hasFollowingItem={false} />);
      expect(
        screen.getByRole('button', { name: new RegExp(`^${label} Completed`) }),
      ).toBeVisible();
    },
  );
});
