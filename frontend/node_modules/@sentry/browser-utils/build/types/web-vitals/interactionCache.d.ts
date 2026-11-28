interface InteractionCacheOptions<T, E> {
    /**
     * Whether an entry belongs to an item that is already cached.
     */
    match: (item: T, entry: E) => boolean;
    /**
     * Folds another entry into the item it belongs to.
     */
    merge: (item: T, entry: E) => void;
    /**
     * How long the item took, which decides what is kept once the cache is full.
     */
    latency: (item: T) => number;
}
export interface InteractionCache<T, E> {
    /**
     * Merges the entry into the item it belongs to, or caches the item `create` returns.
     */
    add(entry: E, create: () => T): void;
    get(entry: E): T | undefined;
}
/**
 * Caches what event timing entries are grouped into, and keeps what an INP report can still need
 * the way web-vitals' attribution build does: the 10 most recent items, plus the 10 longest.
 */
export declare function createInteractionCache<T, E>({ match, merge, latency, }: InteractionCacheOptions<T, E>): InteractionCache<T, E>;
export {};
//# sourceMappingURL=interactionCache.d.ts.map