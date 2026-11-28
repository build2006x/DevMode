import type { Span, SpanAttributes } from '@sentry/core';
import type { PerformanceEventTiming } from '../instrumentation/performanceObserver';
interface InteractionContext {
    span: Span | undefined;
    elementName: string;
    interactionId: number;
    latency: number;
}
/** What `htmlTreeAsString` returns when it cannot describe the target. */
export declare const UNKNOWN_ELEMENT_NAME = "<unknown>";
/**
 * 60 seconds is the maximum for a plausible INP value
 * (source: Me)
 */
export declare const MAX_PLAUSIBLE_INP_DURATION = 60;
export type InteractionType = 'click' | 'hover' | 'drag' | 'press';
export declare const INP_ENTRY_MAP: Record<string, InteractionType>;
/**
 * Look up the cached interaction context (element name + root span) of the interaction an entry
 * belongs to. Returns undefined if no context was cached for this interaction.
 */
export declare function getCachedInteractionContext(entry: PerformanceEventTiming | undefined): InteractionContext | undefined;
/**
 * Register a listener to cache route information for INP interactions.
 */
export declare function registerInpInteractionListener(): void;
/**
 * The INP subparts of the interaction an INP entry belongs to, computed like web-vitals' attribution
 * build does: from all events presented in the same frame, so a slow handler on any of them counts.
 */
export declare function getInpSubpartAttributes(entry: PerformanceEventTiming | undefined): SpanAttributes | undefined;
export {};
//# sourceMappingURL=inp.d.ts.map