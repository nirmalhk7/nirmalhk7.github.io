import { trackEvent, trackPageView } from '@/util/analytics';
import { startPageTracking } from '@/util/analyticsRuntime';

export const isPrerendering = () => (document as Document & { prerendering?: boolean }).prerendering;

export function routePath(url: string) {
  return url.split(/[?#]/, 1)[0].replace(/^\/en-US(?=\/|$)/, '').replace(/\/$/, '') || '/';
}

function routeIsMounted(url: string, requireMarker: boolean) {
  const expected = routePath(url);
  const pages = Array.from(document.querySelectorAll('[data-analytics-page]'));
  return (!requireMarker && !pages.length) || pages.some(page => routePath(page.getAttribute('data-analytics-page') || '') === expected);
}

export function scheduleRouteViews(onVisit: (url: string) => string) {
  let timer: number | undefined;
  let observer: MutationObserver | undefined;
  let stop: ReturnType<typeof startPageTracking> | undefined;
  const cancelPending = () => {
    window.clearTimeout(timer);
    timer = undefined;
    observer?.disconnect();
    observer = undefined;
  };
  const clear = () => {
    cancelPending();
    stop?.();
    stop = undefined;
  };
  const schedule = (url: string) => {
    // During an animated exit, Back can leave the current visit in place.
    cancelPending();
    const commit = () => {
      cancelPending();
      if (isPrerendering()) return;
      stop?.('replaced');
      stop = startPageTracking(onVisit(url));
    };
    timer = window.setTimeout(() => {
      if (routeIsMounted(url, false)) return commit();
      observer = new MutationObserver(() => {
        if (routeIsMounted(url, true)) commit();
      });
      observer.observe(document.body, {
        childList: true, subtree: true, attributeFilter: ['data-analytics-page'],
      });
    }, 0);
  };
  return { cancelPending, clear, schedule };
}

const errorPages = new Map([['/404', 'not_found'], ['/500', 'server']]);

export function reportRouteView(pathname: string, current: string, previous: string) {
  const previousContext = previous ? {
    page_referrer: new URL(previous, window.location.origin).href,
    previous_page_path: previous,
  } : {};
  const error = errorPages.get(pathname);
  trackPageView(current, { view_type: 'route', ...previousContext, ...(error ? { page_type: pathname.slice(1) } : {}) });
  return () => { if (error) trackEvent('error_page', { error_category: error }); };
}
