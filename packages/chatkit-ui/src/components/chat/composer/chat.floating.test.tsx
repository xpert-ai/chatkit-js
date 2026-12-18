import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  baseChatOptions,
  Chat,
  mocks,
  setupChatTest,
} from '../testing/chat-fixture';
import {
  WorkbenchChatProvider,
  useWorkbenchChat,
} from '../../../workbench/floating-chat/context';

function Toggle() {
  const context = useWorkbenchChat();
  return (
    <button
      type="button"
      onClick={() =>
        context?.setMode(context.mode === 'expanded' ? 'compact' : 'expanded')
      }
    >
      Toggle
    </button>
  );
}
function mount() {
  const view = render(
    <WorkbenchChatProvider floating scope="test">
      <Toggle />
      <Chat
        clientSecret="secret"
        options={{
          ...baseChatOptions,
          startScreen: {
            promptsLayout: 'list',
            prompts: [{ label: 'Example', prompt: 'New prompt' }],
          },
          composer: {
            slashCommands: [
              {
                name: 'prepare',
                label: 'Reports · Prepare',
                description: 'Prepare a new report',
                kind: 'prompt_workflow',
                workflow: {
                  type: 'prompt_workflow',
                  name: 'prepare',
                  tags: ['reports', 'planning'],
                },
                action: { type: 'insert_text', template: 'Build {{args}}' },
              },
            ],
          },
        }}
      />
    </WorkbenchChatProvider>,
  );
  fireEvent.click(screen.getByText('Toggle'));
  return view;
}

describe('Workbench floating assistant composer', () => {
  setupChatTest();
  it('keeps one editable draft across window modes and submits the full text and remaining workspace paths', async () => {
    const view = mount();
    const text = 'Review the data.\n\nKeep the entire second paragraph.';
    const files = [
      'a/example.json',
      'b/example.json',
      'c/reference.html',
      'd/notes.txt',
    ].map((path) => ({ path, name: path.split('/').pop() }));
    act(() =>
      mocks.parentMessengerOptions?.onSetComposerValue?.({
        text,
        workspaceFiles: files,
      }),
    );
    const input = screen.getByRole('textbox');
    expect(input.textContent).toBe(text);
    expect(
      view.container.querySelector('[data-layout="stacked"]'),
    ).toBeTruthy();
    expect(screen.queryByText('Example')).toBeNull();
    fireEvent.click(screen.getByText('Toggle'));
    expect(screen.getByRole('textbox')).toBe(input);
    fireEvent.click(screen.getByText('Toggle'));
    expect(screen.getByRole('textbox')).toBe(input);
    fireEvent.click(screen.getByLabelText('workbench.composer.expand'));
    expect(screen.getByRole('textbox')).toBe(input);
    fireEvent.click(screen.getByLabelText('workbench.composer.collapse'));
    fireEvent.click(screen.getByLabelText('workbench.composer.viewAll'));
    const dialog = await screen.findByRole('dialog', {
      name: 'workbench.composer.viewAll',
    });
    expect(within(dialog).getByText('b/example.json')).toBeInTheDocument();
    const remove = within(dialog).getAllByLabelText(
      'workbench.composer.removeFile',
    );
    expect(remove).toHaveLength(4);
    fireEvent.click(remove[1]);
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'send' }));
    await waitFor(() => expect(mocks.stream.submit).toHaveBeenCalledTimes(1));
    expect(mocks.stream.submit.mock.calls[0][0].input).toMatchObject({
      input: text,
      files: [
        { workspacePath: 'a/example.json' },
        { workspacePath: 'c/reference.html' },
        { workspacePath: 'd/notes.txt' },
      ],
    });
  });
  it('keeps examples out of the way and confirms replacing a populated draft', async () => {
    const { container } = mount();
    expect(
      container.querySelector('[data-slot="starter-prompt-suggestions"]'),
    ).toBeNull();
    expect(
      container.querySelector('[data-slot="prompt-workflow-shortcuts"]'),
    ).toBeNull();
    act(() =>
      mocks.parentMessengerOptions?.onSetComposerValue?.({ text: 'Keep' }),
    );
    expect(screen.queryByText('Example')).toBeNull();
    async function useExample() {
      fireEvent.click(screen.getByLabelText('workbench.composer.shortcuts'));
      fireEvent.click(await screen.findByText('workbench.composer.examples'));
      const example = screen.getByRole('button', { name: 'Example' });
      expect(example).toHaveAttribute('title', 'Example');
      fireEvent.click(example);
    }
    await useExample();
    fireEvent.click(screen.getByText('workbench.composer.keep'));
    expect(screen.getByRole('textbox').textContent).toBe('Keep');
    await useExample();
    fireEvent.click(screen.getByText('workbench.composer.useExample'));
    expect(screen.getByRole('textbox').textContent).toBe('New prompt');
    expect(mocks.stream.submit).not.toHaveBeenCalled();
  });
  it('keeps available commands in the toolbar during a conversation without offering start-screen examples', async () => {
    mocks.stream.messages = [
      { id: 'first', type: 'human', content: 'Started' },
    ];
    mount();
    fireEvent.click(screen.getByLabelText('workbench.composer.shortcuts'));
    expect(await screen.findByText('Prepare')).toBeVisible();
    expect(screen.queryByText('workbench.composer.examples')).toBeNull();
  });

  it('searches workflow labels across groups, honors composition and fills the draft without submitting', async () => {
    mount();
    act(() =>
      mocks.parentMessengerOptions?.onSetComposerValue?.({ text: 'a report' }),
    );
    fireEvent.click(screen.getByLabelText('workbench.composer.shortcuts'));
    const search = await screen.findByRole('searchbox');
    fireEvent.change(search, { target: { value: 'prepare' } });
    const result = screen.getByRole('button', { name: 'Reports · Prepare' });
    expect(result).toBeVisible();
    expect(result).toHaveAttribute(
      'title',
      'Reports · Prepare\nPrepare a new report',
    );
    fireEvent.keyDown(search, { key: 'Enter', isComposing: true });
    expect(screen.getByRole('textbox').textContent).toBe('a report');
    fireEvent.keyDown(search, { key: 'Enter' });
    expect(screen.getByRole('textbox').textContent).toBe('Build a report');
    expect(mocks.stream.submit).not.toHaveBeenCalled();
  });
});
