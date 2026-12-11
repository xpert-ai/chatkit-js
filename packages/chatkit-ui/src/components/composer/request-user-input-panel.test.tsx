import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PendingRequestUserInput } from '../../providers/Stream';

const themeMock = vi.hoisted(() => ({
  theme: {
    radius: 'soft',
    density: 'normal',
  },
}));

vi.mock('../../i18n/useChatkitTranslation', () => ({
  useChatkitTranslation: () => ({
    t: (key: string, values?: Record<string, string | number>) => {
      const labels: Record<string, string> = {
        'composer.requestUserInput.title': 'Input requested',
        'composer.requestUserInput.recommended': 'Recommended',
        'composer.requestUserInput.other': 'Other',
        'composer.requestUserInput.otherPlaceholder': 'Type a custom answer',
        'composer.requestUserInput.continue': 'Continue',
        'composer.requestUserInput.send': 'Send',
        'composer.requestUserInput.dismiss': 'Dismiss',
        'composer.requestUserInput.previousQuestion': 'Previous question',
        'composer.requestUserInput.nextQuestion': 'Next question',
        'composer.requestUserInput.questionProgress': `${values?.current} of ${values?.total}`,
        'composer.requestUserInput.optionInfo': `Details for ${values?.label}`,
      };
      return labels[key] ?? key;
    },
  }),
}));

vi.mock('../../providers/Theme', () => ({
  useTheme: () => ({
    theme: themeMock.theme,
    isDarkMode: false,
  }),
}));

import { RequestUserInputPanel } from './request-user-input-panel';

function createRequest(
  questions: NonNullable<PendingRequestUserInput['params']['questions']>,
): PendingRequestUserInput {
  return {
    id: 'call-1',
    toolCallId: 'call-1',
    createdAt: 1,
    params: {
      questions,
    },
  };
}

const scopeQuestion = {
  id: 'scope',
  header: 'Scope',
  question: 'Which scope should I use?',
  options: [
    {
      label: 'Minimal (Recommended)',
      description: 'Change only the requested surface.',
    },
    {
      label: 'Broad',
      description: 'Include adjacent cleanup.',
    },
  ],
};

describe('RequestUserInputPanel', () => {
  const ordinaryRequest: PendingRequestUserInput = {
    ...createRequest([scopeQuestion]),
    params: {
      schemaVersion: 1,
      mode: 'blocking',
      purpose: 'clarification',
      questions: [
        {
          ...scopeQuestion,
          question:
            '**Choose a scope** with `code`.\n\n- First item\n- Second item\n\n[Read docs](https://example.com)\n\n[Unsafe](javascript:alert(1))\n\n<img src=x onerror=alert(1)>',
        },
      ],
    },
  };

  it('renders safe Markdown and submits an option immediately in ordinary chat', () => {
    const onSubmit = vi.fn();
    const { container } = render(
      <RequestUserInputPanel request={ordinaryRequest} onSubmit={onSubmit} />,
    );
    expect(container.querySelector('strong')).toHaveTextContent(
      'Choose a scope',
    );
    expect(container.querySelector('code')).toHaveTextContent('code');
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(container.querySelector('img, script, [onerror]')).toBeNull();
    expect(container.querySelector('a[href^="javascript:"]')).toBeNull();
    const link = screen.getByRole('link', { name: 'Read docs' });
    expect(link).toHaveAttribute('target', '_blank');
    fireEvent.keyDown(link, { key: 'Enter' });
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /^1\. Minimal/i }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith([
      expect.objectContaining({
        type: 'option',
        value: 'Minimal (Recommended)',
      }),
    ]);
  });

  it('supports multiline free answers, IME and empty input', () => {
    const onSubmit = vi.fn();
    render(
      <RequestUserInputPanel request={ordinaryRequest} onSubmit={onSubmit} />,
    );
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: '  ' } });
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
    fireEvent.change(input, { target: { value: 'My scope\nwith details' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.keyDown(input, {
      key: 'Enter',
      ctrlKey: true,
      isComposing: true,
    });
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.focus(input);
    fireEvent.keyDown(input, { key: 'Enter', ctrlKey: true });
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith([
      expect.objectContaining({
        type: 'other',
        value: 'My scope\nwith details',
      }),
    ]);
  });
  beforeEach(() => {
    themeMock.theme = {
      radius: 'soft',
      density: 'normal',
    };
  });

  it('renders one Codex-style question and submits a selected option click', () => {
    const onSubmit = vi.fn();
    render(
      <RequestUserInputPanel
        request={createRequest([scopeQuestion])}
        onSubmit={onSubmit}
      />,
    );

    expect(screen.getByLabelText('Input requested')).toBeInTheDocument();
    expect(screen.getByText('Which scope should I use?')).toBeInTheDocument();
    expect(screen.getByText('Minimal')).toBeInTheDocument();
    expect(screen.getByText(/Recommended/)).toBeInTheDocument();
    const firstOption = screen.getByRole('button', { name: /^1\. Minimal/i });
    const firstOptionInfo = within(firstOption).getByLabelText(
      'Details for Minimal',
    );
    expect(firstOption.children[1]).toContainElement(firstOptionInfo);
    expect(
      screen.queryByText('Change only the requested surface.'),
    ).not.toBeInTheDocument();
    expect(firstOptionInfo).toHaveAttribute(
      'title',
      'Change only the requested surface.',
    );

    const continueButton = screen.getByRole('button', { name: /continue/i });
    expect(continueButton).toBeDisabled();

    fireEvent.keyDown(document, { key: 'ArrowDown' });
    expect(firstOption).toHaveAttribute('aria-pressed', 'true');
    const keyboardHint = firstOption.querySelector(
      '[data-slot="request-user-input-option-keyboard-hint"]',
    );
    expect(firstOption.lastElementChild).toContainElement(
      keyboardHint as HTMLElement,
    );

    fireEvent.click(firstOption);
    expect(onSubmit).toHaveBeenCalledWith([
      {
        id: 'scope',
        question: 'Which scope should I use?',
        type: 'option',
        value: 'Minimal (Recommended)',
        label: 'Minimal (Recommended)',
        description: 'Change only the requested surface.',
      },
    ]);
  });

  it('clicking an option advances to the next question and Other uses Continue', () => {
    const onSubmit = vi.fn();
    render(
      <RequestUserInputPanel
        request={createRequest([
          scopeQuestion,
          {
            id: 'timeline',
            header: 'Time',
            question: 'When should this ship?',
            options: [
              {
                label: 'Now',
                description: 'Ship immediately.',
              },
              {
                label: 'Later',
                description: 'Wait for the next release.',
              },
            ],
          },
        ])}
        onSubmit={onSubmit}
      />,
    );

    const continueButton = screen.getByRole('button', { name: /continue/i });
    expect(screen.getByText('1 of 2')).toBeInTheDocument();
    expect(screen.getByText('Which scope should I use?')).toBeInTheDocument();
    expect(
      screen.queryByText('When should this ship?'),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^2\. Broad$/i }));

    expect(screen.getByText('2 of 2')).toBeInTheDocument();
    expect(screen.getByText('When should this ship?')).toBeInTheDocument();
    expect(continueButton).toBeDisabled();

    fireEvent.change(screen.getByPlaceholderText('Type a custom answer'), {
      target: { value: 'After design review' },
    });
    expect(continueButton).not.toBeDisabled();

    fireEvent.click(continueButton);
    expect(onSubmit).toHaveBeenCalledWith([
      expect.objectContaining({
        id: 'scope',
        type: 'option',
        value: 'Broad',
      }),
      {
        id: 'timeline',
        question: 'When should this ship?',
        type: 'other',
        value: 'After design review',
      },
    ]);
  });

  it('clicking an option on the last answered question submits', () => {
    const onSubmit = vi.fn();
    render(
      <RequestUserInputPanel
        request={createRequest([
          scopeQuestion,
          {
            id: 'timeline',
            header: 'Time',
            question: 'When should this ship?',
            options: [
              {
                label: 'Now',
                description: 'Ship immediately.',
              },
              {
                label: 'Later',
                description: 'Wait for the next release.',
              },
            ],
          },
        ])}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /^2\. Broad$/i }));
    fireEvent.click(screen.getByRole('button', { name: /^1\. Now$/i }));

    expect(onSubmit).toHaveBeenCalledWith([
      expect.objectContaining({
        id: 'scope',
        value: 'Broad',
      }),
      expect.objectContaining({
        id: 'timeline',
        value: 'Now',
      }),
    ]);
  });

  it('uses theme density to tune vertical spacing', () => {
    themeMock.theme = {
      radius: 'soft',
      density: 'compact',
    };

    render(
      <RequestUserInputPanel
        request={createRequest([scopeQuestion])}
        onSubmit={vi.fn()}
      />,
    );

    const panel = screen.getByLabelText('Input requested');
    expect(panel).toHaveClass('py-2');
    expect(screen.getByRole('button', { name: /^1\. Minimal/i })).toHaveClass(
      'min-h-8',
    );
  });

  it('supports keyboard shortcuts for option selection and dismissal', () => {
    const onSubmit = vi.fn();
    const onDismiss = vi.fn();
    render(
      <RequestUserInputPanel
        request={createRequest([scopeQuestion])}
        onSubmit={onSubmit}
        onDismiss={onDismiss}
      />,
    );

    fireEvent.keyDown(document, { key: '2' });
    expect(screen.getByRole('button', { name: /2\. broad/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    fireEvent.keyDown(document, { key: 'Enter' });
    expect(onSubmit).toHaveBeenCalledWith([
      expect.objectContaining({
        id: 'scope',
        value: 'Broad',
      }),
    ]);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('supports left and right question navigation shortcuts', () => {
    render(
      <RequestUserInputPanel
        request={createRequest([
          scopeQuestion,
          {
            id: 'timeline',
            header: 'Time',
            question: 'When should this ship?',
            options: [
              {
                label: 'Now',
                description: 'Ship immediately.',
              },
              {
                label: 'Later',
                description: 'Wait for the next release.',
              },
            ],
          },
        ])}
        onSubmit={vi.fn()}
      />,
    );

    fireEvent.keyDown(document, { key: 'ArrowRight' });
    expect(screen.getByText('When should this ship?')).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'ArrowLeft' });
    expect(screen.getByText('Which scope should I use?')).toBeInTheDocument();
  });

  it('renders nothing without a pending request', () => {
    const { container } = render(
      <RequestUserInputPanel request={null} onSubmit={vi.fn()} />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});
