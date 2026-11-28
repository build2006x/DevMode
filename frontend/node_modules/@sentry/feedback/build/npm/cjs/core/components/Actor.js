const require_index = require("../../constants/index.js");
const require_Actor_styles = require("./Actor.styles.js");
const require_FeedbackIcon = require("./FeedbackIcon.js");
// src/core/components/Actor.ts
/**
* The sentry-provided button to open the feedback modal
*/
function Actor({ triggerLabel, triggerAriaLabel, shadow, styleNonce }) {
	const el = require_index.DOCUMENT.createElement("button");
	el.type = "button";
	el.className = "widget__actor";
	el.ariaHidden = "false";
	el.ariaLabel = triggerAriaLabel || triggerLabel || "Report a Bug";
	el.appendChild(require_FeedbackIcon.FeedbackIcon());
	if (triggerLabel) {
		const label = require_index.DOCUMENT.createElement("span");
		label.appendChild(require_index.DOCUMENT.createTextNode(triggerLabel));
		el.appendChild(label);
	}
	const style = require_Actor_styles.createActorStyles(styleNonce);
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
exports.Actor = Actor;

//# sourceMappingURL=Actor.js.map