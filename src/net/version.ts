declare const __BUILD__: string;
declare const __RULES__: string;
declare const __VERSION__: string;

/** Which game this is: `r` names the rules and the campus (vite.config.ts), `b` when it was built. */
export interface Version { r: string; b: string }
export const VERSION: Version = { r: __RULES__, b: __BUILD__ };

/** '' when two players can share a game, else what to do about it, told to the one who wants to join. */
export function mismatch(host: Version, guest: Version | undefined): string {
  if (guest?.r === host.r) return '';
  return !guest || guest.b < host.b
    ? 'You have an older version of the game than the host. Reload the page (Ctrl + Shift + R), then join again.'
    : 'The host has an older version of the game open. Ask them to reload the page and open a new room.';
}

/** For people: what the menu shows, so that somebody who reports a fault can say which game they had. */
export const VERSION_TEXT = `Version ${__VERSION__}, ${new Date(__BUILD__).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}`;
