import type { SpanAttributes } from '@sentry/core';
import type { LargestContentfulPaint } from './emitSpan';
/**
 * 60 seconds is the maximum for a plausible LCP value.
 */
export declare const MAX_PLAUSIBLE_LCP_DURATION = 60000;
export declare function isValidLcpMetric(lcpValue: number | undefined): lcpValue is number;
/**
 * The LCP subparts that follow TTFB, which together with TTFB add up to the LCP value.
 *
 * Only meaningful for the navigation that loaded the document, since soft navigations and bfcache
 * restores have no TTFB to split from. Returns nothing when the LCP image has no resource timing
 * entry (e.g. the buffer was full), because guessing would report a load delay that never happened.
 */
export declare function getLcpSubpartAttributes(lcpValue: number, entry: LargestContentfulPaint): SpanAttributes | undefined;
//# sourceMappingURL=lcp.d.ts.map