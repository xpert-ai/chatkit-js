import {
  snapshotChatKitOptions,
  type ChatKitOptions,
} from '@xpert-ai/chatkit-types';
import { allowsReadOnlyCommand, getCapabilities } from './capabilities';
import { readOnlyFrameOptions } from './frameEncoding';
import { IntegrationError, type ChatKitProfile } from './types';
import type { Capabilities } from './types/capabilities.types';

/** One per host element. Keep the requested scope separate until the frame accepts it. */
export class FrameSession {
  #requested: { key: string | null } = { key: null };
  #installed = this.#requested;

  configure(input: ChatKitOptions): {
    options: ChatKitOptions;
    changed: boolean;
    conceal: boolean;
  } {
    const { options, readOnlyKey } = snapshotChatKitOptions(input);
    const changed = readOnlyKey !== this.#requested.key;
    // A → B → A must invalidate the first A's pending credentials. Re-rendering A must not.
    if (changed) this.#requested = { key: readOnlyKey };
    const restricted = readOnlyKey !== null;
    return {
      options: restricted
        ? { ...options, displayMode: 'chat' as const, pet: false }
        : options,
      changed,
      conceal: restricted && this.#requested !== this.#installed,
    };
  }

  acknowledge() {
    this.#installed = this.#requested;
  }

  capabilities(profile: ChatKitProfile): Capabilities & {
    allowPet: boolean;
    commandDenial?: string;
  } {
    const restricted = this.#requested.key !== null;
    return {
      ...getCapabilities(profile, restricted),
      allowPet: !restricted,
      commandDenial: restricted ? 'Read-only session.' : undefined,
    };
  }

  canReceiveCommand = (command: string) =>
    (this.#requested === this.#installed && this.#requested.key === null) ||
    allowsReadOnlyCommand('host', command);

  frameOptions(
    options: ChatKitOptions,
    pet: ChatKitOptions['pet'],
  ): ChatKitOptions | ReturnType<typeof readOnlyFrameOptions> {
    return this.#requested.key === null
      ? { ...options, pet }
      : readOnlyFrameOptions(options);
  }

  async resolveCredential<T>(
    resolve: (current: string | null) => Promise<T>,
    current: string | null,
  ): Promise<T> {
    const scope = this.#requested;
    if (scope !== this.#installed)
      throw new IntegrationError('Runtime transition pending.');
    const result = await resolve(current);
    if (scope !== this.#requested)
      throw new IntegrationError('Runtime transition superseded.');
    return result;
  }
}
