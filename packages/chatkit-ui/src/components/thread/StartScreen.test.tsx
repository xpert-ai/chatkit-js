import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { StartScreen } from './StartScreen';
import {
  disabledWorkbenchContext,
  WorkbenchContext,
} from '../../workbench/context';
import { resolveWorkbenchAddress } from '../../workbench/browser-preview/workbench-address';
import type { XpertExtensionViewManifest } from '@xpert-ai/xpert-sdk';
import { ThemeProvider } from '../../providers/Theme';

vi.mock('../../i18n/useChatkitTranslation', () => ({
  useChatkitTranslation: () => ({
    t: (key: string) =>
      ({
        'startScreen.greeting': 'What can I help with today?',
      })[key] ?? key,
  }),
}));

const startScreen = {
  prompts: [
    {
      label: 'Analyze notice',
      prompt: 'Analyze this technical notice',
      icon: 'circle-question' as const,
    },
  ],
};

describe('StartScreen', () => {
  it('opens an explicit URL just like the address bar and keeps URL-shaped prompts as text', () => {
    const url = 'https://example.test/report?year=2026#monthly';
    const address = resolveWorkbenchAddress(url, '/api/ai');
    if (address.kind !== 'url') throw new Error('Invalid test address');
    const openBrowser = vi.fn();
    const onSelect = vi.fn();
    render(
      <WorkbenchContext.Provider
        value={{ ...disabledWorkbenchContext, enabled: true, openBrowser }}
      >
        <StartScreen
          startScreen={{
            prompts: [
              { label: 'Report', url },
              { label: 'Prompt', prompt: url },
              { label: 'Blocked', url: 'javascript:void(0)', prompt: '' },
            ],
          }}
          onSelect={onSelect}
        />
      </WorkbenchContext.Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Report' }));
    expect(openBrowser).toHaveBeenCalledWith({
      ...address.preview,
      title: 'Report',
    });
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Prompt' }));
    expect(onSelect).toHaveBeenCalledWith(url);
    expect(openBrowser).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Blocked' })).toBeDisabled();
  });

  it('disables URL starters when the Workbench browser is unavailable', () => {
    render(
      <StartScreen
        startScreen={{
          prompts: [{ label: 'Report', url: 'https://example.test/' }],
        }}
      />,
    );
    expect(screen.getByRole('button', { name: 'Report' })).toBeDisabled();
  });

  it('opens a permitted Workbench view without composing a prompt', () => {
    const viewKey = 'live-dashboard-library__explore';
    const onView = vi.fn();
    const onSelect = vi.fn();
    render(
      <WorkbenchContext.Provider
        value={{
          ...disabledWorkbenchContext,
          enabled: true,
          available: true,
          viewMenu: {
            locale: 'zh-CN',
            views: [
              {
                key: viewKey,
                title: { en_US: 'Explore examples', zh_Hans: '探索示例' },
              } as XpertExtensionViewManifest,
            ],
            onSelect: onView,
          },
        }}
      >
        <StartScreen
          startScreen={{ prompts: [{ label: '打开探索示例', viewKey }] }}
          onSelect={onSelect}
        />
      </WorkbenchContext.Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: '打开探索示例' }));
    expect(onView).toHaveBeenCalledWith(viewKey);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('disables a Workbench view starter when the view is not permitted', () => {
    const onView = vi.fn();
    render(
      <WorkbenchContext.Provider
        value={{
          ...disabledWorkbenchContext,
          enabled: true,
          available: true,
          viewMenu: {
            locale: 'zh-CN',
            views: [],
            onSelect: onView,
          },
        }}
      >
        <StartScreen
          startScreen={{
            prompts: [
              {
                label: '打开探索示例',
                viewKey: 'live-dashboard-library__explore',
              },
            ],
          }}
        />
      </WorkbenchContext.Provider>,
    );

    const button = screen.getByRole('button', { name: '打开探索示例' });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(onView).not.toHaveBeenCalled();
  });

  it('shows up to two floating examples only while the draft is empty', () => {
    const onSelect = vi.fn();
    const options = {
      promptsLayout: 'list' as const,
      prompts: ['One', 'Two', 'Three'].map((label) => ({
        label,
        prompt: label + ' prompt',
      })),
    };
    const { rerender } = render(
      <StartScreen
        startScreen={options}
        floating={{ hasDraft: false }}
        onSelect={onSelect}
      />,
    );
    expect(screen.getAllByRole('button')).toHaveLength(2);
    fireEvent.click(screen.getByText('Two'));
    expect(onSelect).toHaveBeenCalledWith('Two prompt');
    rerender(
      <StartScreen startScreen={options} floating={{ hasDraft: true }} />,
    );
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByRole('heading')).toBeVisible();
  });

  it('does not reserve prompt spacing when prompts are absent', () => {
    render(<StartScreen startScreen={{ greeting: 'Hello' }} />);

    const description = screen.getByText('Hello');

    expect(description.tagName).toBe('P');
    expect(description).toHaveClass('text-sm', 'line-clamp-3');
    expect(description).toHaveClass('leading-[1.5]');
    expect(description.parentElement).toHaveClass('max-w-[540px]');
    expect(screen.queryByText('Analyze notice')).not.toBeInTheDocument();
  });

  it('keeps greeting spacing when prompt cards are present', () => {
    render(<StartScreen startScreen={startScreen} />);

    expect(
      screen.queryByText('What can I help with today?'),
    ).not.toBeInTheDocument();
    expect(screen.getByText('Analyze notice')).toBeInTheDocument();
    expect(screen.getByText('Analyze notice').closest('div')).toHaveClass(
      'grid',
    );
  });

  it('selects the configured prompt text from a single card', () => {
    const onSelect = vi.fn();
    const { rerender } = render(
      <StartScreen startScreen={startScreen} onSelect={onSelect} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Analyze notice' }));
    expect(onSelect).toHaveBeenCalledWith('Analyze this technical notice');

    rerender(
      <StartScreen startScreen={startScreen} onSelect={onSelect} disabled />,
    );
    const button = screen.getByRole('button', { name: 'Analyze notice' });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('renders the assistant identity and configured avatar in the hero layout', () => {
    render(
      <ThemeProvider>
        <StartScreen
          assistantTitle="销售顾问"
          assistantDescription="梳理客户需求，准备下一步行动"
          assistantAvatar={{ url: 'https://example.test/avatar.png' }}
          showAvatar
          startScreen={{
            prompts: [
              { label: '准备客户沟通会议', prompt: '准备客户沟通会议' },
            ],
          }}
        />
      </ThemeProvider>,
    );

    expect(screen.getByRole('heading', { name: '销售顾问' })).toBeVisible();
    expect(
      screen.queryByText('梳理客户需求，准备下一步行动'),
    ).not.toBeInTheDocument();
    expect(screen.getByText('销')).toBeVisible();
    expect(
      screen.getByRole('button', { name: '准备客户沟通会议' }),
    ).toBeVisible();
  });

  it('uses compact two-column starter cards and clamps the description', () => {
    const { container } = render(
      <StartScreen
        assistantTitle="技能工作助手"
        assistantDescription="第一行描述。第二行描述。第三行描述。第四行描述。"
        startScreen={{
          prompts: [
            { label: '你好', prompt: '专家' },
            { label: '对话体验', prompt: '开始对话体验' },
          ],
        }}
      />,
    );

    expect(screen.queryByText(/第一行描述/)).not.toBeInTheDocument();
    const grid = container.querySelector('[class~="sm:grid-cols-2"]');
    expect(grid).toHaveClass('grid', 'gap-2.5', 'sm:grid-cols-2');
    expect(screen.getByRole('button', { name: '你好' })).toHaveClass(
      'rounded-[12px]',
      'px-[14px]',
      'py-[14px]',
      'text-xs',
    );
    expect(screen.getByRole('button', { name: '对话体验' })).toHaveClass(
      'rounded-[12px]',
      'px-[14px]',
      'py-[14px]',
      'text-xs',
    );
  });

  it('does not repeat the title as the description', () => {
    render(
      <StartScreen
        assistantTitle="技能工作助手"
        startScreen={{ greeting: '技能工作助手' }}
      />,
    );

    expect(screen.getByRole('heading', { name: '技能工作助手' })).toBeVisible();
    expect(
      screen.queryByText('技能工作助手', { selector: 'p' }),
    ).not.toBeInTheDocument();
  });

  it('keeps a greeting as body text while the configured title is unavailable', () => {
    render(
      <StartScreen
        startScreen={{ greeting: '梳理客户需求，准备下一步行动' }}
      />,
    );

    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.getByText('梳理客户需求，准备下一步行动')).toHaveClass(
      'text-sm',
      'leading-[1.5]',
      'line-clamp-3',
    );
  });

  it('keeps a description at body size when no title is configured', () => {
    render(
      <StartScreen
        assistantDescription="梳理客户需求，准备下一步行动"
        startScreen={{ greeting: '梳理客户需求，准备下一步行动' }}
      />,
    );

    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    const description = screen.getByText('梳理客户需求，准备下一步行动');
    expect(description.tagName).toBe('P');
    expect(description).toHaveClass('text-sm', 'leading-[1.5]', 'line-clamp-3');
  });
});
