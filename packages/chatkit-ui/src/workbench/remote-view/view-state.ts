import { z } from 'zod';

const stateSchema = z
  .record(
    z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/),
    z.union([
      z.string().max(24000),
      z.number().finite(),
      z.boolean(),
      z.null(),
    ]),
  )
  .refine(
    (value) =>
      Object.keys(value).length <= 40 && JSON.stringify(value).length <= 32768,
  );

/** Host-owned UI preferences; stored IDs never establish access to resources. */
export function remoteViewState(identity: string | undefined, value?: unknown) {
  if (!identity) return null;
  try {
    const key = `chatkit.remote-view-state.v1:${identity}`;
    const parsed = stateSchema.safeParse(
      value === undefined
        ? JSON.parse(sessionStorage.getItem(key) ?? 'null')
        : value,
    );
    if (!parsed.success) return null;
    if (value !== undefined)
      sessionStorage.setItem(key, JSON.stringify(parsed.data));
    return parsed.data;
  } catch {
    return null;
  }
}
