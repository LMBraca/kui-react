'use client';
import { useCallback, useEffect, useRef } from 'react';

/**
 * While `active`, leaving the page inside the app asks first (`confirm` answers true to leave). It covers the two ways out
 * that the browser's own prompt (`beforeunload`) does not see, because the app does not unload:
 *
 * - a plain click on a link to another page of the app (the side menu, a breadcrumb, the header). A capture listener on the
 *   document runs before the host's router; a click another guard already stopped is left alone. After "Leave" the same link is
 *   clicked again past this guard (a host guard of its own still has its say); a link gone from the page meanwhile is followed by
 *   the browser. Links in the same page (another `?tab=`) and new tabs are never asked about.
 * - the browser's Back (or Forward) to another page of the app. A capture listener on the window runs before the router's
 *   `popstate` listener and keeps it from seeing the step; the browser is sent back to this page while the viewer is asked, and
 *   after "Leave" the step is taken again for the router. A step within the page (only the query or hash changes) is not asked
 *   about. A jump of more than one entry (the long-press history list) cannot be undone exactly: when the return does not land
 *   on this page, the router gets the step as it is.
 *
 * Programmatic navigation (`router.push`) is the caller's to guard. Answers whether the viewer chose to leave by a full page load
 * (a `beforeunload` prompt then would ask twice); stable, so it can sit in an effect's dependencies.
 */
export function useNavigationGuard(active: boolean, confirm: () => Promise<boolean>): () => boolean {
  const activeRef = useRef(active);
  const confirmRef = useRef(confirm);
  const leavingRef = useRef(false);
  useEffect(() => { activeRef.current = active; confirmRef.current = confirm; });

  /* links */
  useEffect(() => {
    if (typeof document === 'undefined') return;
    let replaying: Element | null = null;
    const onClick = (e: MouseEvent) => {
      if (!activeRef.current || leavingRef.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!anchor || anchor === replaying || (anchor.target && anchor.target !== '_self') || anchor.hasAttribute('download')) return;
      const to = new URL(anchor.href, window.location.href);
      if (to.origin !== window.location.origin || to.pathname === window.location.pathname) return;
      e.preventDefault();
      e.stopPropagation();
      void confirmRef.current().then((ok) => {
        if (!ok) return;
        if (anchor.isConnected) {
          replaying = anchor;
          try { anchor.click(); } finally { replaying = null; }
        } else {
          leavingRef.current = true;
          window.location.assign(to.href);
        }
      });
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  /* Back and Forward */
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let here = window.location.pathname;
    /* the browser is on its way back to this page (after a step was caught): that step is not the router's either */
    let returning = false;
    /* "Leave" retakes the step: let it through once */
    let passing = false;
    let asking = false;
    const onPopState = (e: PopStateEvent) => {
      const now = window.location.pathname;
      if (returning) {
        returning = false;
        if (now === here) { e.stopImmediatePropagation(); return; }
        here = now; // a jump of several entries did not come back here: the router takes it as it is
        return;
      }
      if (passing) { passing = false; here = now; return; }
      if (now === here) return; // within the page
      if (!activeRef.current || leavingRef.current) { here = now; return; }
      e.stopImmediatePropagation();
      returning = true;
      window.history.go(1);
      if (asking) return;
      asking = true;
      void confirmRef.current().then((ok) => {
        asking = false;
        if (!ok) return;
        passing = true;
        window.history.go(-1);
      });
    };
    // capture: at the window it runs before the router's own (bubbling) listener, which then never sees a caught step
    window.addEventListener('popstate', onPopState, true);
    return () => window.removeEventListener('popstate', onPopState, true);
  }, []);

  return useCallback(() => leavingRef.current, []);
}
