import type { RequestInstrumentationOptions } from '../tracing/request';
/**
 * Creates spans for outgoing XHR requests and attaches trace propagation headers to them.
 */
export declare const xhrTracingIntegration: (options?: Partial<Pick<RequestInstrumentationOptions, "enableHTTPTimings" | "onRequestSpanEnd" | "onRequestSpanStart" | "shouldCreateSpanForRequest">> | undefined) => import("@sentry/core").Integration & {
    name: string;
};
//# sourceMappingURL=xhrTracing.d.ts.map