import { PrimitiveThemeProvider } from '@xpert-ai/chatkit-primitives';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ComposerMenu } from './ComposerMenu';

const themeMock = vi.hoisted(() => ({
  radius: 'soft' as 'pill' | 'round' | 'soft' | 'sharp',
}));

vi.mock('../../i18n/useChatkitTranslation', () => ({
  useChatkitTranslation: () => ({
    i18n: { language: 'en-US' },
    t: (key: string, options?: { project?: string }) => {
      const labels: Record<string, string> = {
        'composer.openMenu': 'Open menu',
        'composer.closeMenu': 'Close menu',
        'composer.addAttachment': 'Add attachment',
        'composer.planMode': 'Plan mode',
        'composer.planModeActive': 'Plan',
        'composer.disablePlanMode': 'Turn off plan mode',
        'composer.capabilities.skills': 'Skills',
        'composer.capabilities.agent': 'Agent',
        'composer.capabilities.xpertAgent': 'Xpert',
        'composer.capabilities.agentDetails': 'Agent details',
        'composer.capabilities.type': 'Type',
        'composer.capabilities.identifier': 'ID',
        'composer.capabilities.tools': 'Tools',
        'composer.capabilities.toolsets': 'Toolsets',
        'composer.capabilities.knowledge': 'Knowledge',
        'composer.workbuddy.targets': 'Goals',
        'composer.workbuddy.experts': 'Experts',
        'composer.workbuddy.connectors': 'Connectors',
        'composer.workbuddy.searchSkills': 'Search skills',
        'composer.workbuddy.searchExperts': 'Search experts',
        'composer.workbuddy.emptySkills': 'No matching skills',
        'composer.workbuddy.emptyExperts': 'No matching experts',
        'composer.workbuddy.expertSkills': 'Expert skills',
        'composer.workbuddy.projectSkills': `${options?.project ?? ''} project skills`,
        'chat.goal.label': 'Goal',
        'chat.goal.hide': 'Hide goal',
      };
      return labels[key] ?? key;
    },
  }),
}));

vi.mock('../../providers/Theme', () => ({
  useTheme: () => ({ theme: { radius: themeMock.radius } }),
}));

describe('ComposerMenu', () => {
  beforeEach(() => {
    themeMock.radius = 'soft';
  });

  function openMenu() {
    const trigger = screen.getByRole('button', { name: 'Open menu' });
    trigger.focus();
    fireEvent.keyDown(trigger, { key: 'Enter', code: 'Enter' });
  }

  function renderInChatkit(
    ui: Parameters<typeof render>[0],
    initialWidth: number,
  ) {
    let width = initialWidth;
    const view = render(<div data-chatkit-root="">{ui}</div>);
    const root = view.container.querySelector<HTMLElement>(
      '[data-chatkit-root]',
    );
    const trigger = screen.getByRole('button', { name: 'Open menu' });

    if (!root) {
      throw new Error('Expected ChatKit root');
    }

    vi.spyOn(root, 'getBoundingClientRect').mockImplementation(
      () => new DOMRect(0, 0, width, 640),
    );
    vi.spyOn(trigger, 'getBoundingClientRect').mockImplementation(
      () => new DOMRect(16, 560, 36, 36),
    );

    return {
      ...view,
      setWidth(nextWidth: number) {
        width = nextWidth;
        fireEvent(window, new Event('resize'));
      },
    };
  }

  it('smoothly rotates the standalone plus while retaining the theme radius', () => {
    render(<ComposerMenu />);

    const trigger = screen.getByRole('button', { name: 'Open menu' });
    expect(
      trigger.querySelector('[data-icon-name="Plus"]'),
    ).toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    trigger.focus();
    fireEvent.keyDown(trigger, { key: 'Enter', code: 'Enter' });

    const closeTrigger = screen.getByRole('button', { name: 'Close menu' });
    expect(closeTrigger.querySelector('[data-icon-name="Plus"]')).toHaveClass(
      'rotate-45',
      'duration-300',
    );
    expect(
      closeTrigger.querySelector('[data-icon-name="X"]'),
    ).not.toBeInTheDocument();
    expect(closeTrigger).toHaveClass(
      'rounded-chat-item',
      'aria-expanded:bg-foreground/10',
    );
    expect(closeTrigger).toHaveAttribute('aria-expanded', 'true');

    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    expect(
      screen.getByRole('button', { name: 'Open menu' }),
    ).toBeInTheDocument();
  });

  it('renders the five fixed WorkBuddy primary actions', () => {
    render(<ComposerMenu connectorsEnabled />);
    openMenu();

    const labels = [
      'Add attachment',
      'Goals',
      'Experts',
      'Skills',
      'Connectors',
    ];
    expect(
      screen.getAllByRole('menuitem').map((item) => item.textContent),
    ).toEqual(labels);
    for (const label of labels) {
      expect(screen.getByRole('menuitem', { name: label })).toHaveClass(
        'font-normal',
      );
    }
    expect(screen.queryByText('Plugins')).not.toBeInTheDocument();
  });

  it('uses a shared small label and icon scale for primary actions', () => {
    render(<ComposerMenu goalCommandAvailable />);
    openMenu();

    const menuContent = document.querySelector(
      '[data-slot="dropdown-menu-content"]',
    );
    const primaryPanel = document.querySelector(
      '[data-slot="composer-primary-panel"]',
    );
    expect(menuContent).toHaveClass('p-1');
    expect(primaryPanel).toHaveClass('p-1', 'ring-1', 'ring-foreground/10');
    expect(primaryPanel).not.toHaveClass('p-0', 'p-3', 'ring-0');
    expect(
      primaryPanel?.querySelector('[data-slot="dropdown-menu-separator"]'),
    ).toHaveClass('my-1');
    for (const item of screen.getAllByRole('menuitem')) {
      expect(item).toHaveClass('text-sm', 'rounded-chat-item');
      expect(item.querySelector('span')).not.toHaveClass('text-base');
      expect(item.querySelector('svg')).toHaveClass('size-4');
    }

    fireEvent.click(screen.getByRole('menuitem', { name: 'Goals' }));
    const targetItems = screen.getAllByRole('switch');
    expect(targetItems[0]?.parentElement).toHaveClass(
      'p-(--composer-row-padding)',
    );
    for (const item of targetItems) {
      expect(item).toHaveClass('text-sm', 'rounded-chat-item');
    }
  });

  it('opens the attachment callback before closing the menu', () => {
    const onAttachmentClick = vi.fn();
    render(
      <ComposerMenu
        composer={{ attachments: { enabled: true } }}
        onAttachmentClick={onAttachmentClick}
      />,
    );
    openMenu();

    fireEvent.click(screen.getByRole('menuitem', { name: 'Add attachment' }));

    expect(onAttachmentClick).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole('button', { name: 'Open menu' }),
    ).toBeInTheDocument();
  });

  it('keeps theme radius on the panel and expanded close button', () => {
    themeMock.radius = 'pill';
    render(
      <PrimitiveThemeProvider theme={{ radius: themeMock.radius }}>
        <ComposerMenu />
      </PrimitiveThemeProvider>,
    );
    openMenu();

    expect(
      document.querySelector('[data-slot="composer-primary-panel"]'),
    ).toHaveClass('rounded-chat-panel');
    expect(
      screen.getByRole('menu').style.getPropertyValue('--chat-panel-radius'),
    ).toContain('+ 22px');
    expect(screen.getByRole('button', { name: 'Close menu' })).toHaveClass(
      'rounded-chat-item',
    );
  });

  it('opens goals in place, returns to the primary menu, and preserves its controls', () => {
    const onGoalPanelOpenChange = vi.fn();
    const onPlanModeChange = vi.fn();
    render(
      <ComposerMenu
        goalCommandAvailable
        onGoalPanelOpenChange={onGoalPanelOpenChange}
        onPlanModeChange={onPlanModeChange}
      />,
    );
    openMenu();

    fireEvent.click(screen.getByRole('menuitem', { name: 'Goals' }));
    const menuContent = document.querySelector(
      '[data-slot="dropdown-menu-content"]',
    );
    const secondaryPanel = document.querySelector(
      '[data-slot="composer-secondary-panel"]',
    );
    const secondaryScroll = document.querySelector(
      '[data-slot="composer-secondary-scroll"]',
    );
    expect(menuContent).toHaveClass(
      'w-[16.5rem]',
      'max-w-(--radix-dropdown-menu-content-available-width)',
      'overflow-hidden',
      'p-1',
    );
    expect(
      document.querySelector('[data-slot="composer-primary-panel"]'),
    ).not.toBeInTheDocument();
    expect(secondaryPanel).toHaveClass(
      'flex-1',
      'max-w-full',
      'overflow-hidden',
      'ring-1',
      'ring-foreground/10',
    );
    expect(secondaryPanel).not.toHaveClass('ring-0');
    expect(secondaryScroll).toHaveClass(
      'w-full',
      'min-w-0',
      'overflow-x-hidden',
    );
    expect(secondaryScroll?.firstElementChild).toHaveClass('w-full', 'min-w-0');

    const goal = screen.getByRole('switch', { name: 'Goal' });
    const plan = screen.getByRole('switch', { name: 'Plan mode' });
    fireEvent.click(goal);
    fireEvent.click(plan);
    expect(onGoalPanelOpenChange).toHaveBeenCalledWith(true);
    expect(onPlanModeChange).toHaveBeenCalledWith(true);
    expect(
      screen.getByRole('button', { name: 'Close menu' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('menuitem', { name: 'Goals' }));
    expect(
      document.querySelector('[data-slot="composer-primary-panel"]'),
    ).toBeInTheDocument();
    expect(
      document.querySelector('[data-slot="composer-secondary-panel"]'),
    ).not.toBeInTheDocument();
  });

  it('expands secondary panels to the right when ChatKit is wide and switches in place after it narrows', async () => {
    const view = renderInChatkit(
      <ComposerMenu goalCommandAvailable connectorsEnabled />,
      800,
    );
    openMenu();

    const menuContent = document.querySelector(
      '[data-slot="dropdown-menu-content"]',
    );
    await waitFor(() =>
      expect(menuContent).toHaveAttribute('data-layout', 'wide'),
    );

    const primary = document.querySelector(
      '[data-slot="composer-primary-panel"]',
    );
    expect(primary).toHaveClass('w-44');
    fireEvent.click(screen.getByRole('menuitem', { name: 'Goals' }));
    expect(document.querySelector('[data-slot="composer-primary-panel"]')).toBe(
      primary,
    );
    expect(
      document.querySelector('[data-slot="composer-secondary-panel"]'),
    ).toHaveClass('flex-1');
    expect(menuContent).toHaveClass('w-[33rem]', 'overflow-visible');
    expect(
      document.querySelector(
        '[data-slot="composer-secondary-panel"] [data-icon-name="ArrowLeft"]',
      ),
    ).not.toBeInTheDocument();

    view.setWidth(480);

    await waitFor(() =>
      expect(menuContent).toHaveAttribute('data-layout', 'narrow'),
    );
    expect(
      document.querySelector('[data-slot="composer-primary-panel"]'),
    ).not.toBeInTheDocument();
    expect(menuContent).toHaveClass('w-[16.5rem]', 'overflow-hidden');
    expect(
      document.querySelector(
        '[data-slot="composer-secondary-panel"] [data-icon-name="ArrowLeft"]',
      ),
    ).toBeInTheDocument();
  });

  describe('submenu hover', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      return () => vi.useRealTimers();
    });

    // jsdom 25 does not implement PointerEvent.
    function pointAt(item: HTMLElement, pointerType = 'mouse') {
      fireEvent(
        item,
        Object.assign(new MouseEvent('pointerover', { bubbles: true }), {
          pointerType,
        }),
      );
    }

    function settleHover() {
      act(() => vi.advanceTimersByTime(200));
    }

    it('previews and switches panels, retaining the search query and focus on explicit activation', () => {
      renderInChatkit(<ComposerMenu />, 800);
      openMenu();
      const skills = screen.getByRole('menuitem', { name: 'Skills' });
      const experts = screen.getByRole('menuitem', { name: 'Experts' });
      pointAt(skills);
      settleHover();
      const search = screen.getByPlaceholderText('Search skills');
      expect(skills).toHaveAttribute('aria-expanded', 'true');
      expect(search).not.toHaveFocus();
      fireEvent.pointerOut(skills, { relatedTarget: search });
      fireEvent.click(skills);
      expect(search).toHaveFocus();
      fireEvent.change(search, { target: { value: 'draft' } });
      pointAt(skills);
      settleHover();
      expect(search).toHaveValue('draft');

      pointAt(experts);
      settleHover();
      const expertSearch = screen.getByPlaceholderText('Search experts');
      expect(expertSearch).toHaveValue('');
      fireEvent.keyDown(experts, { key: 'Enter' });
      expect(expertSearch).toHaveFocus();
    });

    it('ignores touch, disabled items and brief pass-throughs, and cancels preview on resize', () => {
      const view = renderInChatkit(<ComposerMenu />, 800);
      openMenu();
      const skills = screen.getByRole('menuitem', { name: 'Skills' });
      const expectClosed = () =>
        expect(skills).toHaveAttribute('aria-expanded', 'false');
      pointAt(skills, 'touch');
      settleHover();
      expectClosed();
      pointAt(screen.getByRole('menuitem', { name: 'Connectors' }));
      settleHover();
      expect(
        screen.queryByText('composer.connectors.scopeUnavailable'),
      ).not.toBeInTheDocument();

      pointAt(skills);
      fireEvent.pointerOut(skills);
      settleHover();
      expectClosed();
      pointAt(skills);
      view.setWidth(480);
      settleHover();
      expectClosed();
      pointAt(skills);
      settleHover();
      expectClosed();
      fireEvent.click(skills);
      expect(screen.getByPlaceholderText('Search skills')).toHaveFocus();
      expect(skills).not.toBeInTheDocument();
    });
  });

  it('searches and selects skills in the secondary panel', () => {
    const onRuntimeCapabilityToggle = vi.fn();
    render(
      <ComposerMenu
        runtimeCapabilities={{
          skills: [
            {
              id: 'research',
              workspaceId: 'workspace-1',
              label: 'Research Skill',
              description: 'Search and summarize',
            },
            {
              id: 'writer',
              workspaceId: 'workspace-1',
              label: 'Writer Skill',
              description: 'Write copy',
            },
          ],
          plugins: [
            {
              nodeKey: 'legacy-plugin',
              provider: 'legacy',
              label: 'Legacy Plugin',
            },
          ],
          subAgents: [],
        }}
        selectedRuntimeCapabilities={{
          mode: 'allowlist',
          skills: { workspaceId: 'workspace-1', ids: [] },
          plugins: { nodeKeys: [] },
          subAgents: { nodeKeys: [] },
        }}
        onRuntimeCapabilityToggle={onRuntimeCapabilityToggle}
      />,
    );
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: /Skills/ }));

    expect(
      screen
        .getByRole('menuitem', { name: 'Skills' })
        .querySelector('[data-icon-name="ArrowLeft"]'),
    ).toBeInTheDocument();
    expect(
      document.querySelector('[data-slot="composer-primary-panel"]'),
    ).not.toBeInTheDocument();
    expect(screen.getByPlaceholderText('Search skills')).toHaveClass(
      'text-sm',
      'focus-visible:ring-offset-0',
    );
    expect(
      document.querySelector('[data-slot="composer-capability-list"]'),
    ).not.toHaveClass('pr-3');

    fireEvent.change(screen.getByPlaceholderText('Search skills'), {
      target: { value: 'research' },
    });
    expect(
      screen.getByRole('menuitemcheckbox', { name: /Research Skill/ }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Writer Skill')).not.toBeInTheDocument();
    expect(screen.queryByText('Legacy Plugin')).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('menuitemcheckbox', { name: /Research Skill/ }),
    );
    expect(onRuntimeCapabilityToggle).toHaveBeenCalledWith(
      'skill',
      'research',
      true,
    );
  });

  it('insets the search field from the panel edge using the control spacing', () => {
    render(
      <ComposerMenu
        runtimeCapabilities={{ skills: [], plugins: [], subAgents: [] }}
      />,
    );
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: /Skills/ }));

    const secondaryPanel = document.querySelector(
      '[data-slot="composer-secondary-panel"]',
    );
    expect(
      secondaryPanel?.querySelector('[data-slot="dropdown-menu-separator"]'),
    ).toHaveClass('my-0');

    const panelSearch = document.querySelector(
      '[data-slot="composer-panel-search"]',
    );
    expect(panelSearch).not.toBeNull();
    expect(panelSearch).toHaveClass('p-(--composer-control-padding-inline)');
  });

  it('groups same-name Xpert and Project skills without overwriting either source', () => {
    render(
      <ComposerMenu
        runtimeCapabilities={{
          skills: [
            {
              id: 'runtime-skill/v1/xpert/xpert-1/docx-editor',
              workspaceId: 'workspace-1',
              label: 'docx-editor',
              description: 'Edit DOCX files',
              meta: {
                skillSource: {
                  type: 'xpert',
                  ownerId: 'xpert-1',
                  label: 'DOCX assistant',
                  skillId: 'docx-editor',
                },
              },
            },
            {
              id: 'runtime-skill/v1/project/project-1/docx-editor',
              workspaceId: 'project:project-1',
              label: 'docx-editor',
              description: 'Project DOCX rules',
              meta: {
                skillSource: {
                  type: 'project',
                  ownerId: 'project-1',
                  label: 'Workbench 1',
                  skillId: 'docx-editor',
                },
              },
            },
          ],
          plugins: [],
          subAgents: [],
        }}
        selectedRuntimeCapabilities={{
          mode: 'allowlist',
          skills: {
            workspaceId: 'workspace-1',
            ids: [
              'runtime-skill/v1/xpert/xpert-1/docx-editor',
              'runtime-skill/v1/project/project-1/docx-editor',
            ],
          },
          plugins: { nodeKeys: [] },
          subAgents: { nodeKeys: [] },
        }}
      />,
    );
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: /Skills/ }));

    expect(screen.getByText('Expert skills')).toBeInTheDocument();
    expect(screen.getByText('Workbench 1 project skills')).toBeInTheDocument();
    expect(screen.getByText('Expert skills')).toHaveClass('font-normal');
    expect(screen.getByText('Workbench 1 project skills')).toHaveClass(
      'font-normal',
    );
    expect(
      screen.getAllByRole('menuitemcheckbox', { name: /docx-editor/ }),
    ).toHaveLength(2);
  });

  it('vertically centers skills that have no description', () => {
    render(
      <ComposerMenu
        runtimeCapabilities={{
          skills: [
            {
              id: 'no-description',
              workspaceId: 'workspace-1',
              label: 'No description',
            },
            {
              id: 'with-description',
              workspaceId: 'workspace-1',
              label: 'With description',
              description: 'Helpful details',
            },
          ],
          plugins: [],
          subAgents: [],
        }}
      />,
    );
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: /Skills/ }));

    expect(
      screen.getByRole('menuitemcheckbox', { name: 'No description' }),
    ).toHaveClass('items-center');
    expect(
      screen.getByRole('menuitemcheckbox', { name: /With description/ }),
    ).toHaveClass('items-start');
  });

  it('uses the correct empty copy for the Experts panel', () => {
    render(
      <ComposerMenu
        runtimeCapabilities={{ skills: [], plugins: [], subAgents: [] }}
      />,
    );
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Experts' }));

    expect(screen.getByPlaceholderText('Search experts')).toHaveClass(
      'h-(--composer-control-height)',
      'text-sm',
    );
    expect(screen.getByText('No matching experts')).toBeInTheDocument();
  });

  it('keeps the Connector content responsive inside the secondary scroller', () => {
    render(<ComposerMenu connectorsEnabled />);
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Connectors' }));

    expect(
      document.querySelector('[data-slot="composer-connector-panel"]'),
    ).toHaveClass('w-full', 'min-w-0', 'max-w-full');
    expect(
      document.querySelector('[data-slot="composer-connector-panel"]'),
    ).not.toHaveClass(
      'h-[30rem]',
      'max-h-[70vh]',
      'w-[30rem]',
      'max-w-[calc(100vw-1rem)]',
    );
    expect(
      document.querySelector('[data-slot="composer-secondary-scroll"]'),
    ).toHaveClass('w-full', 'min-w-0', 'overflow-x-hidden');
    expect(
      document.querySelector('[data-slot="composer-secondary-panel"]'),
    ).toHaveClass('flex-1', 'min-w-0', 'max-w-full', 'overflow-hidden');
    expect(
      document.querySelector('[data-slot="composer-secondary-scroll"]')
        ?.firstElementChild,
    ).toHaveClass('w-full', 'min-w-0');
    expect(
      document.querySelector('[data-slot="composer-secondary-scroll"]')
        ?.firstElementChild,
    ).not.toHaveClass('min-w-80', 'min-w-[30rem]');
  });

  it('shows runtime sub-agents and their hover details under Experts', async () => {
    const onRuntimeCapabilityToggle = vi.fn();
    render(
      <ComposerMenu
        runtimeCapabilities={{
          skills: [],
          plugins: [],
          subAgents: [
            {
              nodeKey: 'researcher',
              type: 'agent',
              label: 'Researcher',
              name: 'researcher',
              description: 'Research helper',
              avatar: { background: '#123456' },
              agentKey: 'agent-researcher',
              toolNames: ['search'],
              toolsetNames: ['Search Tools'],
              knowledgebaseNames: ['Docs'],
            },
          ],
        }}
        selectedRuntimeCapabilities={{
          mode: 'allowlist',
          skills: { workspaceId: 'workspace-1', ids: [] },
          plugins: { nodeKeys: [] },
          subAgents: { nodeKeys: [] },
        }}
        onRuntimeCapabilityToggle={onRuntimeCapabilityToggle}
      />,
    );
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Experts' }));
    const detailTrigger = screen.getByRole('button', {
      name: 'Agent details',
    });
    expect(
      document.querySelector('[data-slot="runtime-sub-agent-detail-card"]'),
    ).not.toBeInTheDocument();

    fireEvent.pointerMove(detailTrigger);
    await waitFor(() => {
      const detailCard = document.querySelector(
        '[data-slot="runtime-sub-agent-detail-card"]',
      );
      expect(detailCard).toBeInTheDocument();
      expect(
        within(detailCard as HTMLElement).getByText('agent-researcher'),
      ).toBeInTheDocument();
      expect(
        within(detailCard as HTMLElement).getByText('Search Tools'),
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole('menuitemcheckbox', { name: /Researcher/ }),
    );
    expect(onRuntimeCapabilityToggle).toHaveBeenCalledWith(
      'subAgent',
      'researcher',
      true,
    );
  });

  it('lets short capability lists size to their content and scrolls long lists', () => {
    render(
      <ComposerMenu
        runtimeCapabilities={{
          skills: [],
          plugins: [],
          subAgents: [
            {
              nodeKey: 'researcher',
              type: 'agent',
              label: 'Researcher',
              description: 'Research helper',
            },
          ],
        }}
      />,
    );
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Experts' }));

    const capabilityScroll = document.querySelector(
      '[data-slot="composer-capability-scroll"]',
    );
    expect(capabilityScroll).not.toBeNull();
    expect(capabilityScroll).toHaveClass('max-h-72', 'overflow-y-auto');
    expect(capabilityScroll).not.toHaveClass('h-72');
  });

  it('renders active target controls outside the dropdown', () => {
    const onPlanModeChange = vi.fn();
    const onGoalPanelOpenChange = vi.fn();
    render(
      <ComposerMenu
        planModeEnabled
        goalCommandAvailable
        goalPanelOpen
        onPlanModeChange={onPlanModeChange}
        onGoalPanelOpenChange={onGoalPanelOpenChange}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Turn off plan mode' }));
    fireEvent.click(screen.getByRole('button', { name: 'Hide goal' }));
    expect(onPlanModeChange).toHaveBeenCalledWith(false);
    expect(onGoalPanelOpenChange).toHaveBeenCalledWith(false);
  });

  it('does not reserve close-icon space in inactive plan and goal indicators', () => {
    render(<ComposerMenu planModeEnabled goalCommandAvailable goalPanelOpen />);

    for (const name of ['Turn off plan mode', 'Hide goal']) {
      const indicator = screen.getByRole('button', { name });
      const closeIcon = indicator.querySelector('[data-icon-name="X"]');

      expect(indicator).not.toHaveClass('gap-1.5');
      expect(closeIcon).toHaveClass(
        'ml-0',
        'w-0',
        'opacity-0',
        'group-hover/indicator:ml-1',
        'group-hover/indicator:w-3.5',
        'group-hover/indicator:opacity-100',
        'group-focus-visible/indicator:ml-1',
        'group-focus-visible/indicator:w-3.5',
        'group-focus-visible/indicator:opacity-100',
      );
    }
  });
});
