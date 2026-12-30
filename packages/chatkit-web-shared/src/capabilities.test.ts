import { expect, it } from 'vitest';
import { allowsReadOnlyCommand, getCapabilities } from './capabilities';

it('narrows only the current session and keeps host and frame commands directional', () => {
  const readOnly = getCapabilities('chatkit', true);
  expect([...readOnly.commands].sort()).toEqual(['prepareLeave', 'setOptions']);
  expect([...readOnly.events]).toEqual(['error']);
  expect(allowsReadOnlyCommand('host', 'onGetClientSecret')).toBe(true);
  for (const command of ['onPrepareLeave', 'onSetOptions']) {
    expect(allowsReadOnlyCommand('frame', command)).toBe(true);
    expect(allowsReadOnlyCommand('host', command)).toBe(false);
  }
  expect(allowsReadOnlyCommand('frame', 'onGetClientSecret')).toBe(false);
  expect(allowsReadOnlyCommand('frame', 'onSendUserMessage')).toBe(false);
  expect(allowsReadOnlyCommand('host', 'onClientTool')).toBe(false);
  expect(getCapabilities('chatkit').commands.has('sendUserMessage')).toBe(true);
  expect(getCapabilities('chatkit').events.has('log')).toBe(true);
});
