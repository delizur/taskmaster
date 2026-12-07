/**
 * A random id for client-side items such as subtasks.
 * crypto.randomUUID only exists on https and localhost, so this also works when testing
 * on a phone over plain http on the local network.
 */
export function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
