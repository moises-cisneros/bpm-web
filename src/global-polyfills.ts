// Polyfill mínimo para paquetes que esperan `global` in browser
/* eslint-disable */
(function () {
  try {
    // @ts-ignore
    if (typeof (global as any) === 'undefined' && typeof window !== 'undefined') {
      // @ts-ignore
      (window as any).global = window;
    }
  } catch (e) {
    // noop
  }
})();
