import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useHITLInterrupts } from './hitl';

function pending(toolCallId?: string) {
  return {
    tasks: [
      {
        interrupts: [
          {
            id: 'suspended',
            value: {
              toolCallId,
              actionRequests: [{ name: 'review', args: {} }],
              reviewConfigs: [
                {
                  actionName: 'review',
                  allowedDecisions: ['approve', 'reject'],
                },
              ],
            },
          },
        ],
      },
    ],
  };
}

describe('HITL decision correlation', () => {
  it.each(['approve', 'reject'] as const)(
    'echoes the pending request for a live %s decision',
    async (type) => {
      const submitResponse = vi.fn().mockResolvedValue(undefined);
      const { result } = renderHook(() =>
        useHITLInterrupts({ submitResponse, setError: vi.fn() }),
      );
      let handled: Promise<boolean>;
      act(() => {
        handled = result.current.handleHITLInterrupt(pending('current'));
      });
      await act(async () => {
        result.current.submitHITLDecision([{ type }]);
        await handled;
      });
      expect(submitResponse).toHaveBeenCalledWith(
        { decisions: [{ type }], toolCallId: 'current' },
        undefined,
      );
    },
  );

  it.each(['restored', undefined])(
    'uses only the latest restored request and preserves legacy replies (%s)',
    (id) => {
      const submitResponse = vi.fn().mockResolvedValue(undefined);
      const { result } = renderHook(() =>
        useHITLInterrupts({ submitResponse, setError: vi.fn() }),
      );
      act(() => {
        result.current.hydratePendingHITLRequestFromOperation(pending('old'));
        result.current.hydratePendingHITLRequestFromOperation(
          pending(id),
          'run',
        );
        result.current.submitHITLDecision([{ type: 'approve' }]);
        result.current.submitHITLDecision([{ type: 'approve' }]);
      });
      expect(submitResponse).toHaveBeenCalledTimes(1);
      expect(submitResponse).toHaveBeenCalledWith(
        { decisions: [{ type: 'approve' }], ...(id ? { toolCallId: id } : {}) },
        'run',
      );
    },
  );
});
