interface LongTasksOptions {
    /**
     * If true, long tasks are captured as spans when long animation frames are disabled or not supported.
     *
     * Default: true
     */
    enableLongTask?: boolean;
    /**
     * If true, long animation frames are captured as spans in browsers that support them.
     *
     * Default: true
     */
    enableLongAnimationFrame?: boolean;
}
/**
 * Captures long animation frames, or long tasks where those are not supported, as spans on the active span.
 */
export declare const longTasksIntegration: (options?: LongTasksOptions | undefined) => import("@sentry/core").Integration & {
    name: string;
};
export {};
//# sourceMappingURL=longTasks.d.ts.map