import { describe, expect, it } from 'vitest';
import { friendlyChatError } from './chat-error';

describe('friendlyChatError', () => {
  it('extracts the backend message from a response body', () => {
    const error = {
      response: {
        status: 403,
        data: '{"message":"需要项目权限。"}',
      },
    };
    expect(friendlyChatError(error)).toBe('需要项目权限。');
  });

  it('extracts a message from an HTTP error body', () => {
    expect(
      friendlyChatError(
        new Error('HTTP 403: {"message":"Project permission required"}'),
      ),
    ).toBe('Project permission required');
  });

  it('prefers the backend response over a transport-level message', () => {
    const error = Object.assign(new Error('HTTP 403: Forbidden'), {
      response: { data: '{"message":"需要项目权限。"}' },
    });
    expect(friendlyChatError(error)).toBe('需要项目权限。');
  });

  it('returns undefined when the error has no backend message', () => {
    expect(friendlyChatError({ status: 403 })).toBeUndefined();
  });

  it('keeps useful messages for unrelated failures', () => {
    expect(friendlyChatError(new Error('HTTP 503: service unavailable'))).toBe(
      'HTTP 503: service unavailable',
    );
  });
});
