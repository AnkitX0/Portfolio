/**
 * The synthesiser is a separate chunk that is only fetched after the visitor turns sound on.
 * These helpers are safe to call at any time and do nothing until then.
 */
type Synth = typeof import('./synth');
let synth: Synth | null = null;
let wanted = false;

export async function setSound(on: boolean) {
  wanted = on;
  if (on && !synth) synth = await import('./synth');
  if (wanted) synth?.start();
  else synth?.stop();
}
export const click = () => wanted && synth?.click();
export const boom = () => wanted && synth?.boom();
