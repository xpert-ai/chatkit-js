import * as React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { it, expect, describe } from 'vitest';
import {
  baseChatOptions,
  Chat,
  mocks,
  setComposerText,
  setupChatTest,
} from '../testing/chat-fixture';
import {
  SelectionProvider,
  useFrameSelection,
} from '../../../workbench/selection';

function ActiveView() {
  const publish = useFrameSelection('view', 1, true);
  React.useLayoutEffect(() => {
    publish(
      'assistant.context.set',
      {
        key: 'workbench.selection',
        context: {
          title: 'Local-only',
          reference: { type: 'quote', text: 'example account=0001' },
        },
      },
      1,
    );
  }, [publish]);
  return null;
}
describe('personal composer selection', () => {
  setupChatTest();
  it.each([true, false])(
    'includes the visible scope only on user submission (included = %s)',
    async (included) => {
      render(
        <SelectionProvider>
          <ActiveView />
          <Chat clientSecret="secret" options={baseChatOptions} />
        </SelectionProvider>,
      );
      const toggle = await screen.findByRole('button', { name: /Local-only/ });
      if (!included) fireEvent.click(toggle);
      const editor = screen.getByRole('textbox');
      setComposerText(editor, 'Verify this');
      expect(mocks.stream.submit).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: 'send' }));
      await waitFor(() => expect(mocks.stream.submit).toHaveBeenCalledOnce());
      const { input } = mocks.stream.submit.mock.calls[0][0];
      expect(input.input).toBe('Verify this');
      expect(JSON.stringify(input)).not.toContain('Local-only');
      if (included) {
        expect(input.references).toEqual([
          { type: 'quote', text: 'example account=0001' },
        ]);
        expect(input.referenceComposition).toBe('compose');
      } else expect(input.references).toBeUndefined();
    },
  );
});
