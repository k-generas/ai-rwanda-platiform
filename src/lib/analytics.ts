export type AnalyticsEventName =
  | 'page_view'
  | 'guide_view'
  | 'topic_view'
  | 'course_view'
  | 'sample_lesson_click'
  | 'enrollment_start'
  | 'enrollment_submit'
  | 'waitlist_submit'
  | 'contact_submit'
  | 'whatsapp_share'
  | 'language_switch'
  | 'certificate_verify';

export type AnalyticsEventParams = Record<string, string | number | boolean | undefined>;

const OPT_OUT_STORAGE_KEY = 'aer_analytics_opt_out';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

let activeMeasurementId = '';

export function isAnalyticsOptedOut(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(OPT_OUT_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setAnalyticsOptOut(optOut: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (optOut) {
      window.localStorage.setItem(OPT_OUT_STORAGE_KEY, '1');
    } else {
      window.localStorage.removeItem(OPT_OUT_STORAGE_KEY);
    }
  } catch {
    // ignore storage restriction
  }
}

export function configureAnalytics(measurementId?: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const cleanId = (measurementId || '').trim();
  if (!/^G-[A-Z0-9]{6,16}$/i.test(cleanId)) {
    activeMeasurementId = '';
    return;
  }
  if (isAnalyticsOptedOut()) return;

  activeMeasurementId = cleanId;
  const scriptId = 'aer-gtag-script';
  if (!document.getElementById(scriptId)) {
    window.dataLayer = window.dataLayer || [];
    window.gtag =
      window.gtag ||
      function gtag(...args: unknown[]) {
        window.dataLayer?.push(args);
      };
    window.gtag('js', new Date());
    window.gtag('config', cleanId, {
      anonymize_ip: true,
      send_page_view: false
    });

    const script = document.createElement('script');
    script.id = scriptId;
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(cleanId)}`;
    document.head.appendChild(script);
  }
}

function sanitizeParams(params: AnalyticsEventParams): Record<string, string | number | boolean> {
  const safe: Record<string, string | number | boolean> = {};
  for (const [key, val] of Object.entries(params)) {
    if (val === undefined) continue;
    if (/email|phone|name|uid|token|password|secret/i.test(key)) continue;
    safe[key] = typeof val === 'string' ? val.slice(0, 120) : val;
  }
  return safe;
}

export function trackEvent(
  eventName: AnalyticsEventName,
  params: AnalyticsEventParams = {}
): void {
  if (typeof window === 'undefined') return;
  if (isAnalyticsOptedOut()) return;

  const path = window.location.pathname || '/';
  // Never transmit private admin/learner dashboard workspace paths
  if (path.startsWith('/admin') || path.startsWith('/dashboard')) return;

  const cleanParams = sanitizeParams(params);
  if (activeMeasurementId && typeof window.gtag === 'function') {
    window.gtag('event', eventName, cleanParams);
  }
}

export function trackPageView(route: string, language: 'en' | 'rw', path: string): void {
  if (typeof window === 'undefined') return;
  if (isAnalyticsOptedOut()) return;
  if (route === 'admin' || route === 'dashboard' || path.startsWith('/admin') || path.startsWith('/dashboard')) {
    return;
  }

  trackEvent('page_view', {
    route_key: route,
    language,
    page_path: path.split('?')[0]
  });
}
