const require_preact = require("../../vendored/preact/dist/preact.js");
const require_SentryLogo = require("./SentryLogo.js");
// src/modal/components/DialogHeader.tsx
function DialogHeader({ options }) {
	return /* @__PURE__ */ require_preact.createElement("h2", { class: "dialog__header" }, /* @__PURE__ */ require_preact.createElement("span", { class: "dialog__title" }, options.formTitle), options.showBranding ? /* @__PURE__ */ require_preact.createElement("a", {
		class: "brand-link",
		target: "_blank",
		href: "https://sentry.io/welcome/",
		title: "Powered by Sentry",
		rel: "noopener noreferrer"
	}, /* @__PURE__ */ require_preact.createElement(require_SentryLogo.SentryLogo, null)) : null);
}
exports.DialogHeader = DialogHeader;

//# sourceMappingURL=DialogHeader.js.map