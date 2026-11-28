import type { RequestInstrumentationOptions } from '../tracing/request';
/**
 * Creates spans for outgoing fetch requests and attaches trace propagation headers to them.
 */
export declare const fetchTracingIntegration: (options?: Partial<Pick<RequestInstrumentationOptions, "enableHTTPTimings" | "onRequestSpanEnd" | "onRequestSpanStart" | "shouldCreateSpanForRequest">> | undefined) => import("@sentry/core").Integration & {
    name: string;
};
//# sourceMappingURL=fetchTracing.d.ts.map