import { DOCUMENT } from "../../constants/index.js";
import { createActorStyles } from "./Actor.styles.js";
import { FeedbackIcon } from "./FeedbackIcon.js";
// src/core/components/Actor.ts
/**
* The sentry-provided button to open the feedback modal
*/
function Actor({ triggerLabel, triggerAriaLabel, shadow, styleNonce }) {
	const el = DOCUMENT.createElement("button");
	el.type = "button";
	el.className = "widget__actor";
	el.ariaHidden = "false";
	el.ariaLabel = triggerAriaLabel || triggerLabel || "Report a Bug";
	el.appendChild(FeedbackIcon());
	if (triggerLabel) {
		const label = DOCUMENT.createElement("span");
		label.appendChild(DOCUMENT.createTextNode(triggerLabel));
		el.appendChild(label);
	}
	const style = createActorStyles(styleNonce);
	return {
		el,
		appendToDom() {
			shadow.appendChild(style);
			shadow.appendChild(el);
		},
		removeFromDom() {
			el.remove();
			style.remove();
		},
		show() {
			el.ariaHidden = "false";
		},
		hide() {
			el.ariaHidden = "true";
		}
	};
}
export { Actor };

//# sourceMappingURL=Actor.js.map