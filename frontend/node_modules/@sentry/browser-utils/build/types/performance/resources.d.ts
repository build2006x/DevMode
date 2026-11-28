interface ResourcesOptions {
    /**
     * Resource spans with `op`s matching strings in the array will not be emitted.
     *
     * Default: []
     */
    ignoreResourceSpans?: Array<'resource.script' | 'resource.css' | 'resource.img' | 'resource.other' | string>;
}
/**
 * Adds `resource.*` spans for the scripts, stylesheets, images and other resources loaded during a
 * pageload or navigation.
 */
export declare const resourcesIntegration: (options?: ResourcesOptions | undefined) => import("@sentry/core").Integration & {
    name: string;
};
export {};
//# sourceMappingURL=resources.d.ts.map