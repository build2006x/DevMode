const require_index = require("../../constants/index.js");
const require_IconClose = require("./IconClose.js");
const require_ScreenshotInput_styles = require("./ScreenshotInput.styles.js");
const require_Toolbar = require("./Toolbar.js");
const require_useTakeScreenshot = require("./useTakeScreenshot.js");
// src/screenshot/components/ScreenshotEditor.tsx
function drawRect(command, ctx, color) {
	switch (command.type) {
		case "highlight":
			ctx.save();
			ctx.shadowColor = "rgba(0, 0, 0, 0.7)";
			ctx.shadowBlur = 50;
			ctx.fillStyle = color;
			ctx.fillRect(command.x - 1, command.y - 1, command.w + 2, command.h + 2);
			ctx.clearRect(command.x, command.y, command.w, command.h);
			ctx.restore();
			break;
		case "hide":
			ctx.fillStyle = "rgb(0, 0, 0)";
			ctx.fillRect(command.x, command.y, command.w, command.h);
	}
}
function with2dContext(canvas, options, callback) {
	if (!canvas) return;
	const ctx = canvas.getContext("2d", options);
	if (!ctx) return;
	callback(canvas, ctx);
}
function paintImage(maybeDest, source) {
	with2dContext(maybeDest, { alpha: true }, (destCanvas, destCtx) => {
		destCtx.drawImage(source, 0, 0, source.width, source.height, 0, 0, destCanvas.width, destCanvas.height);
	});
}
function paintForeground(maybeCanvas, strokeColor, drawCommands) {
	with2dContext(maybeCanvas, { alpha: true }, (canvas, ctx) => {
		if (drawCommands.length) {
			ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
			ctx.fillRect(0, 0, canvas.width, canvas.height);
		}
		drawCommands.forEach((command) => {
			drawRect(command, ctx, strokeColor);
		});
	});
}
function ScreenshotEditorFactory({ h, hooks, outputBuffer, dialog, options }) {
	const useTakeScreenshot = require_useTakeScreenshot.useTakeScreenshotFactory({ hooks });
	const Toolbar = require_Toolbar.default({ h });
	const IconClose = require_IconClose.default({ h });
	const editorStyles = require_ScreenshotInput_styles.createScreenshotInputStyles(options.styleNonce).textContent;
	const dialogStyle = dialog.el.style;
	const ScreenshotEditor = ({ screenshot }) => {
		const [action, setAction] = hooks.useState("highlight");
		const [drawCommands, setDrawCommands] = hooks.useState([]);
		const measurementRef = hooks.useRef(null);
		const backgroundRef = hooks.useRef(null);
		const foregroundRef = hooks.useRef(null);
		const mouseRef = hooks.useRef(null);
		const [scaleFactor, setScaleFactor] = hooks.useState(1);
		const strokeColor = hooks.useMemo(() => {
			const sentryFeedback = require_index.DOCUMENT.getElementById(options.id);
			if (!sentryFeedback) return "white";
			const computedStyle = getComputedStyle(sentryFeedback);
			return computedStyle.getPropertyValue("--button-primary-background") || computedStyle.getPropertyValue("--accent-background");
		}, [options.id]);
		hooks.useLayoutEffect(() => {
			const handleResize = () => {
				const measurementDiv = measurementRef.current;
				if (!measurementDiv) return;
				with2dContext(screenshot.canvas, { alpha: false }, (canvas) => {
					const scale = Math.min(measurementDiv.clientWidth / canvas.width, measurementDiv.clientHeight / canvas.height);
					setScaleFactor(scale);
				});
				if (measurementDiv.clientHeight === 0 || measurementDiv.clientWidth === 0) setTimeout(handleResize, 0);
			};
			handleResize();
			require_index.WINDOW.addEventListener("resize", handleResize);
			return () => {
				require_index.WINDOW.removeEventListener("resize", handleResize);
			};
		}, [screenshot]);
		const setCanvasSize = hooks.useCallback((maybeCanvas, scale) => {
			with2dContext(maybeCanvas, { alpha: true }, (canvas, ctx) => {
				ctx.scale(scale, scale);
				canvas.width = screenshot.canvas.width;
				canvas.height = screenshot.canvas.height;
			});
		}, [screenshot]);
		hooks.useEffect(() => {
			setCanvasSize(backgroundRef.current, screenshot.dpi);
			paintImage(backgroundRef.current, screenshot.canvas);
		}, [screenshot]);
		hooks.useEffect(() => {
			setCanvasSize(foregroundRef.current, screenshot.dpi);
			with2dContext(foregroundRef.current, { alpha: true }, (canvas, ctx) => {
				ctx.clearRect(0, 0, canvas.width, canvas.height);
			});
			paintForeground(foregroundRef.current, strokeColor, drawCommands);
		}, [drawCommands, strokeColor]);
		hooks.useEffect(() => {
			setCanvasSize(outputBuffer, screenshot.dpi);
			paintImage(outputBuffer, screenshot.canvas);
			with2dContext(require_index.DOCUMENT.createElement("canvas"), { alpha: true }, (foreground, ctx) => {
				ctx.scale(screenshot.dpi, screenshot.dpi);
				foreground.width = screenshot.canvas.width;
				foreground.height = screenshot.canvas.height;
				paintForeground(foreground, strokeColor, drawCommands);
				paintImage(outputBuffer, foreground);
			});
		}, [
			drawCommands,
			screenshot,
			strokeColor
		]);
		const handleMouseDown = (e) => {
			if (!action || !mouseRef.current) return;
			const boundingRect = mouseRef.current.getBoundingClientRect();
			const startingPoint = {
				type: action,
				x: (e.clientX - boundingRect.x) / scaleFactor,
				y: (e.clientY - boundingRect.y) / scaleFactor,
				w: 0,
				h: 0
			};
			const getDrawCommand = (startingPoint, e) => {
				const x = (e.clientX - boundingRect.x) / scaleFactor;
				const y = (e.clientY - boundingRect.y) / scaleFactor;
				return {
					type: startingPoint.type,
					x: Math.min(startingPoint.x, x),
					y: Math.min(startingPoint.y, y),
					w: Math.abs(x - startingPoint.x),
					h: Math.abs(y - startingPoint.y)
				};
			};
			const handleMouseMove = (e) => {
				with2dContext(foregroundRef.current, { alpha: true }, (canvas, ctx) => {
					ctx.clearRect(0, 0, canvas.width, canvas.height);
				});
				paintForeground(foregroundRef.current, strokeColor, [...drawCommands, getDrawCommand(startingPoint, e)]);
			};
			const handleMouseUp = (e) => {
				const drawCommand = getDrawCommand(startingPoint, e);
				if (drawCommand.w * scaleFactor >= 1 && drawCommand.h * scaleFactor >= 1) setDrawCommands((prev) => [...prev, drawCommand]);
				require_index.DOCUMENT.removeEventListener("mousemove", handleMouseMove);
				require_index.DOCUMENT.removeEventListener("mouseup", handleMouseUp);
			};
			require_index.DOCUMENT.addEventListener("mousemove", handleMouseMove);
			require_index.DOCUMENT.addEventListener("mouseup", handleMouseUp);
		};
		const deleteRect = hooks.useCallback((index) => {
			return (e) => {
				e.preventDefault();
				e.stopPropagation();
				setDrawCommands((prev) => {
					const updatedRects = [...prev];
					updatedRects.splice(index, 1);
					return updatedRects;
				});
			};
		}, []);
		const dimensions = {
			width: `${screenshot.canvas.width * scaleFactor}px`,
			height: `${screenshot.canvas.height * scaleFactor}px`
		};
		const handleStopPropagation = (e) => {
			e.stopPropagation();
		};
		return /* @__PURE__ */ h("div", { class: "editor" }, /* @__PURE__ */ h("style", { nonce: options.styleNonce }, editorStyles), /* @__PURE__ */ h("div", { class: "editor__image-container" }, /* @__PURE__ */ h("div", {
			class: "editor__canvas-container",
			ref: measurementRef
		}, /* @__PURE__ */ h("canvas", {
			ref: backgroundRef,
			id: "background",
			style: dimensions
		}), /* @__PURE__ */ h("canvas", {
			ref: foregroundRef,
			id: "foreground",
			style: dimensions
		}), /* @__PURE__ */ h("div", {
			ref: mouseRef,
			onMouseDown: handleMouseDown,
			style: dimensions
		}, drawCommands.map((rect, index) => /* @__PURE__ */ h("div", {
			key: index,
			class: "editor__rect",
			style: {
				top: `${rect.y * scaleFactor}px`,
				left: `${rect.x * scaleFactor}px`,
				width: `${rect.w * scaleFactor}px`,
				height: `${rect.h * scaleFactor}px`
			}
		}, /* @__PURE__ */ h("button", {
			"aria-label": options.removeHighlightText,
			onClick: deleteRect(index),
			onMouseDown: handleStopPropagation,
			onMouseUp: handleStopPropagation,
			type: "button"
		}, /* @__PURE__ */ h(IconClose, null))))))), /* @__PURE__ */ h(Toolbar, {
			options,
			action,
			setAction
		}));
	};
	return function Wrapper({ onError }) {
		const [screenshot, setScreenshot] = hooks.useState();
		useTakeScreenshot({
			onBeforeScreenshot: hooks.useCallback(() => {
				dialogStyle.display = "none";
			}, []),
			onScreenshot: hooks.useCallback((screenshotVideo, dpi) => {
				with2dContext(require_index.DOCUMENT.createElement("canvas"), { alpha: false }, (canvas, ctx) => {
					ctx.scale(dpi, dpi);
					canvas.width = screenshotVideo.videoWidth;
					canvas.height = screenshotVideo.videoHeight;
					ctx.drawImage(screenshotVideo, 0, 0, canvas.width, canvas.height);
					setScreenshot({
						canvas,
						dpi
					});
				});
				outputBuffer.width = screenshotVideo.videoWidth;
				outputBuffer.height = screenshotVideo.videoHeight;
			}, []),
			onAfterScreenshot: hooks.useCallback(() => {
				dialogStyle.display = "block";
			}, []),
			onError: hooks.useCallback((error) => {
				dialogStyle.display = "block";
				onError(error);
			}, [])
		});
		if (screenshot) return /* @__PURE__ */ h(ScreenshotEditor, { screenshot });
		return /* @__PURE__ */ h("div", null);
	};
}
exports.ScreenshotEditorFactory = ScreenshotEditorFactory;

//# sourceMappingURL=ScreenshotEditor.js.map