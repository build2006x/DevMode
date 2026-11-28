const require_preact = require("../../vendored/preact/dist/preact.js");
const require_hooks = require("../../vendored/preact/hooks/dist/hooks.js");
const require_index = require("../../constants/index.js");
const require_DialogHeader = require("./DialogHeader.js");
const require_Form = require("./Form.js");
const require_SuccessIcon = require("./SuccessIcon.js");
// src/modal/components/Dialog.tsx
function Dialog({ open, onFormSubmitted, ...props }) {
	const options = props.options;
	const [timeoutId, setTimeoutId] = require_hooks.useState(null);
	const dialogRef = require_hooks.useRef(null);
	require_hooks.useLayoutEffect(() => {
		const dialog = dialogRef.current;
		if (open && dialog && !dialog.open) {
			try {
				dialog.showModal();
			} catch {
				dialog.setAttribute("open", "");
			}
			dialog.querySelector("[autofocus]")?.focus();
		}
		return () => {
			if (typeof dialog?.close === "function") dialog.close();
			else dialog?.removeAttribute("open");
		};
	}, [open, timeoutId]);
	require_hooks.useLayoutEffect(() => {
		return () => {
			if (timeoutId) clearTimeout(timeoutId);
		};
	}, [timeoutId]);
	const handleOnSuccessClick = require_hooks.useCallback(() => {
		if (timeoutId) {
			clearTimeout(timeoutId);
			setTimeoutId(null);
		}
		onFormSubmitted();
	}, [timeoutId]);
	const onSubmitSuccess = require_hooks.useCallback((data, eventId) => {
		props.onSubmitSuccess(data, eventId);
		setTimeoutId(setTimeout(() => {
			onFormSubmitted();
			setTimeoutId(null);
		}, require_index.SUCCESS_MESSAGE_TIMEOUT));
	}, [onFormSubmitted]);
	return /* @__PURE__ */ require_preact.createElement(require_preact.Fragment, null, timeoutId ? /* @__PURE__ */ require_preact.createElement("div", {
		class: "success__position",
		onClick: handleOnSuccessClick
	}, /* @__PURE__ */ require_preact.createElement("div", { class: "success__content" }, options.successMessageText, /* @__PURE__ */ require_preact.createElement("span", { class: "success__icon" }, /* @__PURE__ */ require_preact.createElement(require_SuccessIcon.SuccessIcon, null)))) : /* @__PURE__ */ require_preact.createElement("dialog", {
		class: "dialog",
		ref: dialogRef,
		"aria-label": options.formTitle,
		onClick: options.onFormClose,
		onCancel: (event) => {
			event.preventDefault();
			options.onFormClose?.();
		},
		onKeyDown: (event) => {
			if (event.key === "Escape") {
				event.preventDefault();
				options.onFormClose?.();
			}
		}
	}, /* @__PURE__ */ require_preact.createElement("div", { class: "dialog__position" }, /* @__PURE__ */ require_preact.createElement("div", {
		class: "dialog__content",
		onClick: (e) => {
			e.stopPropagation();
		}
	}, /* @__PURE__ */ require_preact.createElement(require_DialogHeader.DialogHeader, { options }), /* @__PURE__ */ require_preact.createElement(require_Form.Form, {
		...props,
		onSubmitSuccess
	})))));
}
exports.Dialog = Dialog;

//# sourceMappingURL=Dialog.js.map