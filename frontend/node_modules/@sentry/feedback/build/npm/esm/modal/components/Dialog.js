import { Fragment as S, createElement as k } from "../../vendored/preact/dist/preact.module.js";
import { useCallback as q, useLayoutEffect as _, useRef as A, useState as d } from "../../vendored/preact/hooks/dist/hooks.module.js";
import { SUCCESS_MESSAGE_TIMEOUT } from "../../constants/index.js";
import { DialogHeader } from "./DialogHeader.js";
import { Form } from "./Form.js";
import { SuccessIcon } from "./SuccessIcon.js";
// src/modal/components/Dialog.tsx
function Dialog({ open, onFormSubmitted, ...props }) {
	const options = props.options;
	const [timeoutId, setTimeoutId] = d(null);
	const dialogRef = A(null);
	_(() => {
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
	_(() => {
		return () => {
			if (timeoutId) clearTimeout(timeoutId);
		};
	}, [timeoutId]);
	const handleOnSuccessClick = q(() => {
		if (timeoutId) {
			clearTimeout(timeoutId);
			setTimeoutId(null);
		}
		onFormSubmitted();
	}, [timeoutId]);
	const onSubmitSuccess = q((data, eventId) => {
		props.onSubmitSuccess(data, eventId);
		setTimeoutId(setTimeout(() => {
			onFormSubmitted();
			setTimeoutId(null);
		}, SUCCESS_MESSAGE_TIMEOUT));
	}, [onFormSubmitted]);
	return /* @__PURE__ */ k(S, null, timeoutId ? /* @__PURE__ */ k("div", {
		class: "success__position",
		onClick: handleOnSuccessClick
	}, /* @__PURE__ */ k("div", { class: "success__content" }, options.successMessageText, /* @__PURE__ */ k("span", { class: "success__icon" }, /* @__PURE__ */ k(SuccessIcon, null)))) : /* @__PURE__ */ k("dialog", {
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
	}, /* @__PURE__ */ k("div", { class: "dialog__position" }, /* @__PURE__ */ k("div", {
		class: "dialog__content",
		onClick: (e) => {
			e.stopPropagation();
		}
	}, /* @__PURE__ */ k(DialogHeader, { options }), /* @__PURE__ */ k(Form, {
		...props,
		onSubmitSuccess
	})))));
}
export { Dialog };

//# sourceMappingURL=Dialog.js.map