// src/web-vitals/interactionCache.ts
const MAX_ITEMS_TO_KEEP = 10;
/**
* Caches what event timing entries are grouped into, and keeps what an INP report can still need
* the way web-vitals' attribution build does: the 10 most recent items, plus the 10 longest.
*/
function createInteractionCache({ match, merge, latency }) {
	let items = [];
	const get = (entry) => {
		for (let i = items.length - 1; i >= 0; i--) if (match(items[i], entry)) return items[i];
	};
	return {
		get,
		add(entry, create) {
			const item = get(entry);
			if (item) {
				merge(item, entry);
				return;
			}
			items.push(create());
			if (items.length > 20) {
				const longest = items.slice().sort((a, b) => latency(b) - latency(a)).slice(0, MAX_ITEMS_TO_KEEP);
				items = items.filter((cached, i) => i >= items.length - MAX_ITEMS_TO_KEEP || longest.includes(cached));
			}
		}
	};
}
exports.createInteractionCache = createInteractionCache;

//# sourceMappingURL=interactionCache.js.map