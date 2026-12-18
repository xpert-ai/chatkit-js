import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { StopRecovery } from './StopRecovery';

vi.mock('../../../i18n/useChatkitTranslation', () => ({
  useChatkitTranslation: () => ({ t: (key: string) => key }),
}));

it.each(['force', 'recover'] as const)(
  'requires confirmation for %s and allows dismissal',
  (mode) => {
    const onConfirm = vi.fn();
    render(<StopRecovery mode={mode} disabled={false} onConfirm={onConfirm} />);
    const name =
      mode === 'force'
        ? 'threadControl.forceStop'
        : 'threadControl.recoverChat';
    const button = screen.getByRole('button', { name });
    fireEvent.click(button);
    const dialog = screen.getByRole('alertdialog');
    expect(dialog).toHaveTextContent(name + 'Description');
    fireEvent.click(within(dialog).getByText('threadControl.cancelRecovery'));
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.click(button);
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name }),
    );
    expect(onConfirm).toHaveBeenCalledTimes(1);
  },
);
