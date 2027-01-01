declare const __BUILD__: string;

/**
 * An open tab keeps the version it was loaded with. This asks the server now and then for the name of the newest build and
 * calls back once when there is another one. (Only in built versions: the dev server reloads by itself.)
 */
export function watchForUpdate(found: () => void): void {
  if (import.meta.env.DEV) return;
  const ask = async (): Promise<void> => {
    try {
      const r = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: 'no-store' });
      const v = (await r.json()) as { build?: string };
      if (v.build && v.build > __BUILD__) { window.clearInterval(timer); found(); }
    } catch { /* offline, or an older deploy without the file */ }
  };
  const timer = window.setInterval(() => void ask(), 5 * 60_000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void ask(); });
  void ask();
}
