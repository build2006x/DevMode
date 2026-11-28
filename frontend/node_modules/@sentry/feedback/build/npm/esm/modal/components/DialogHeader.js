import { createElement as k } from "../../vendored/preact/dist/preact.module.js";
import { SentryLogo } from "./SentryLogo.js";
// src/modal/components/DialogHeader.tsx
function DialogHeader({ options }) {
	return /* @__PURE__ */ k("h2", { class: "dialog__header" }, /* @__PURE__ */ k("span", { class: "dialog__title" }, options.formTitle), options.showBranding ? /* @__PURE__ */ k("a", {
		class: "brand-link",
		target: "_blank",
		href: "https://sentry.io/welcome/",
		title: "Powered by Sentry",
		rel: "noopener noreferrer"
	}, /* @__PURE__ */ k(SentryLogo, null)) : null);
}
export { DialogHeader };

//# sourceMappingURL=DialogHeader.js.map