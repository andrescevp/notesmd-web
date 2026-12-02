import { Plugin } from "@opencode/plugin/tui";
import { SyntaxStyle, TextRenderable, createMarkdownCodeBlockRenderer } from "@opentui/core";
import { useTerminalDimensions } from "@opentui/solid";
import { For, Show, createComponent, createEffect, createMemo, createSignal, onCleanup } from "solid-js";
import fs from "node:fs";
import path from "node:path";
import { jsx, jsxs } from "@opentui/solid/jsx-runtime";
import crypto from "node:crypto";
// \0rolldown/runtime.js
var __commonJSMin = (cb, mod) => () => (mod || (cb((mod = { exports: {} }).exports, mod, mod.exports), cb = null), mod.exports);
// src/tui/activity-adapter.ts
/** Every event type the TUI subscribes to (no message/tool-content events). */
const ACTIVITY_EVENT_TYPES = [
	"session.status",
	"session.idle",
	"session.retry.scheduled",
	"session.execution.started",
	"session.execution.succeeded",
	"session.execution.failed",
	"session.execution.interrupted",
	"session.agent.selected",
	"session.tool.input.started",
	"session.tool.success",
	"session.tool.failed"
];
function recordOf(value) {
	return typeof value === "object" && value !== null ? value : null;
}
function stringOf(source, key) {
	const value = source?.[key];
	return typeof value === "string" && value.length > 0 ? value : null;
}
function numberOf(source, key) {
	const value = source?.[key];
	return typeof value === "number" && Number.isFinite(value) ? value : null;
}
function atOf(event) {
	return typeof event.created === "number" && Number.isFinite(event.created) ? new Date(event.created).toISOString() : void 0;
}
/**
* Project one host event onto the allowlisted activity event, or `null` when it
* is not an activity signal (unknown type, missing ids, non-string fields).
*/
function toActivityPayload(event) {
	const data = recordOf(event.data);
	const sessionID = stringOf(data, "sessionID");
	if (sessionID === null) return null;
	const at = atOf(event);
	const directory = event.location?.directory ?? null;
	switch (event.type) {
		case "session.status": {
			const status = recordOf(data?.status);
			const kind = stringOf(status, "type");
			if (kind === "idle") return {
				event: {
					type: "session.status",
					sessionID,
					status: "idle",
					at
				},
				directory
			};
			if (kind === "busy") return {
				event: {
					type: "session.status",
					sessionID,
					status: "busy",
					at
				},
				directory
			};
			if (kind === "retry") {
				const attempt = numberOf(status, "attempt");
				return {
					event: {
						type: "session.status",
						sessionID,
						status: "retry",
						...attempt === null ? {} : { attempt },
						at
					},
					directory
				};
			}
			return null;
		}
		case "session.idle": return {
			event: {
				type: "session.idle",
				sessionID,
				at
			},
			directory
		};
		case "session.retry.scheduled": {
			const attempt = numberOf(data, "attempt");
			if (attempt === null) return null;
			return {
				event: {
					type: "session.retry.scheduled",
					sessionID,
					attempt,
					at
				},
				directory
			};
		}
		case "session.execution.started": return {
			event: {
				type: "session.execution.started",
				sessionID,
				at
			},
			directory
		};
		case "session.execution.succeeded":
		case "session.execution.failed":
		case "session.execution.interrupted": return {
			event: {
				type: event.type,
				sessionID,
				at
			},
			directory
		};
		case "session.agent.selected": {
			const agent = stringOf(data, "agent");
			if (agent === null) return null;
			return {
				event: {
					type: "session.agent.selected",
					sessionID,
					agent,
					at
				},
				directory
			};
		}
		case "session.tool.input.started": {
			const id = stringOf(data, "id");
			const name = stringOf(data, "name");
			if (id === null || name === null) return null;
			return {
				event: {
					type: "session.tool.input.started",
					sessionID,
					id,
					name,
					at
				},
				directory
			};
		}
		case "session.tool.success":
		case "session.tool.failed": {
			const id = stringOf(data, "id");
			if (id === null) return null;
			return {
				event: {
					type: event.type,
					sessionID,
					id,
					at
				},
				directory
			};
		}
		default: return null;
	}
}
// node_modules/mermaid-ascii/dist/types/common.js
var require_common = /* @__PURE__ */ __commonJSMin(((exports) => {
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.DrawingCoord = exports.GridCoord = exports.useAscii = exports.graphDirection = exports.PADDING_BETWEEN_Y = exports.PADDING_BETWEEN_X = exports.BOX_BORDER_PADDING = void 0;
	exports.setGraphDirection = setGraphDirection;
	exports.setUseAscii = setUseAscii;
	exports.min = min;
	exports.max = max;
	exports.abs = abs;
	exports.ceilDiv = ceilDiv;
	exports.BOX_BORDER_PADDING = 1;
	exports.PADDING_BETWEEN_X = 5;
	exports.PADDING_BETWEEN_Y = 5;
	exports.graphDirection = "LR";
	exports.useAscii = false;
	function setGraphDirection(direction) {
		exports.graphDirection = direction;
	}
	function setUseAscii(ascii) {
		exports.useAscii = ascii;
	}
	function min(x, y) {
		return x < y ? x : y;
	}
	function max(x, y) {
		return x > y ? x : y;
	}
	function abs(x) {
		return x < 0 ? -x : x;
	}
	function ceilDiv(x, y) {
		if (x % y === 0) return x / y;
		return Math.floor(x / y) + 1;
	}
	exports.GridCoord = class GridCoord {
		x;
		y;
		constructor(x, y) {
			this.x = x;
			this.y = y;
		}
		equals(other) {
			return this.x === other.x && this.y === other.y;
		}
		direction(dir) {
			return new GridCoord(this.x + dir.x, this.y + dir.y);
		}
	};
	exports.DrawingCoord = class DrawingCoord {
		x;
		y;
		constructor(x, y) {
			this.x = x;
			this.y = y;
		}
		equals(other) {
			return this.x === other.x && this.y === other.y;
		}
		direction(dir) {
			return new DrawingCoord(this.x + dir.x, this.y + dir.y);
		}
	};
}));
// node_modules/mermaid-ascii/dist/parser.js
var require_parser = /* @__PURE__ */ __commonJSMin(((exports) => {
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.parseNode = parseNode;
	exports.parseStyleClass = parseStyleClass;
	exports.parseString = parseString;
	exports.mermaidFileToMap = mermaidFileToMap;
	const common_1 = require_common();
	function parseNode(line) {
		const trimmedLine = line.trim();
		const match = /^(.+):::(.+)$/.exec(trimmedLine);
		if (match) return {
			name: match[1].trim(),
			styleClass: match[2].trim()
		};
		else return {
			name: trimmedLine,
			styleClass: ""
		};
	}
	function parseStyleClass(matchedLine) {
		const className = matchedLine[0];
		const styles = matchedLine[1];
		const styleMap = /* @__PURE__ */ new Map();
		for (const style of styles.split(",")) {
			const kv = style.split(":");
			if (kv.length >= 2) styleMap.set(kv[0], kv[1]);
		}
		return {
			name: className,
			styles: styleMap
		};
	}
	function setArrowWithLabel(lhs, rhs, label, data) {
		console.debug("Setting arrow from", lhs, "to", rhs, "with label", label);
		for (const l of lhs) for (const r of rhs) setData(l, {
			parent: l,
			child: r,
			label
		}, data);
		return rhs;
	}
	function setArrow(lhs, rhs, data) {
		return setArrowWithLabel(lhs, rhs, "", data);
	}
	function addNode(node, data) {
		if (!data.has(node.name)) data.set(node.name, []);
	}
	function setData(parent, edge, data) {
		if (data.has(parent.name)) data.get(parent.name).push(edge);
		else data.set(parent.name, [edge]);
		if (!data.has(edge.child.name)) data.set(edge.child.name, []);
	}
	function parseString(line, data, styleClasses) {
		console.debug("Parsing line:", line);
		let lhs = [];
		let rhs = [];
		const patterns = [
			{
				regex: /^\s*$/,
				handler: (_match) => {
					return [];
				}
			},
			{
				regex: /^(.+)\s+-->\s+(.+)$/,
				handler: (match) => {
					try {
						lhs = parseString(match[1], data, styleClasses);
					} catch {
						lhs = [parseNode(match[1])];
					}
					try {
						rhs = parseString(match[2], data, styleClasses);
					} catch {
						rhs = [parseNode(match[2])];
					}
					return setArrow(lhs, rhs, data);
				}
			},
			{
				regex: /^(.+)\s+-->\|(.+)\|\s+(.+)$/,
				handler: (match) => {
					try {
						lhs = parseString(match[1], data, styleClasses);
					} catch {
						lhs = [parseNode(match[1])];
					}
					try {
						rhs = parseString(match[3], data, styleClasses);
					} catch {
						rhs = [parseNode(match[3])];
					}
					return setArrowWithLabel(lhs, rhs, match[2], data);
				}
			},
			{
				regex: /^classDef\s+(.+)\s+(.+)$/,
				handler: (match) => {
					const styleClass = parseStyleClass([match[1], match[2]]);
					styleClasses.set(styleClass.name, styleClass);
					return [];
				}
			},
			{
				regex: /^(.+) & (.+)$/,
				handler: (match) => {
					console.debug("Found & pattern node", match[1], "to", match[2]);
					let node;
					try {
						lhs = parseString(match[1], data, styleClasses);
					} catch {
						node = parseNode(match[1]);
						lhs = [node];
					}
					try {
						rhs = parseString(match[2], data, styleClasses);
					} catch {
						node = parseNode(match[2]);
						rhs = [node];
					}
					return [...lhs, ...rhs];
				}
			}
		];
		for (const pattern of patterns) {
			const match = pattern.regex.exec(line);
			if (match) return pattern.handler(match);
		}
		throw new Error("Could not parse line: " + line);
	}
	function mermaidFileToMap(mermaid, styleType) {
		const rawLines = mermaid.split(/\n|\\n/);
		const lines = [];
		for (let line of rawLines) {
			if (line === "---") break;
			if (line.trim().startsWith("%%")) continue;
			const commentIndex = line.indexOf("%%");
			if (commentIndex !== -1) line = line.substring(0, commentIndex).trim();
			if (line.trim().length > 0) lines.push(line);
		}
		const data = /* @__PURE__ */ new Map();
		const styleClasses = /* @__PURE__ */ new Map();
		if (lines.length === 0) throw new Error("Empty mermaid content");
		const firstLine = lines[0];
		let graphDirectionValue = "";
		switch (firstLine) {
			case "graph LR":
			case "flowchart LR":
				graphDirectionValue = "LR";
				(0, common_1.setGraphDirection)("LR");
				break;
			case "graph TD":
			case "flowchart TD":
				graphDirectionValue = "TD";
				(0, common_1.setGraphDirection)("TD");
				break;
			default: throw new Error("first line should define the graph");
		}
		const contentLines = lines.slice(1);
		for (const line of contentLines) try {
			const nodes = parseString(line, data, styleClasses);
			for (const node of nodes) addNode(node, data);
		} catch (err) {
			console.debug("Parsing remaining text to node", line);
			addNode(parseNode(line), data);
		}
		return {
			data,
			styleClasses,
			graphDirection: graphDirectionValue,
			styleType
		};
	}
}));
// node_modules/mermaid-ascii/dist/types/direction.js
var require_direction = /* @__PURE__ */ __commonJSMin(((exports) => {
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.Middle = exports.LowerLeft = exports.LowerRight = exports.UpperLeft = exports.UpperRight = exports.Right = exports.Left = exports.Down = exports.Up = exports.Direction = void 0;
	exports.determineDirection = determineDirection;
	exports.selfReferenceDirection = selfReferenceDirection;
	exports.determineStartAndEndDir = determineStartAndEndDir;
	const common_1 = require_common();
	var Direction = class {
		x;
		y;
		constructor(x, y) {
			this.x = x;
			this.y = y;
		}
		getOpposite() {
			if (this.equals(exports.Up)) return exports.Down;
			if (this.equals(exports.Down)) return exports.Up;
			if (this.equals(exports.Left)) return exports.Right;
			if (this.equals(exports.Right)) return exports.Left;
			if (this.equals(exports.UpperRight)) return exports.LowerLeft;
			if (this.equals(exports.UpperLeft)) return exports.LowerRight;
			if (this.equals(exports.LowerRight)) return exports.UpperLeft;
			if (this.equals(exports.LowerLeft)) return exports.UpperRight;
			if (this.equals(exports.Middle)) return exports.Middle;
			throw new Error("Unknown direction");
		}
		equals(other) {
			return this.x === other.x && this.y === other.y;
		}
	};
	exports.Direction = Direction;
	exports.Up = new Direction(1, 0);
	exports.Down = new Direction(1, 2);
	exports.Left = new Direction(0, 1);
	exports.Right = new Direction(2, 1);
	exports.UpperRight = new Direction(2, 0);
	exports.UpperLeft = new Direction(0, 0);
	exports.LowerRight = new Direction(2, 2);
	exports.LowerLeft = new Direction(0, 2);
	exports.Middle = new Direction(1, 1);
	function determineDirection(from, to) {
		if (from.x === to.x) {
			if (from.y < to.y) return exports.Down;
			else return exports.Up;
		} else if (from.y === to.y) {
			if (from.x < to.x) return exports.Right;
			else return exports.Left;
		} else if (from.x < to.x) {
			if (from.y < to.y) return exports.LowerRight;
			else return exports.UpperRight;
		} else if (from.y < to.y) return exports.LowerLeft;
		else return exports.UpperLeft;
	}
	function selfReferenceDirection() {
		if (common_1.graphDirection === "LR") return [
			exports.Right,
			exports.Down,
			exports.Down,
			exports.Right
		];
		return [
			exports.Down,
			exports.Right,
			exports.Right,
			exports.Down
		];
	}
	function determineStartAndEndDir(fromCoord, toCoord, isSelfReference) {
		if (isSelfReference) return selfReferenceDirection();
		const d = determineDirection(fromCoord, toCoord);
		let preferredDir;
		let preferredOppositeDir;
		let alternativeDir;
		let alternativeOppositeDir;
		switch (true) {
			case d.equals(exports.LowerRight):
				if (common_1.graphDirection === "LR") {
					preferredDir = exports.Down;
					preferredOppositeDir = exports.Left;
					alternativeDir = exports.Right;
					alternativeOppositeDir = exports.Up;
				} else {
					preferredDir = exports.Right;
					preferredOppositeDir = exports.Up;
					alternativeDir = exports.Down;
					alternativeOppositeDir = exports.Left;
				}
				break;
			case d.equals(exports.UpperRight):
				if (common_1.graphDirection === "LR") {
					preferredDir = exports.Up;
					preferredOppositeDir = exports.Left;
					alternativeDir = exports.Right;
					alternativeOppositeDir = exports.Down;
				} else {
					preferredDir = exports.Right;
					preferredOppositeDir = exports.Down;
					alternativeDir = exports.Up;
					alternativeOppositeDir = exports.Left;
				}
				break;
			case d.equals(exports.LowerLeft):
				if (common_1.graphDirection === "LR") {
					preferredDir = exports.Down;
					preferredOppositeDir = exports.Right;
					alternativeDir = exports.Left;
					alternativeOppositeDir = exports.Up;
				} else {
					preferredDir = exports.Left;
					preferredOppositeDir = exports.Up;
					alternativeDir = exports.Down;
					alternativeOppositeDir = exports.Right;
				}
				break;
			case d.equals(exports.UpperLeft):
				if (common_1.graphDirection === "LR") {
					preferredDir = exports.Up;
					preferredOppositeDir = exports.Right;
					alternativeDir = exports.Left;
					alternativeOppositeDir = exports.Down;
				} else {
					preferredDir = exports.Left;
					preferredOppositeDir = exports.Down;
					alternativeDir = exports.Up;
					alternativeOppositeDir = exports.Right;
				}
				break;
			default:
				preferredDir = d;
				preferredOppositeDir = preferredDir.getOpposite();
				alternativeDir = d;
				alternativeOppositeDir = preferredOppositeDir;
		}
		return [
			preferredDir,
			preferredOppositeDir,
			alternativeDir,
			alternativeOppositeDir
		];
	}
}));
// node_modules/mermaid-ascii/dist/pathfinding.js
var require_pathfinding = /* @__PURE__ */ __commonJSMin(((exports) => {
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.getPath = getPath;
	exports.mergePath = mergePath;
	const common_1 = require_common();
	const direction_1 = require_direction();
	var PriorityQueue = class {
		items = [];
		push(item) {
			this.items.push(item);
			this.items.sort((a, b) => a.priority - b.priority);
		}
		pop() {
			return this.items.shift();
		}
		length() {
			return this.items.length;
		}
	};
	function heuristic(a, b) {
		const absX = Math.abs(a.x - b.x);
		const absY = Math.abs(a.y - b.y);
		if (absX === 0 || absY === 0) return absX + absY;
		else return absX + absY + 1;
	}
	function getPath(from, to, isFreeInGrid) {
		const pq = new PriorityQueue();
		pq.push({
			coord: from,
			priority: 0
		});
		const costSoFar = /* @__PURE__ */ new Map();
		const cameFrom = /* @__PURE__ */ new Map();
		const fromKey = `${from.x},${from.y}`;
		const toKey = `${to.x},${to.y}`;
		costSoFar.set(fromKey, 0);
		cameFrom.set(fromKey, null);
		const directions = [
			new common_1.GridCoord(1, 0),
			new common_1.GridCoord(-1, 0),
			new common_1.GridCoord(0, 1),
			new common_1.GridCoord(0, -1)
		];
		while (pq.length() > 0) {
			const current = pq.pop().coord;
			const currentKey = `${current.x},${current.y}`;
			if (currentKey === toKey) {
				const path = [];
				let c = current;
				while (c !== null) {
					path.unshift(c);
					const key = `${c.x},${c.y}`;
					c = cameFrom.get(key) || null;
				}
				return path;
			}
			for (const dir of directions) {
				const next = new common_1.GridCoord(current.x + dir.x, current.y + dir.y);
				const nextKey = `${next.x},${next.y}`;
				if (!isFreeInGrid(next) && nextKey !== toKey) continue;
				const newCost = costSoFar.get(currentKey) + 1;
				const existingCost = costSoFar.get(nextKey);
				if (existingCost === void 0 || newCost < existingCost) {
					costSoFar.set(nextKey, newCost);
					const priority = newCost + heuristic(next, to);
					pq.push({
						coord: next,
						priority
					});
					cameFrom.set(nextKey, current);
				}
			}
		}
		throw new Error("No path found");
	}
	function mergePath(path) {
		if (path.length <= 2) return path;
		const indexToRemove = [];
		let step0 = path[0];
		let step1 = path[1];
		for (let idx = 0; idx < path.length - 2; idx++) {
			const step2 = path[idx + 2];
			const prevDir = (0, direction_1.determineDirection)(step0, step1);
			const dir = (0, direction_1.determineDirection)(step1, step2);
			if (prevDir.equals(dir)) indexToRemove.push(idx + 1);
			step0 = step1;
			step1 = step2;
		}
		const newPath = [];
		for (let idx = 0; idx < path.length; idx++) if (!indexToRemove.includes(idx)) newPath.push(path[idx]);
		return newPath;
	}
}));
// node_modules/mermaid-ascii/dist/drawing.js
var require_drawing$1 = /* @__PURE__ */ __commonJSMin(((exports) => {
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.DrawingEngine = void 0;
	exports.drawBox = drawBox;
	exports.drawEdge = drawEdge;
	exports.mergeJunctions = mergeJunctions;
	exports.isJunctionChar = isJunctionChar;
	exports.mergeDrawings = mergeDrawings;
	exports.wrapTextInColor = wrapTextInColor;
	exports.copyCanvas = copyCanvas;
	const common_1 = require_common();
	const direction_1 = require_direction();
	const junctionChars = [
		"─",
		"│",
		"┌",
		"┐",
		"└",
		"┘",
		"├",
		"┤",
		"┬",
		"┴",
		"┼",
		"╴",
		"╵",
		"╶",
		"╷"
	];
	var DrawingEngine = class {
		canvas;
		constructor(width = 0, height = 0) {
			this.canvas = this.makeDrawing(width, height);
		}
		makeDrawing(x, y) {
			const drawing = [];
			for (let i = 0; i <= x; i++) {
				drawing[i] = [];
				for (let j = 0; j <= y; j++) drawing[i][j] = " ";
			}
			return drawing;
		}
		getCanvas() {
			return this.canvas;
		}
		getDrawingSize() {
			if (this.canvas.length === 0) return [0, 0];
			return [this.canvas.length - 1, this.canvas[0].length - 1];
		}
		increaseSize(x, y) {
			const [currSizeX, currSizeY] = this.getDrawingSize();
			const newDrawing = this.makeDrawing((0, common_1.max)(x, currSizeX), (0, common_1.max)(y, currSizeY));
			for (let i = 0; i < this.canvas.length; i++) for (let j = 0; j < this.canvas[i].length; j++) newDrawing[i][j] = this.canvas[i][j];
			this.canvas = newDrawing;
		}
		drawText(start, text) {
			this.increaseSize(start.x + text.length, start.y);
			for (let x = 0; x < text.length; x++) this.canvas[x + start.x][start.y] = text[x];
		}
		drawLine(from, to, offsetFrom = 0, offsetTo = 0) {
			const direction = (0, direction_1.determineDirection)(from, to);
			const drawnCoords = [];
			this.increaseSize((0, common_1.max)(from.x, to.x), (0, common_1.max)(from.y, to.y));
			if (!common_1.useAscii) this.drawUnicodeLine(from, to, direction, offsetFrom, offsetTo, drawnCoords);
			else this.drawAsciiLine(from, to, direction, offsetFrom, offsetTo, drawnCoords);
			return drawnCoords;
		}
		drawUnicodeLine(from, to, direction, offsetFrom, offsetTo, drawnCoords) {
			if (direction.equals(direction_1.Up)) for (let y = from.y - offsetFrom; y >= to.y - offsetTo; y--) {
				drawnCoords.push(new common_1.DrawingCoord(from.x, y));
				this.canvas[from.x][y] = "│";
			}
			else if (direction.equals(direction_1.Down)) for (let y = from.y + offsetFrom; y <= to.y + offsetTo; y++) {
				drawnCoords.push(new common_1.DrawingCoord(from.x, y));
				this.canvas[from.x][y] = "│";
			}
			else if (direction.equals(direction_1.Left)) for (let x = from.x - offsetFrom; x >= to.x - offsetTo; x--) {
				drawnCoords.push(new common_1.DrawingCoord(x, from.y));
				this.canvas[x][from.y] = "─";
			}
			else if (direction.equals(direction_1.Right)) for (let x = from.x + offsetFrom; x <= to.x + offsetTo; x++) {
				drawnCoords.push(new common_1.DrawingCoord(x, from.y));
				this.canvas[x][from.y] = "─";
			}
			else if (direction.equals(direction_1.UpperLeft)) {
				let x = from.x;
				let y = from.y - offsetFrom;
				while (x >= to.x - offsetTo && y >= to.y - offsetTo) {
					drawnCoords.push(new common_1.DrawingCoord(x, y));
					this.canvas[x][y] = "╲";
					x--;
					y--;
				}
			} else if (direction.equals(direction_1.UpperRight)) {
				let x = from.x;
				let y = from.y - offsetFrom;
				while (x <= to.x + offsetTo && y >= to.y - offsetTo) {
					drawnCoords.push(new common_1.DrawingCoord(x, y));
					this.canvas[x][y] = "╱";
					x++;
					y--;
				}
			} else if (direction.equals(direction_1.LowerLeft)) {
				let x = from.x;
				let y = from.y + offsetFrom;
				while (x >= to.x - offsetTo && y <= to.y + offsetTo) {
					drawnCoords.push(new common_1.DrawingCoord(x, y));
					this.canvas[x][y] = "╱";
					x--;
					y++;
				}
			} else if (direction.equals(direction_1.LowerRight)) {
				let x = from.x;
				let y = from.y + offsetFrom;
				while (x <= to.x + offsetTo && y <= to.y + offsetTo) {
					drawnCoords.push(new common_1.DrawingCoord(x, y));
					this.canvas[x][y] = "╲";
					x++;
					y++;
				}
			}
		}
		drawAsciiLine(from, to, direction, offsetFrom, offsetTo, drawnCoords) {
			if (direction.equals(direction_1.Up)) for (let y = from.y - offsetFrom; y >= to.y - offsetTo; y--) {
				drawnCoords.push(new common_1.DrawingCoord(from.x, y));
				this.canvas[from.x][y] = "|";
			}
			else if (direction.equals(direction_1.Down)) for (let y = from.y + offsetFrom; y <= to.y + offsetTo; y++) {
				drawnCoords.push(new common_1.DrawingCoord(from.x, y));
				this.canvas[from.x][y] = "|";
			}
			else if (direction.equals(direction_1.Left)) for (let x = from.x - offsetFrom; x >= to.x - offsetTo; x--) {
				drawnCoords.push(new common_1.DrawingCoord(x, from.y));
				this.canvas[x][from.y] = "-";
			}
			else if (direction.equals(direction_1.Right)) for (let x = from.x + offsetFrom; x <= to.x + offsetTo; x++) {
				drawnCoords.push(new common_1.DrawingCoord(x, from.y));
				this.canvas[x][from.y] = "-";
			}
			else if (direction.equals(direction_1.UpperLeft)) {
				let x = from.x;
				let y = from.y - offsetFrom;
				while (x >= to.x - offsetTo && y >= to.y - offsetTo) {
					drawnCoords.push(new common_1.DrawingCoord(x, y));
					this.canvas[x][y] = "\\";
					x--;
					y--;
				}
			} else if (direction.equals(direction_1.UpperRight)) {
				let x = from.x;
				let y = from.y - offsetFrom;
				while (x <= to.x + offsetTo && y >= to.y - offsetTo) {
					drawnCoords.push(new common_1.DrawingCoord(x, y));
					this.canvas[x][y] = "/";
					x++;
					y--;
				}
			} else if (direction.equals(direction_1.LowerLeft)) {
				let x = from.x;
				let y = from.y + offsetFrom;
				while (x >= to.x - offsetTo && y <= to.y + offsetTo) {
					drawnCoords.push(new common_1.DrawingCoord(x, y));
					this.canvas[x][y] = "/";
					x--;
					y++;
				}
			} else if (direction.equals(direction_1.LowerRight)) {
				let x = from.x;
				let y = from.y + offsetFrom;
				while (x <= to.x + offsetTo && y <= to.y + offsetTo) {
					drawnCoords.push(new common_1.DrawingCoord(x, y));
					this.canvas[x][y] = "\\";
					x++;
					y++;
				}
			}
		}
		toString() {
			const [maxX, maxY] = this.getDrawingSize();
			let result = "";
			for (let y = 0; y <= maxY; y++) {
				for (let x = 0; x <= maxX; x++) result += this.canvas[x][y];
				if (y !== maxY) result += "\n";
			}
			return result;
		}
	};
	exports.DrawingEngine = DrawingEngine;
	function drawBox(node, columnWidths, rowHeights) {
		if (!node.gridCoord) return new DrawingEngine(0, 0);
		let w = 0;
		for (let i = 0; i < 2; i++) if (columnWidths[node.gridCoord.x + i] !== void 0) w += columnWidths[node.gridCoord.x + i];
		let h = 0;
		for (let i = 0; i < 2; i++) if (rowHeights[node.gridCoord.y + i] !== void 0) h += rowHeights[node.gridCoord.y + i];
		const from = new common_1.DrawingCoord(0, 0);
		const to = new common_1.DrawingCoord(w, h);
		const boxDrawing = new DrawingEngine((0, common_1.max)(from.x, to.x), (0, common_1.max)(from.y, to.y));
		if (!common_1.useAscii) {
			for (let x = from.x + 1; x < to.x; x++) boxDrawing.getCanvas()[x][from.y] = "─";
			for (let x = from.x + 1; x < to.x; x++) boxDrawing.getCanvas()[x][to.y] = "─";
			for (let y = from.y + 1; y < to.y; y++) boxDrawing.getCanvas()[from.x][y] = "│";
			for (let y = from.y + 1; y < to.y; y++) boxDrawing.getCanvas()[to.x][y] = "│";
			boxDrawing.getCanvas()[from.x][from.y] = "┌";
			boxDrawing.getCanvas()[to.x][from.y] = "┐";
			boxDrawing.getCanvas()[from.x][to.y] = "└";
			boxDrawing.getCanvas()[to.x][to.y] = "┘";
		} else {
			for (let x = from.x + 1; x < to.x; x++) boxDrawing.getCanvas()[x][from.y] = "-";
			for (let x = from.x + 1; x < to.x; x++) boxDrawing.getCanvas()[x][to.y] = "-";
			for (let y = from.y + 1; y < to.y; y++) boxDrawing.getCanvas()[from.x][y] = "|";
			for (let y = from.y + 1; y < to.y; y++) boxDrawing.getCanvas()[to.x][y] = "|";
			boxDrawing.getCanvas()[from.x][from.y] = "+";
			boxDrawing.getCanvas()[to.x][from.y] = "+";
			boxDrawing.getCanvas()[from.x][to.y] = "+";
			boxDrawing.getCanvas()[to.x][to.y] = "+";
		}
		const textY = from.y + Math.floor(h / 2);
		const textX = from.x + Math.floor(w / 2) - (0, common_1.ceilDiv)(node.name.length, 2) + 1;
		for (let x = 0; x < node.name.length; x++) {
			const targetX = textX + x;
			if (targetX >= 0 && targetX < boxDrawing.getCanvas().length && textY >= 0 && textY < boxDrawing.getCanvas()[0].length) boxDrawing.getCanvas()[targetX][textY] = node.name[x];
		}
		return boxDrawing;
	}
	function drawEdge(_from, _to, edge, gridToDrawingCoord, baseDrawing) {
		if (edge.path.length === 0) {
			const empty = new DrawingEngine(0, 0);
			return [
				empty,
				empty,
				empty,
				empty,
				empty
			];
		}
		const dLabel = drawArrowLabel(edge, gridToDrawingCoord, baseDrawing);
		const [dPath, linesDrawn] = drawPath(edge.path, gridToDrawingCoord, baseDrawing);
		return [
			dPath,
			drawBoxStart(edge.path, linesDrawn[0], baseDrawing),
			drawArrowHead(linesDrawn[linesDrawn.length - 1], baseDrawing),
			drawCorners(edge.path, gridToDrawingCoord, baseDrawing),
			dLabel
		];
	}
	function drawPath(path, gridToDrawingCoord, baseDrawing) {
		const d = new DrawingEngine();
		const [baseX, baseY] = baseDrawing.getDrawingSize();
		d.increaseSize(baseX, baseY);
		let previousCoord = path[0];
		const linesDrawn = [];
		for (let idx = 1; idx < path.length; idx++) {
			const nextCoord = path[idx];
			const previousDrawingCoord = gridToDrawingCoord(previousCoord);
			const nextDrawingCoord = gridToDrawingCoord(nextCoord);
			if (previousDrawingCoord.equals(nextDrawingCoord)) continue;
			let drawnCoords;
			if (idx === 1) drawnCoords = d.drawLine(previousDrawingCoord, nextDrawingCoord, 1, -1);
			else drawnCoords = d.drawLine(previousDrawingCoord, nextDrawingCoord, 1, -1);
			linesDrawn.push({ coords: drawnCoords });
			previousCoord = nextCoord;
		}
		return [d, linesDrawn];
	}
	function drawBoxStart(path, firstLine, baseDrawing) {
		const d = new DrawingEngine();
		const [baseX, baseY] = baseDrawing.getDrawingSize();
		d.increaseSize(baseX, baseY);
		if (!firstLine || firstLine.coords.length === 0 || path.length < 2) return d;
		const from = firstLine.coords[0];
		const direction = (0, direction_1.determineDirection)(path[0], path[1]);
		if (common_1.useAscii) return d;
		if (direction.equals(direction_1.Up)) {
			if (from.y + 1 >= 0 && from.y + 1 < d.getCanvas()[0].length) d.getCanvas()[from.x][from.y + 1] = "┴";
		} else if (direction.equals(direction_1.Down)) {
			if (from.y - 1 >= 0 && from.y - 1 < d.getCanvas()[0].length) d.getCanvas()[from.x][from.y - 1] = "┬";
		} else if (direction.equals(direction_1.Left)) {
			if (from.x + 1 >= 0 && from.x + 1 < d.getCanvas().length) d.getCanvas()[from.x + 1][from.y] = "┤";
		} else if (direction.equals(direction_1.Right)) {
			if (from.x - 1 >= 0 && from.x - 1 < d.getCanvas().length) d.getCanvas()[from.x - 1][from.y] = "├";
		}
		return d;
	}
	function drawArrowHead(line, baseDrawing) {
		const d = new DrawingEngine();
		const [baseX, baseY] = baseDrawing.getDrawingSize();
		d.increaseSize(baseX, baseY);
		if (!line || line.coords.length < 1) return d;
		let from;
		let lastPos;
		let direction;
		if (line.coords.length >= 2) {
			from = line.coords[0];
			lastPos = line.coords[line.coords.length - 1];
			direction = (0, direction_1.determineDirection)(from, lastPos);
		} else {
			lastPos = line.coords[0];
			direction = direction_1.Up;
		}
		let char;
		if (!common_1.useAscii) {
			if (direction.equals(direction_1.Up)) char = "▲";
			else if (direction.equals(direction_1.Down)) char = "▼";
			else if (direction.equals(direction_1.Left)) char = "◄";
			else if (direction.equals(direction_1.Right)) char = "►";
			else if (direction.equals(direction_1.UpperRight)) char = "◥";
			else if (direction.equals(direction_1.UpperLeft)) char = "◤";
			else if (direction.equals(direction_1.LowerRight)) char = "◢";
			else if (direction.equals(direction_1.LowerLeft)) char = "◣";
			else char = "●";
		} else if (direction.equals(direction_1.Up)) char = "^";
		else if (direction.equals(direction_1.Down)) char = "v";
		else if (direction.equals(direction_1.Left)) char = "<";
		else if (direction.equals(direction_1.Right)) char = ">";
		else char = "*";
		d.increaseSize(lastPos.x, lastPos.y);
		d.getCanvas()[lastPos.x][lastPos.y] = char;
		return d;
	}
	function drawCorners(path, gridToDrawingCoord, baseDrawing) {
		const d = new DrawingEngine();
		const [baseX, baseY] = baseDrawing.getDrawingSize();
		d.increaseSize(baseX, baseY);
		for (let idx = 1; idx < path.length - 1; idx++) {
			const coord = path[idx];
			const drawingCoord = gridToDrawingCoord(coord);
			const prevDir = (0, direction_1.determineDirection)(path[idx - 1], coord);
			const nextDir = (0, direction_1.determineDirection)(coord, path[idx + 1]);
			let corner;
			if (!common_1.useAscii) {
				if (prevDir.equals(direction_1.Right) && nextDir.equals(direction_1.Down) || prevDir.equals(direction_1.Up) && nextDir.equals(direction_1.Left)) corner = "┐";
				else if (prevDir.equals(direction_1.Right) && nextDir.equals(direction_1.Up) || prevDir.equals(direction_1.Down) && nextDir.equals(direction_1.Left)) corner = "┘";
				else if (prevDir.equals(direction_1.Left) && nextDir.equals(direction_1.Down) || prevDir.equals(direction_1.Up) && nextDir.equals(direction_1.Right)) corner = "┌";
				else if (prevDir.equals(direction_1.Left) && nextDir.equals(direction_1.Up) || prevDir.equals(direction_1.Down) && nextDir.equals(direction_1.Right)) corner = "└";
				else corner = "+";
			} else corner = "+";
			d.increaseSize(drawingCoord.x, drawingCoord.y);
			d.getCanvas()[drawingCoord.x][drawingCoord.y] = corner;
		}
		return d;
	}
	function drawArrowLabel(edge, gridToDrawingCoord, baseDrawing) {
		const d = new DrawingEngine();
		const [baseX, baseY] = baseDrawing.getDrawingSize();
		d.increaseSize(baseX, baseY);
		if (edge.text.length === 0) return d;
		if (edge.labelLine.length >= 2) drawTextOnLine(d, edge.labelLine.map((coord) => gridToDrawingCoord(coord)), edge.text);
		return d;
	}
	function drawTextOnLine(drawing, line, label) {
		if (line.length < 2) return;
		const minX = Math.min(line[0].x, line[1].x);
		const maxX = Math.max(line[0].x, line[1].x);
		const minY = Math.min(line[0].y, line[1].y);
		const maxY = Math.max(line[0].y, line[1].y);
		const middleX = minX + Math.floor((maxX - minX) / 2);
		const middleY = minY + Math.floor((maxY - minY) / 2);
		const startLabelCoord = new common_1.DrawingCoord(middleX - Math.floor(label.length / 2), middleY);
		drawing.drawText(startLabelCoord, label);
	}
	function mergeJunctions(c1, c2) {
		const junctionMap = {
			"─": {
				"│": "┼",
				"┌": "┬",
				"┐": "┬",
				"└": "┴",
				"┘": "┴",
				"├": "┼",
				"┤": "┼",
				"┬": "┬",
				"┴": "┴"
			},
			"│": {
				"─": "┼",
				"┌": "├",
				"┐": "┤",
				"└": "├",
				"┘": "┤",
				"├": "├",
				"┤": "┤",
				"┬": "┼",
				"┴": "┼"
			},
			"┌": {
				"─": "┬",
				"│": "├",
				"┐": "┬",
				"└": "├",
				"┘": "┼",
				"├": "├",
				"┤": "┼",
				"┬": "┬",
				"┴": "┼"
			},
			"┐": {
				"─": "┬",
				"│": "┤",
				"┌": "┬",
				"└": "┼",
				"┘": "┤",
				"├": "┼",
				"┤": "┤",
				"┬": "┬",
				"┴": "┼"
			},
			"└": {
				"─": "┴",
				"│": "├",
				"┌": "├",
				"┐": "┼",
				"┘": "┴",
				"├": "├",
				"┤": "┼",
				"┬": "┼",
				"┴": "┴"
			},
			"┘": {
				"─": "┴",
				"│": "┤",
				"┌": "┼",
				"┐": "┤",
				"└": "┴",
				"├": "┼",
				"┤": "┤",
				"┬": "┼",
				"┴": "┴"
			},
			"├": {
				"─": "┼",
				"│": "├",
				"┌": "├",
				"┐": "┼",
				"└": "├",
				"┘": "┼",
				"┤": "┼",
				"┬": "┼",
				"┴": "┼"
			},
			"┤": {
				"─": "┼",
				"│": "┤",
				"┌": "┼",
				"┐": "┤",
				"└": "┼",
				"┘": "┤",
				"├": "┼",
				"┬": "┼",
				"┴": "┼"
			},
			"┬": {
				"─": "┬",
				"│": "┼",
				"┌": "┬",
				"┐": "┬",
				"└": "┼",
				"┘": "┼",
				"├": "┼",
				"┤": "┼",
				"┴": "┼"
			},
			"┴": {
				"─": "┴",
				"│": "┼",
				"┌": "┼",
				"┐": "┼",
				"└": "┴",
				"┘": "┴",
				"├": "┼",
				"┤": "┼",
				"┬": "┼"
			}
		};
		if (junctionMap[c1] && junctionMap[c1][c2]) return junctionMap[c1][c2];
		return c1;
	}
	function isJunctionChar(c) {
		return junctionChars.includes(c);
	}
	function mergeDrawings(baseDrawing, mergeCoord, ...drawings) {
		let [maxX, maxY] = baseDrawing.getDrawingSize();
		for (const d of drawings) {
			const [dX, dY] = d.getDrawingSize();
			maxX = (0, common_1.max)(maxX, dX + mergeCoord.x);
			maxY = (0, common_1.max)(maxY, dY + mergeCoord.y);
		}
		const mergedDrawing = new DrawingEngine(maxX, maxY);
		const baseCanvas = baseDrawing.getCanvas();
		const mergedCanvas = mergedDrawing.getCanvas();
		for (let x = 0; x <= maxX; x++) for (let y = 0; y <= maxY; y++) if (x < baseCanvas.length && y < baseCanvas[0].length) mergedCanvas[x][y] = baseCanvas[x][y];
		for (const d of drawings) {
			const dCanvas = d.getCanvas();
			for (let x = 0; x < dCanvas.length; x++) for (let y = 0; y < dCanvas[0].length; y++) {
				const c = dCanvas[x][y];
				if (c !== " ") {
					const mergeX = x + mergeCoord.x;
					const mergeY = y + mergeCoord.y;
					if (mergeX < mergedCanvas.length && mergeY < mergedCanvas[0].length) {
						const currentChar = mergedCanvas[mergeX][mergeY];
						if (!common_1.useAscii && isJunctionChar(c) && isJunctionChar(currentChar)) mergedCanvas[mergeX][mergeY] = mergeJunctions(currentChar, c);
						else mergedCanvas[mergeX][mergeY] = c;
					}
				}
			}
		}
		return mergedDrawing;
	}
	function wrapTextInColor(text, color, styleType) {
		if (!color) return text;
		if (styleType === "html") return `<span style='color: ${color}'>${text}</span>`;
		else if (styleType === "cli") {
			console.warn("CLI color styling not implemented in TypeScript version");
			return text;
		} else {
			console.warn(`Unknown style type ${styleType}`);
			return text;
		}
	}
	function copyCanvas(toBeCopied) {
		const [x, y] = toBeCopied.getDrawingSize();
		const newDrawing = new DrawingEngine(x, y);
		const sourceCanvas = toBeCopied.getCanvas();
		const newCanvas = newDrawing.getCanvas();
		for (let i = 0; i < sourceCanvas.length; i++) for (let j = 0; j < sourceCanvas[i].length; j++) newCanvas[i][j] = sourceCanvas[i][j];
		return newDrawing;
	}
}));
// node_modules/mermaid-ascii/dist/types/graph.js
var require_graph = /* @__PURE__ */ __commonJSMin(((exports) => {
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.GraphImpl = exports.Graph = exports.EdgeImpl = exports.NodeImpl = void 0;
	exports.createNode = createNode;
	exports.createEdge = createEdge;
	exports.createGraph = createGraph;
	const common_1 = require_common();
	const direction_1 = require_direction();
	const pathfinding_1 = require_pathfinding();
	const drawing_1 = require_drawing$1();
	var NodeImpl = class {
		name;
		drawing;
		drawingCoord;
		gridCoord;
		drawn = false;
		index;
		styleClassName;
		styleClass;
		constructor(name, index, styleClassName = "", styleClass) {
			this.name = name;
			this.index = index;
			this.styleClassName = styleClassName;
			this.styleClass = styleClass || {
				name: "",
				styles: /* @__PURE__ */ new Map()
			};
		}
		toString() {
			return this.name;
		}
		setCoord(c) {
			this.drawingCoord = c;
		}
		setDrawing(g) {
			const columnWidths = [];
			const rowHeights = [];
			for (let i = 0; i < 100; i++) {
				columnWidths[i] = g.columnWidth.get(i) || 0;
				rowHeights[i] = g.rowHeight.get(i) || 0;
			}
			const d = (0, drawing_1.drawBox)(this, columnWidths, rowHeights);
			this.drawing = d;
			return d;
		}
	};
	exports.NodeImpl = NodeImpl;
	var EdgeImpl = class {
		from;
		to;
		text;
		path = [];
		labelLine = [];
		startDir;
		endDir;
		constructor(from, to, text = "") {
			this.from = from;
			this.to = to;
			this.text = text;
		}
		determinePath(g) {
			if (!this.from.gridCoord || !this.to.gridCoord) return;
			let preferredPath = [];
			let alternativePath = [];
			const isSelfReference = this.from === this.to;
			if (isSelfReference) console.debug(`Self-reference edge from ${this.from.name} to ${this.to.name}`);
			const [preferredDir, preferredOppositeDir, alternativeDir, alternativeOppositeDir] = (0, direction_1.determineStartAndEndDir)(this.from.gridCoord, this.to.gridCoord, isSelfReference);
			if (isSelfReference) console.debug(`Directions: preferred=${preferredDir.x},${preferredDir.y} -> ${preferredOppositeDir.x},${preferredOppositeDir.y}, alt=${alternativeDir.x},${alternativeDir.y} -> ${alternativeOppositeDir.x},${alternativeOppositeDir.y}`);
			const from = this.from.gridCoord.direction(preferredDir);
			const to = this.to.gridCoord.direction(preferredOppositeDir);
			if (isSelfReference) console.debug(`Path from ${from.x},${from.y} to ${to.x},${to.y}`);
			try {
				preferredPath = (0, pathfinding_1.getPath)(from, to, (coord) => g.isFreeInGrid(coord));
				preferredPath = (0, pathfinding_1.mergePath)(preferredPath);
				if (isSelfReference) console.debug(`Preferred path: ${preferredPath.map((p) => `${p.x},${p.y}`).join(" -> ")}`);
			} catch (err) {
				console.error(`Error getting path from ${from} to ${to}: ${err}`);
				this.startDir = alternativeDir;
				this.endDir = alternativeOppositeDir;
				this.path = alternativePath;
				return;
			}
			const altFrom = this.from.gridCoord.direction(alternativeDir);
			const altTo = this.to.gridCoord.direction(alternativeOppositeDir);
			try {
				alternativePath = (0, pathfinding_1.getPath)(altFrom, altTo, (coord) => g.isFreeInGrid(coord));
				alternativePath = (0, pathfinding_1.mergePath)(alternativePath);
			} catch (err) {
				console.error(`Error getting path from ${altFrom} to ${altTo}: ${err}`);
				this.startDir = preferredDir;
				this.endDir = preferredOppositeDir;
				this.path = preferredPath;
				return;
			}
			if (preferredPath.length <= alternativePath.length) {
				this.startDir = preferredDir;
				this.endDir = preferredOppositeDir;
				this.path = preferredPath;
			} else {
				this.startDir = alternativeDir;
				this.endDir = alternativeOppositeDir;
				this.path = alternativePath;
			}
		}
		determineLabelLine(g) {
			const lenLabel = this.text.length;
			if (lenLabel === 0) return;
			let prevStep = this.path[0];
			let largestLineSize = 0;
			let largestLine = [prevStep, this.path[1]];
			for (let i = 1; i < this.path.length; i++) {
				const step = this.path[i];
				const line = [prevStep, step];
				const lineWidth = g.calculateLineWidth(line);
				if (lineWidth >= lenLabel) {
					largestLine = line;
					break;
				} else if (lineWidth > largestLineSize) {
					largestLineSize = lineWidth;
					largestLine = line;
				}
				prevStep = step;
			}
			const maxX = Math.max(largestLine[0].x, largestLine[1].x);
			const minX = Math.min(largestLine[0].x, largestLine[1].x);
			const middleX = minX + Math.floor((maxX - minX) / 2);
			const currentWidth = g.columnWidth.get(middleX) || 0;
			g.columnWidth.set(middleX, (0, common_1.max)(currentWidth, lenLabel + 2));
			this.labelLine = largestLine;
		}
	};
	exports.EdgeImpl = EdgeImpl;
	function createNode(name, index, styleClassName = "") {
		return new NodeImpl(name, index, styleClassName);
	}
	function createEdge(from, to, text = "") {
		return new EdgeImpl(from, to, text);
	}
	function createGraph() {
		return new GraphImpl();
	}
	exports.Graph = Object.assign(createGraph, { makeGraph: (data) => GraphImpl.makeGraph(data) });
	var GraphImpl = class GraphImpl {
		nodes = [];
		edges = [];
		drawing;
		grid = /* @__PURE__ */ new Map();
		columnWidth = /* @__PURE__ */ new Map();
		rowHeight = /* @__PURE__ */ new Map();
		styleClasses = /* @__PURE__ */ new Map();
		styleType = "";
		constructor() {
			this.drawing = new drawing_1.DrawingEngine(0, 0);
		}
		static makeGraph(data) {
			const g = new GraphImpl();
			let index = 0;
			for (const [nodeName, children] of Array.from(data.entries())) {
				let parentNode = g.getNode(nodeName);
				if (!parentNode) {
					parentNode = new NodeImpl(nodeName, index, "");
					g.appendNode(parentNode);
					index++;
				}
				for (const textEdge of children) {
					let childNode = g.getNode(textEdge.child.name);
					if (!childNode) {
						childNode = new NodeImpl(textEdge.child.name, index, textEdge.child.styleClass);
						parentNode.styleClassName = textEdge.parent.styleClass;
						g.appendNode(childNode);
						index++;
					}
					const e = new EdgeImpl(parentNode, childNode, textEdge.label);
					g.edges.push(e);
				}
			}
			return g;
		}
		setStyleClasses(properties) {
			this.styleClasses = properties.styleClasses;
			this.styleType = properties.styleType;
			for (const n of this.nodes) if (n.styleClassName) {
				const styleClass = this.styleClasses.get(n.styleClassName);
				if (styleClass) n.styleClass = styleClass;
			}
		}
		createMapping() {
			const highestPositionPerLevel = new Array(100).fill(0);
			const nodesFound = /* @__PURE__ */ new Set();
			const rootNodes = [];
			for (const n of this.nodes) {
				if (!nodesFound.has(n.name)) rootNodes.push(n);
				nodesFound.add(n.name);
				for (const child of this.getChildren(n)) nodesFound.add(child.name);
			}
			for (const n of rootNodes) {
				let mappingCoord;
				if (common_1.graphDirection === "LR") mappingCoord = this.reserveSpotInGrid(this.nodes[n.index], new common_1.GridCoord(0, highestPositionPerLevel[0]));
				else mappingCoord = this.reserveSpotInGrid(this.nodes[n.index], new common_1.GridCoord(highestPositionPerLevel[0], 0));
				this.nodes[n.index].gridCoord = mappingCoord;
				highestPositionPerLevel[0] = highestPositionPerLevel[0] + 4;
			}
			for (const n of this.nodes) {
				if (!n.gridCoord) continue;
				let childLevel;
				if (common_1.graphDirection === "LR") childLevel = n.gridCoord.x + 4;
				else childLevel = n.gridCoord.y + 4;
				let highestPosition = highestPositionPerLevel[childLevel];
				for (const child of this.getChildren(n)) {
					if (child.gridCoord) continue;
					let mappingCoord;
					if (common_1.graphDirection === "LR") mappingCoord = this.reserveSpotInGrid(this.nodes[child.index], new common_1.GridCoord(childLevel, highestPosition));
					else mappingCoord = this.reserveSpotInGrid(this.nodes[child.index], new common_1.GridCoord(highestPosition, childLevel));
					this.nodes[child.index].gridCoord = mappingCoord;
					highestPositionPerLevel[childLevel] = highestPosition + 4;
				}
			}
			for (const n of this.nodes) this.setColumnWidth(n);
			for (const e of this.edges) {
				e.determinePath(this);
				this.increaseGridSizeForPath(e.path);
				e.determineLabelLine(this);
			}
			for (const n of this.nodes) if (n.gridCoord) {
				const dc = this.gridToDrawingCoord(n.gridCoord);
				this.nodes[n.index].setCoord(dc);
				this.nodes[n.index].setDrawing(this);
			}
			this.setDrawingSizeToGridConstraints();
		}
		draw() {
			for (const node of this.nodes) if (!node.drawn) this.drawNode(node);
			const lineDrawings = [];
			const cornerDrawings = [];
			const arrowHeadDrawings = [];
			const boxStartDrawings = [];
			const labelDrawings = [];
			for (const edge of this.edges) {
				const [line, boxStart, arrowHead, corners, label] = this.drawEdge(edge);
				lineDrawings.push(line);
				cornerDrawings.push(corners);
				arrowHeadDrawings.push(arrowHead);
				boxStartDrawings.push(boxStart);
				labelDrawings.push(label);
			}
			this.drawing = (0, drawing_1.mergeDrawings)(this.drawing, new common_1.DrawingCoord(0, 0), ...lineDrawings);
			this.drawing = (0, drawing_1.mergeDrawings)(this.drawing, new common_1.DrawingCoord(0, 0), ...cornerDrawings);
			this.drawing = (0, drawing_1.mergeDrawings)(this.drawing, new common_1.DrawingCoord(0, 0), ...arrowHeadDrawings);
			this.drawing = (0, drawing_1.mergeDrawings)(this.drawing, new common_1.DrawingCoord(0, 0), ...boxStartDrawings);
			this.drawing = (0, drawing_1.mergeDrawings)(this.drawing, new common_1.DrawingCoord(0, 0), ...labelDrawings);
			return this.drawing;
		}
		getNode(nodeName) {
			for (const n of this.nodes) if (n.name === nodeName) return n;
			return null;
		}
		appendNode(n) {
			this.nodes.push(n);
		}
		getEdgesFromNode(n) {
			const edges = [];
			for (const edge of this.edges) if (edge.from.name === n.name) edges.push(edge);
			return edges;
		}
		getChildren(n) {
			const edges = this.getEdgesFromNode(n);
			const children = [];
			for (const edge of edges) if (edge.from.name === n.name) children.push(edge.to);
			return children;
		}
		gridToDrawingCoord(c, dir) {
			let x = 0;
			let y = 0;
			let target;
			if (!dir) target = c;
			else target = new common_1.GridCoord(c.x + dir.x, c.y + dir.y);
			for (let column = 0; column < target.x; column++) x += this.columnWidth.get(column) || 0;
			for (let row = 0; row < target.y; row++) y += this.rowHeight.get(row) || 0;
			const columnWidth = this.columnWidth.get(target.x) || 0;
			const rowHeight = this.rowHeight.get(target.y) || 0;
			return new common_1.DrawingCoord(x + Math.floor(columnWidth / 2), y + Math.floor(rowHeight / 2));
		}
		lineToDrawing(line) {
			const dc = [];
			for (const c of line) dc.push(this.gridToDrawingCoord(c));
			return dc;
		}
		setColumnWidth(n) {
			if (!n.gridCoord) return;
			const colsToBePlaced = [
				1,
				2 * common_1.BOX_BORDER_PADDING + n.name.length,
				1
			];
			const rowsToBePlaced = [
				1,
				1 + 2 * common_1.BOX_BORDER_PADDING,
				1
			];
			for (let idx = 0; idx < colsToBePlaced.length; idx++) {
				const col = colsToBePlaced[idx];
				const xCoord = n.gridCoord.x + idx;
				const currentWidth = this.columnWidth.get(xCoord) || 0;
				this.columnWidth.set(xCoord, (0, common_1.max)(currentWidth, col));
			}
			for (let idx = 0; idx < rowsToBePlaced.length; idx++) {
				const row = rowsToBePlaced[idx];
				const yCoord = n.gridCoord.y + idx;
				const currentHeight = this.rowHeight.get(yCoord) || 0;
				this.rowHeight.set(yCoord, (0, common_1.max)(currentHeight, row));
			}
			if (n.gridCoord.x > 0) this.columnWidth.set(n.gridCoord.x - 1, common_1.PADDING_BETWEEN_X);
			if (n.gridCoord.y > 0) this.rowHeight.set(n.gridCoord.y - 1, common_1.PADDING_BETWEEN_Y);
		}
		increaseGridSizeForPath(path) {
			for (const c of path) {
				if (!this.columnWidth.has(c.x)) this.columnWidth.set(c.x, Math.floor(common_1.PADDING_BETWEEN_X / 2));
				if (!this.rowHeight.has(c.y)) this.rowHeight.set(c.y, Math.floor(common_1.PADDING_BETWEEN_Y / 2));
			}
		}
		reserveSpotInGrid(n, requestedCoord) {
			const key = `${requestedCoord.x},${requestedCoord.y}`;
			if (this.grid.has(key)) {
				if (common_1.graphDirection === "LR") return this.reserveSpotInGrid(n, new common_1.GridCoord(requestedCoord.x, requestedCoord.y + 4));
				else return this.reserveSpotInGrid(n, new common_1.GridCoord(requestedCoord.x + 4, requestedCoord.y));
			}
			for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) {
				const reservedCoord = new common_1.GridCoord(requestedCoord.x + x, requestedCoord.y + y);
				const reservedKey = `${reservedCoord.x},${reservedCoord.y}`;
				this.grid.set(reservedKey, n);
			}
			n.gridCoord = requestedCoord;
			return requestedCoord;
		}
		setDrawingSizeToGridConstraints() {
			let maxX = 0;
			let maxY = 0;
			for (const w of Array.from(this.columnWidth.values())) maxX += w;
			for (const h of Array.from(this.rowHeight.values())) maxY += h;
			if (this.drawing) this.drawing.increaseSize(maxX - 1, maxY - 1);
		}
		drawNode(n) {
			if (!n.drawingCoord || !n.drawing) return;
			this.drawing = (0, drawing_1.mergeDrawings)(this.drawing, n.drawingCoord, n.drawing);
			n.drawn = true;
		}
		drawEdge(e) {
			if (!e.startDir || !e.endDir || !e.from.gridCoord || !e.to.gridCoord) {
				const empty = new drawing_1.DrawingEngine(0, 0);
				return [
					empty,
					empty,
					empty,
					empty,
					empty
				];
			}
			const from = e.from.gridCoord.direction(e.startDir);
			const to = e.to.gridCoord.direction(e.endDir);
			return (0, drawing_1.drawEdge)(from, to, e, (coord, dir) => this.gridToDrawingCoord(coord, dir), this.drawing);
		}
		calculateLineWidth(line) {
			let totalSize = 0;
			for (const c of line) totalSize += this.columnWidth.get(c.x) || 0;
			return totalSize;
		}
		isFreeInGrid(c) {
			if (c.x < 0 || c.y < 0) return false;
			const key = `${c.x},${c.y}`;
			return !this.grid.has(key);
		}
	};
	exports.GraphImpl = GraphImpl;
}));
// node_modules/mermaid-ascii/dist/types/drawing.js
var require_drawing = /* @__PURE__ */ __commonJSMin(((exports) => {
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.DrawingCanvas = exports.JUNCTION_CHARS = void 0;
	exports.wrapTextInColor = wrapTextInColor;
	const common_1 = require_common();
	const direction_1 = require_direction();
	exports.JUNCTION_CHARS = [
		"─",
		"│",
		"┌",
		"┐",
		"└",
		"┘",
		"├",
		"┤",
		"┬",
		"┴",
		"┼",
		"╴",
		"╵",
		"╶",
		"╷"
	];
	exports.DrawingCanvas = class DrawingCanvas {
		canvas;
		constructor(width, height) {
			this.canvas = this.makeDrawing(width, height);
		}
		makeDrawing(x, y) {
			const drawing = [];
			for (let i = 0; i <= x; i++) {
				drawing[i] = [];
				for (let j = 0; j <= y; j++) drawing[i][j] = " ";
			}
			return drawing;
		}
		getCanvas() {
			return this.canvas;
		}
		drawText(start, text) {
			this.increaseSize(start.x + text.length, start.y);
			for (let x = 0; x < text.length; x++) this.canvas[x + start.x][start.y] = text[x];
		}
		drawLine(from, to, offsetFrom = 0, offsetTo = 0) {
			const direction = (0, direction_1.determineDirection)(from, to);
			const drawnCoords = [];
			if (!common_1.useAscii) this.drawUnicodeLine(from, to, direction, offsetFrom, offsetTo, drawnCoords);
			else this.drawAsciiLine(from, to, direction, offsetFrom, offsetTo, drawnCoords);
			return drawnCoords;
		}
		drawUnicodeLine(from, to, direction, offsetFrom, offsetTo, drawnCoords) {
			if (direction.equals(direction_1.Up)) for (let y = from.y - offsetFrom; y >= to.y - offsetTo; y--) {
				drawnCoords.push(new common_1.DrawingCoord(from.x, y));
				this.canvas[from.x][y] = "│";
			}
			else if (direction.equals(direction_1.Down)) for (let y = from.y + offsetFrom; y <= to.y + offsetTo; y++) {
				drawnCoords.push(new common_1.DrawingCoord(from.x, y));
				this.canvas[from.x][y] = "│";
			}
			else if (direction.equals(direction_1.Left)) for (let x = from.x - offsetFrom; x >= to.x - offsetTo; x--) {
				drawnCoords.push(new common_1.DrawingCoord(x, from.y));
				this.canvas[x][from.y] = "─";
			}
			else if (direction.equals(direction_1.Right)) for (let x = from.x + offsetFrom; x <= to.x + offsetTo; x++) {
				drawnCoords.push(new common_1.DrawingCoord(x, from.y));
				this.canvas[x][from.y] = "─";
			}
			else if (direction.equals(direction_1.UpperLeft)) {
				let x = from.x;
				let y = from.y - offsetFrom;
				while (x >= to.x - offsetTo && y >= to.y - offsetTo) {
					drawnCoords.push(new common_1.DrawingCoord(x, y));
					this.canvas[x][y] = "╲";
					x--;
					y--;
				}
			} else if (direction.equals(direction_1.UpperRight)) {
				let x = from.x;
				let y = from.y - offsetFrom;
				while (x <= to.x + offsetTo && y >= to.y - offsetTo) {
					drawnCoords.push(new common_1.DrawingCoord(x, y));
					this.canvas[x][y] = "╱";
					x++;
					y--;
				}
			} else if (direction.equals(direction_1.LowerLeft)) {
				let x = from.x;
				let y = from.y + offsetFrom;
				while (x >= to.x - offsetTo && y <= to.y + offsetTo) {
					drawnCoords.push(new common_1.DrawingCoord(x, y));
					this.canvas[x][y] = "╱";
					x--;
					y++;
				}
			} else if (direction.equals(direction_1.LowerRight)) {
				let x = from.x;
				let y = from.y + offsetFrom;
				while (x <= to.x + offsetTo && y <= to.y + offsetTo) {
					drawnCoords.push(new common_1.DrawingCoord(x, y));
					this.canvas[x][y] = "╲";
					x++;
					y++;
				}
			}
		}
		drawAsciiLine(from, to, direction, offsetFrom, offsetTo, drawnCoords) {
			if (direction.equals(direction_1.Up)) for (let y = from.y - offsetFrom; y >= to.y - offsetTo; y--) {
				drawnCoords.push(new common_1.DrawingCoord(from.x, y));
				this.canvas[from.x][y] = "|";
			}
			else if (direction.equals(direction_1.Down)) for (let y = from.y + offsetFrom; y <= to.y + offsetTo; y++) {
				drawnCoords.push(new common_1.DrawingCoord(from.x, y));
				this.canvas[from.x][y] = "|";
			}
			else if (direction.equals(direction_1.Left)) for (let x = from.x - offsetFrom; x >= to.x - offsetTo; x--) {
				drawnCoords.push(new common_1.DrawingCoord(x, from.y));
				this.canvas[x][from.y] = "-";
			}
			else if (direction.equals(direction_1.Right)) for (let x = from.x + offsetFrom; x <= to.x + offsetTo; x++) {
				drawnCoords.push(new common_1.DrawingCoord(x, from.y));
				this.canvas[x][from.y] = "-";
			}
			else if (direction.equals(direction_1.UpperLeft)) {
				let x = from.x;
				let y = from.y - offsetFrom;
				while (x >= to.x - offsetTo && y >= to.y - offsetTo) {
					drawnCoords.push(new common_1.DrawingCoord(x, y));
					this.canvas[x][y] = "\\";
					x--;
					y--;
				}
			} else if (direction.equals(direction_1.UpperRight)) {
				let x = from.x;
				let y = from.y - offsetFrom;
				while (x <= to.x + offsetTo && y >= to.y - offsetTo) {
					drawnCoords.push(new common_1.DrawingCoord(x, y));
					this.canvas[x][y] = "/";
					x++;
					y--;
				}
			} else if (direction.equals(direction_1.LowerLeft)) {
				let x = from.x;
				let y = from.y + offsetFrom;
				while (x >= to.x - offsetTo && y <= to.y + offsetTo) {
					drawnCoords.push(new common_1.DrawingCoord(x, y));
					this.canvas[x][y] = "/";
					x--;
					y++;
				}
			} else if (direction.equals(direction_1.LowerRight)) {
				let x = from.x;
				let y = from.y + offsetFrom;
				while (x <= to.x + offsetTo && y <= to.y + offsetTo) {
					drawnCoords.push(new common_1.DrawingCoord(x, y));
					this.canvas[x][y] = "\\";
					x++;
					y++;
				}
			}
		}
		increaseSize(x, y) {
			const [currSizeX, currSizeY] = this.getDrawingSize();
			const newDrawing = this.makeDrawing((0, common_1.max)(x, currSizeX), (0, common_1.max)(y, currSizeY));
			for (let i = 0; i < this.canvas.length; i++) for (let j = 0; j < this.canvas[i].length; j++) newDrawing[i][j] = this.canvas[i][j];
			this.canvas = newDrawing;
		}
		getDrawingSize() {
			return [this.canvas.length - 1, this.canvas[0].length - 1];
		}
		static copyCanvas(toBeCopied) {
			const [x, y] = DrawingCanvas.getStaticDrawingSize(toBeCopied);
			return new DrawingCanvas(x, y);
		}
		static getStaticDrawingSize(d) {
			return [d.length - 1, d[0].length - 1];
		}
		static mergeJunctions(c1, c2) {
			const junctionMap = {
				"─": {
					"│": "┼",
					"┌": "┬",
					"┐": "┬",
					"└": "┴",
					"┘": "┴",
					"├": "┼",
					"┤": "┼",
					"┬": "┬",
					"┴": "┴"
				},
				"│": {
					"─": "┼",
					"┌": "├",
					"┐": "┤",
					"└": "├",
					"┘": "┤",
					"├": "├",
					"┤": "┤",
					"┬": "┼",
					"┴": "┼"
				},
				"┌": {
					"─": "┬",
					"│": "├",
					"┐": "┬",
					"└": "├",
					"┘": "┼",
					"├": "├",
					"┤": "┼",
					"┬": "┬",
					"┴": "┼"
				},
				"┐": {
					"─": "┬",
					"│": "┤",
					"┌": "┬",
					"└": "┼",
					"┘": "┤",
					"├": "┼",
					"┤": "┤",
					"┬": "┬",
					"┴": "┼"
				},
				"└": {
					"─": "┴",
					"│": "├",
					"┌": "├",
					"┐": "┼",
					"┘": "┴",
					"├": "├",
					"┤": "┼",
					"┬": "┼",
					"┴": "┴"
				},
				"┘": {
					"─": "┴",
					"│": "┤",
					"┌": "┼",
					"┐": "┤",
					"└": "┴",
					"├": "┼",
					"┤": "┤",
					"┬": "┼",
					"┴": "┴"
				},
				"├": {
					"─": "┼",
					"│": "├",
					"┌": "├",
					"┐": "┼",
					"└": "├",
					"┘": "┼",
					"┤": "┼",
					"┬": "┼",
					"┴": "┼"
				},
				"┤": {
					"─": "┼",
					"│": "┤",
					"┌": "┼",
					"┐": "┤",
					"└": "┼",
					"┘": "┤",
					"├": "┼",
					"┬": "┼",
					"┴": "┼"
				},
				"┬": {
					"─": "┬",
					"│": "┼",
					"┌": "┬",
					"┐": "┬",
					"└": "┼",
					"┘": "┼",
					"├": "┼",
					"┤": "┼",
					"┴": "┼"
				},
				"┴": {
					"─": "┴",
					"│": "┼",
					"┌": "┼",
					"┐": "┼",
					"└": "┴",
					"┘": "┴",
					"├": "┼",
					"┤": "┼",
					"┬": "┼"
				}
			};
			if (junctionMap[c1] && junctionMap[c1][c2]) return junctionMap[c1][c2];
			return c1;
		}
		static isJunctionChar(c) {
			return exports.JUNCTION_CHARS.includes(c);
		}
		static mergeDrawings(baseDrawing, mergeCoord, ...drawings) {
			let [maxX, maxY] = DrawingCanvas.getStaticDrawingSize(baseDrawing);
			for (const d of drawings) {
				const [dX, dY] = DrawingCanvas.getStaticDrawingSize(d);
				maxX = (0, common_1.max)(maxX, dX + mergeCoord.x);
				maxY = (0, common_1.max)(maxY, dY + mergeCoord.y);
			}
			const mergedDrawing = new DrawingCanvas(maxX, maxY).getCanvas();
			for (let x = 0; x <= maxX; x++) for (let y = 0; y <= maxY; y++) if (x < baseDrawing.length && y < baseDrawing[0].length) mergedDrawing[x][y] = baseDrawing[x][y];
			for (const d of drawings) for (let x = 0; x < d.length; x++) for (let y = 0; y < d[0].length; y++) {
				const c = d[x][y];
				if (c !== " ") {
					const currentChar = mergedDrawing[x + mergeCoord.x][y + mergeCoord.y];
					if (!common_1.useAscii && DrawingCanvas.isJunctionChar(c) && DrawingCanvas.isJunctionChar(currentChar)) mergedDrawing[x + mergeCoord.x][y + mergeCoord.y] = DrawingCanvas.mergeJunctions(currentChar, c);
					else mergedDrawing[x + mergeCoord.x][y + mergeCoord.y] = c;
				}
			}
			return mergedDrawing;
		}
		static drawingToString(d) {
			const [maxX, maxY] = DrawingCanvas.getStaticDrawingSize(d);
			let result = "";
			for (let y = 0; y <= maxY; y++) {
				for (let x = 0; x <= maxX; x++) result += d[x][y];
				if (y !== maxY) result += "\n";
			}
			return result;
		}
	};
	function wrapTextInColor(text, color, styleType) {
		if (!color) return text;
		if (styleType === "html") return `<span style='color: ${color}'>${text}</span>`;
		else if (styleType === "cli") {
			console.warn("CLI color styling not implemented in TypeScript version");
			return text;
		} else {
			console.warn(`Unknown style type ${styleType}`);
			return text;
		}
	}
}));
// node_modules/mermaid-ascii/dist/types/index.js
var require_types = /* @__PURE__ */ __commonJSMin(((exports) => {
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.Graph = exports.Edge = exports.Node = exports.wrapTextInColor = exports.DrawingCanvas = exports.JUNCTION_CHARS = exports.determineStartAndEndDir = exports.selfReferenceDirection = exports.determineDirection = exports.Middle = exports.LowerLeft = exports.LowerRight = exports.UpperLeft = exports.UpperRight = exports.Right = exports.Left = exports.Down = exports.Up = exports.Direction = exports.DrawingCoord = exports.GridCoord = exports.ceilDiv = exports.abs = exports.max = exports.min = exports.setUseAscii = exports.setGraphDirection = exports.useAscii = exports.graphDirection = exports.PADDING_BETWEEN_Y = exports.PADDING_BETWEEN_X = exports.BOX_BORDER_PADDING = void 0;
	var common_1 = require_common();
	Object.defineProperty(exports, "BOX_BORDER_PADDING", {
		enumerable: true,
		get: function() {
			return common_1.BOX_BORDER_PADDING;
		}
	});
	Object.defineProperty(exports, "PADDING_BETWEEN_X", {
		enumerable: true,
		get: function() {
			return common_1.PADDING_BETWEEN_X;
		}
	});
	Object.defineProperty(exports, "PADDING_BETWEEN_Y", {
		enumerable: true,
		get: function() {
			return common_1.PADDING_BETWEEN_Y;
		}
	});
	Object.defineProperty(exports, "graphDirection", {
		enumerable: true,
		get: function() {
			return common_1.graphDirection;
		}
	});
	Object.defineProperty(exports, "useAscii", {
		enumerable: true,
		get: function() {
			return common_1.useAscii;
		}
	});
	Object.defineProperty(exports, "setGraphDirection", {
		enumerable: true,
		get: function() {
			return common_1.setGraphDirection;
		}
	});
	Object.defineProperty(exports, "setUseAscii", {
		enumerable: true,
		get: function() {
			return common_1.setUseAscii;
		}
	});
	Object.defineProperty(exports, "min", {
		enumerable: true,
		get: function() {
			return common_1.min;
		}
	});
	Object.defineProperty(exports, "max", {
		enumerable: true,
		get: function() {
			return common_1.max;
		}
	});
	Object.defineProperty(exports, "abs", {
		enumerable: true,
		get: function() {
			return common_1.abs;
		}
	});
	Object.defineProperty(exports, "ceilDiv", {
		enumerable: true,
		get: function() {
			return common_1.ceilDiv;
		}
	});
	Object.defineProperty(exports, "GridCoord", {
		enumerable: true,
		get: function() {
			return common_1.GridCoord;
		}
	});
	Object.defineProperty(exports, "DrawingCoord", {
		enumerable: true,
		get: function() {
			return common_1.DrawingCoord;
		}
	});
	var direction_1 = require_direction();
	Object.defineProperty(exports, "Direction", {
		enumerable: true,
		get: function() {
			return direction_1.Direction;
		}
	});
	Object.defineProperty(exports, "Up", {
		enumerable: true,
		get: function() {
			return direction_1.Up;
		}
	});
	Object.defineProperty(exports, "Down", {
		enumerable: true,
		get: function() {
			return direction_1.Down;
		}
	});
	Object.defineProperty(exports, "Left", {
		enumerable: true,
		get: function() {
			return direction_1.Left;
		}
	});
	Object.defineProperty(exports, "Right", {
		enumerable: true,
		get: function() {
			return direction_1.Right;
		}
	});
	Object.defineProperty(exports, "UpperRight", {
		enumerable: true,
		get: function() {
			return direction_1.UpperRight;
		}
	});
	Object.defineProperty(exports, "UpperLeft", {
		enumerable: true,
		get: function() {
			return direction_1.UpperLeft;
		}
	});
	Object.defineProperty(exports, "LowerRight", {
		enumerable: true,
		get: function() {
			return direction_1.LowerRight;
		}
	});
	Object.defineProperty(exports, "LowerLeft", {
		enumerable: true,
		get: function() {
			return direction_1.LowerLeft;
		}
	});
	Object.defineProperty(exports, "Middle", {
		enumerable: true,
		get: function() {
			return direction_1.Middle;
		}
	});
	Object.defineProperty(exports, "determineDirection", {
		enumerable: true,
		get: function() {
			return direction_1.determineDirection;
		}
	});
	Object.defineProperty(exports, "selfReferenceDirection", {
		enumerable: true,
		get: function() {
			return direction_1.selfReferenceDirection;
		}
	});
	Object.defineProperty(exports, "determineStartAndEndDir", {
		enumerable: true,
		get: function() {
			return direction_1.determineStartAndEndDir;
		}
	});
	var drawing_1 = require_drawing();
	Object.defineProperty(exports, "JUNCTION_CHARS", {
		enumerable: true,
		get: function() {
			return drawing_1.JUNCTION_CHARS;
		}
	});
	Object.defineProperty(exports, "DrawingCanvas", {
		enumerable: true,
		get: function() {
			return drawing_1.DrawingCanvas;
		}
	});
	Object.defineProperty(exports, "wrapTextInColor", {
		enumerable: true,
		get: function() {
			return drawing_1.wrapTextInColor;
		}
	});
	var graph_1 = require_graph();
	Object.defineProperty(exports, "Node", {
		enumerable: true,
		get: function() {
			return graph_1.createNode;
		}
	});
	Object.defineProperty(exports, "Edge", {
		enumerable: true,
		get: function() {
			return graph_1.createEdge;
		}
	});
	Object.defineProperty(exports, "Graph", {
		enumerable: true,
		get: function() {
			return graph_1.Graph;
		}
	});
}));
// node_modules/yaml/browser/dist/nodes/identity.js
var import_dist = (/* @__PURE__ */ __commonJSMin(((exports, module, this$1) => {
	var __createBinding = this$1 && this$1.__createBinding || (Object.create ? (function(o, m, k, k2) {
		if (k2 === void 0) k2 = k;
		var desc = Object.getOwnPropertyDescriptor(m, k);
		if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) desc = {
			enumerable: true,
			get: function() {
				return m[k];
			}
		};
		Object.defineProperty(o, k2, desc);
	}) : (function(o, m, k, k2) {
		if (k2 === void 0) k2 = k;
		o[k2] = m[k];
	}));
	var __exportStar = this$1 && this$1.__exportStar || function(m, exports) {
		for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
	};
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.mergeDrawings = exports.drawEdge = exports.drawBox = exports.DrawingEngine = exports.mermaidFileToMap = void 0;
	exports.mermaidToAscii = mermaidToAscii;
	const parser_1 = require_parser();
	const graph_1 = require_graph();
	const drawing_1 = require_drawing();
	const common_1 = require_common();
	__exportStar(require_types(), exports);
	var parser_2 = require_parser();
	Object.defineProperty(exports, "mermaidFileToMap", {
		enumerable: true,
		get: function() {
			return parser_2.mermaidFileToMap;
		}
	});
	var drawing_2 = require_drawing$1();
	Object.defineProperty(exports, "DrawingEngine", {
		enumerable: true,
		get: function() {
			return drawing_2.DrawingEngine;
		}
	});
	Object.defineProperty(exports, "drawBox", {
		enumerable: true,
		get: function() {
			return drawing_2.drawBox;
		}
	});
	Object.defineProperty(exports, "drawEdge", {
		enumerable: true,
		get: function() {
			return drawing_2.drawEdge;
		}
	});
	Object.defineProperty(exports, "mergeDrawings", {
		enumerable: true,
		get: function() {
			return drawing_2.mergeDrawings;
		}
	});
	function mermaidToAscii(input, options = {}) {
		const { useAscii = false, styleType = "basic" } = options;
		if (useAscii) (0, common_1.setUseAscii)(true);
		try {
			const properties = (0, parser_1.mermaidFileToMap)(input, styleType);
			const graph = graph_1.Graph.makeGraph(properties.data);
			graph.setStyleClasses(properties);
			graph.createMapping();
			const drawingEngine = graph.draw();
			return drawing_1.DrawingCanvas.drawingToString(drawingEngine.getCanvas());
		} catch (error) {
			throw new Error(`Failed to convert Mermaid to ASCII: ${error instanceof Error ? error.message : String(error)}`);
		}
	}
})))();
const ALIAS = Symbol.for("yaml.alias");
const DOC = Symbol.for("yaml.document");
const MAP = Symbol.for("yaml.map");
const PAIR = Symbol.for("yaml.pair");
const SCALAR$1 = Symbol.for("yaml.scalar");
const SEQ = Symbol.for("yaml.seq");
const NODE_TYPE = Symbol.for("yaml.node.type");
const isAlias = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === ALIAS;
const isDocument = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === DOC;
const isMap = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === MAP;
const isPair = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === PAIR;
const isScalar = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SCALAR$1;
const isSeq = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SEQ;
function isCollection(node) {
	if (node && typeof node === "object") switch (node[NODE_TYPE]) {
		case MAP:
		case SEQ: return true;
	}
	return false;
}
function isNode(node) {
	if (node && typeof node === "object") switch (node[NODE_TYPE]) {
		case ALIAS:
		case MAP:
		case SCALAR$1:
		case SEQ: return true;
	}
	return false;
}
const hasAnchor = (node) => (isScalar(node) || isCollection(node)) && !!node.anchor;
// node_modules/yaml/browser/dist/visit.js
const BREAK$1 = Symbol("break visit");
const SKIP$1 = Symbol("skip children");
const REMOVE$1 = Symbol("remove node");
/**
* Apply a visitor to an AST node or document.
*
* Walks through the tree (depth-first) starting from `node`, calling a
* `visitor` function with three arguments:
*   - `key`: For sequence values and map `Pair`, the node's index in the
*     collection. Within a `Pair`, `'key'` or `'value'`, correspondingly.
*     `null` for the root node.
*   - `node`: The current node.
*   - `path`: The ancestry of the current node.
*
* The return value of the visitor may be used to control the traversal:
*   - `undefined` (default): Do nothing and continue
*   - `visit.SKIP`: Do not visit the children of this node, continue with next
*     sibling
*   - `visit.BREAK`: Terminate traversal completely
*   - `visit.REMOVE`: Remove the current node, then continue with the next one
*   - `Node`: Replace the current node, then continue by visiting it
*   - `number`: While iterating the items of a sequence or map, set the index
*     of the next step. This is useful especially if the index of the current
*     node has changed.
*
* If `visitor` is a single function, it will be called with all values
* encountered in the tree, including e.g. `null` values. Alternatively,
* separate visitor functions may be defined for each `Map`, `Pair`, `Seq`,
* `Alias` and `Scalar` node. To define the same visitor function for more than
* one node type, use the `Collection` (map and seq), `Value` (map, seq & scalar)
* and `Node` (alias, map, seq & scalar) targets. Of all these, only the most
* specific defined one will be used for each node.
*/
function visit$1(node, visitor) {
	const visitor_ = initVisitor(visitor);
	if (isDocument(node)) {
		if (visit_(null, node.contents, visitor_, Object.freeze([node])) === REMOVE$1) node.contents = null;
	} else visit_(null, node, visitor_, Object.freeze([]));
}
/** Terminate visit traversal completely */
visit$1.BREAK = BREAK$1;
/** Do not visit the children of the current node */
visit$1.SKIP = SKIP$1;
/** Remove the current node */
visit$1.REMOVE = REMOVE$1;
function visit_(key, node, visitor, path) {
	const ctrl = callVisitor(key, node, visitor, path);
	if (isNode(ctrl) || isPair(ctrl)) {
		replaceNode(key, path, ctrl);
		return visit_(key, ctrl, visitor, path);
	}
	if (typeof ctrl !== "symbol") {
		if (isCollection(node)) {
			path = Object.freeze(path.concat(node));
			for (let i = 0; i < node.items.length; ++i) {
				const ci = visit_(i, node.items[i], visitor, path);
				if (typeof ci === "number") i = ci - 1;
				else if (ci === BREAK$1) return BREAK$1;
				else if (ci === REMOVE$1) {
					node.items.splice(i, 1);
					i -= 1;
				}
			}
		} else if (isPair(node)) {
			path = Object.freeze(path.concat(node));
			const ck = visit_("key", node.key, visitor, path);
			if (ck === BREAK$1) return BREAK$1;
			else if (ck === REMOVE$1) node.key = null;
			const cv = visit_("value", node.value, visitor, path);
			if (cv === BREAK$1) return BREAK$1;
			else if (cv === REMOVE$1) node.value = null;
		}
	}
	return ctrl;
}
/**
* Apply an async visitor to an AST node or document.
*
* Walks through the tree (depth-first) starting from `node`, calling a
* `visitor` function with three arguments:
*   - `key`: For sequence values and map `Pair`, the node's index in the
*     collection. Within a `Pair`, `'key'` or `'value'`, correspondingly.
*     `null` for the root node.
*   - `node`: The current node.
*   - `path`: The ancestry of the current node.
*
* The return value of the visitor may be used to control the traversal:
*   - `Promise`: Must resolve to one of the following values
*   - `undefined` (default): Do nothing and continue
*   - `visit.SKIP`: Do not visit the children of this node, continue with next
*     sibling
*   - `visit.BREAK`: Terminate traversal completely
*   - `visit.REMOVE`: Remove the current node, then continue with the next one
*   - `Node`: Replace the current node, then continue by visiting it
*   - `number`: While iterating the items of a sequence or map, set the index
*     of the next step. This is useful especially if the index of the current
*     node has changed.
*
* If `visitor` is a single function, it will be called with all values
* encountered in the tree, including e.g. `null` values. Alternatively,
* separate visitor functions may be defined for each `Map`, `Pair`, `Seq`,
* `Alias` and `Scalar` node. To define the same visitor function for more than
* one node type, use the `Collection` (map and seq), `Value` (map, seq & scalar)
* and `Node` (alias, map, seq & scalar) targets. Of all these, only the most
* specific defined one will be used for each node.
*/
async function visitAsync(node, visitor) {
	const visitor_ = initVisitor(visitor);
	if (isDocument(node)) {
		if (await visitAsync_(null, node.contents, visitor_, Object.freeze([node])) === REMOVE$1) node.contents = null;
	} else await visitAsync_(null, node, visitor_, Object.freeze([]));
}
/** Terminate visit traversal completely */
visitAsync.BREAK = BREAK$1;
/** Do not visit the children of the current node */
visitAsync.SKIP = SKIP$1;
/** Remove the current node */
visitAsync.REMOVE = REMOVE$1;
async function visitAsync_(key, node, visitor, path) {
	const ctrl = await callVisitor(key, node, visitor, path);
	if (isNode(ctrl) || isPair(ctrl)) {
		replaceNode(key, path, ctrl);
		return visitAsync_(key, ctrl, visitor, path);
	}
	if (typeof ctrl !== "symbol") {
		if (isCollection(node)) {
			path = Object.freeze(path.concat(node));
			for (let i = 0; i < node.items.length; ++i) {
				const ci = await visitAsync_(i, node.items[i], visitor, path);
				if (typeof ci === "number") i = ci - 1;
				else if (ci === BREAK$1) return BREAK$1;
				else if (ci === REMOVE$1) {
					node.items.splice(i, 1);
					i -= 1;
				}
			}
		} else if (isPair(node)) {
			path = Object.freeze(path.concat(node));
			const ck = await visitAsync_("key", node.key, visitor, path);
			if (ck === BREAK$1) return BREAK$1;
			else if (ck === REMOVE$1) node.key = null;
			const cv = await visitAsync_("value", node.value, visitor, path);
			if (cv === BREAK$1) return BREAK$1;
			else if (cv === REMOVE$1) node.value = null;
		}
	}
	return ctrl;
}
function initVisitor(visitor) {
	if (typeof visitor === "object" && (visitor.Collection || visitor.Node || visitor.Value)) return Object.assign({
		Alias: visitor.Node,
		Map: visitor.Node,
		Scalar: visitor.Node,
		Seq: visitor.Node
	}, visitor.Value && {
		Map: visitor.Value,
		Scalar: visitor.Value,
		Seq: visitor.Value
	}, visitor.Collection && {
		Map: visitor.Collection,
		Seq: visitor.Collection
	}, visitor);
	return visitor;
}
function callVisitor(key, node, visitor, path) {
	if (typeof visitor === "function") return visitor(key, node, path);
	if (isMap(node)) return visitor.Map?.(key, node, path);
	if (isSeq(node)) return visitor.Seq?.(key, node, path);
	if (isPair(node)) return visitor.Pair?.(key, node, path);
	if (isScalar(node)) return visitor.Scalar?.(key, node, path);
	if (isAlias(node)) return visitor.Alias?.(key, node, path);
}
function replaceNode(key, path, node) {
	const parent = path[path.length - 1];
	if (isCollection(parent)) parent.items[key] = node;
	else if (isPair(parent)) {
		if (key === "key") parent.key = node;
		else parent.value = node;
	} else if (isDocument(parent)) parent.contents = node;
	else {
		const pt = isAlias(parent) ? "alias" : "scalar";
		throw new Error(`Cannot replace node with ${pt} parent`);
	}
}
// node_modules/yaml/browser/dist/doc/directives.js
const escapeChars = {
	"!": "%21",
	",": "%2C",
	"[": "%5B",
	"]": "%5D",
	"{": "%7B",
	"}": "%7D"
};
const escapeTagName = (tn) => tn.replace(/[!,[\]{}]/g, (ch) => escapeChars[ch]);
var Directives = class Directives {
	constructor(yaml, tags) {
		/**
		* The directives-end/doc-start marker `---`. If `null`, a marker may still be
		* included in the document's stringified representation.
		*/
		this.docStart = null;
		/** The doc-end marker `...`.  */
		this.docEnd = false;
		this.yaml = Object.assign({}, Directives.defaultYaml, yaml);
		this.tags = Object.assign({}, Directives.defaultTags, tags);
	}
	clone() {
		const copy = new Directives(this.yaml, this.tags);
		copy.docStart = this.docStart;
		return copy;
	}
	/**
	* During parsing, get a Directives instance for the current document and
	* update the stream state according to the current version's spec.
	*/
	atDocument() {
		const res = new Directives(this.yaml, this.tags);
		switch (this.yaml.version) {
			case "1.1":
				this.atNextDocument = true;
				break;
			case "1.2":
				this.atNextDocument = false;
				this.yaml = {
					explicit: Directives.defaultYaml.explicit,
					version: "1.2"
				};
				this.tags = Object.assign({}, Directives.defaultTags);
		}
		return res;
	}
	/**
	* @param onError - May be called even if the action was successful
	* @returns `true` on success
	*/
	add(line, onError) {
		if (this.atNextDocument) {
			this.yaml = {
				explicit: Directives.defaultYaml.explicit,
				version: "1.1"
			};
			this.tags = Object.assign({}, Directives.defaultTags);
			this.atNextDocument = false;
		}
		const parts = line.trim().split(/[ \t]+/);
		const name = parts.shift();
		switch (name) {
			case "%TAG": {
				if (parts.length !== 2) {
					onError(0, "%TAG directive should contain exactly two parts");
					if (parts.length < 2) return false;
				}
				const [handle, prefix] = parts;
				this.tags[handle] = prefix;
				return true;
			}
			case "%YAML": {
				this.yaml.explicit = true;
				if (parts.length !== 1) {
					onError(0, "%YAML directive should contain exactly one part");
					return false;
				}
				const [version] = parts;
				if (version === "1.1" || version === "1.2") {
					this.yaml.version = version;
					return true;
				} else {
					const isValid = /^\d+\.\d+$/.test(version);
					onError(6, `Unsupported YAML version ${version}`, isValid);
					return false;
				}
			}
			default:
				onError(0, `Unknown directive ${name}`, true);
				return false;
		}
	}
	/**
	* Resolves a tag, matching handles to those defined in %TAG directives.
	*
	* @returns Resolved tag, which may also be the non-specific tag `'!'` or a
	*   `'!local'` tag, or `null` if unresolvable.
	*/
	tagName(source, onError) {
		if (source === "!") return "!";
		if (source[0] !== "!") {
			onError(`Not a valid tag: ${source}`);
			return null;
		}
		if (source[1] === "<") {
			const verbatim = source.slice(2, -1);
			if (verbatim === "!" || verbatim === "!!") {
				onError(`Verbatim tags aren't resolved, so ${source} is invalid.`);
				return null;
			}
			if (source[source.length - 1] !== ">") onError("Verbatim tags must end with a >");
			return verbatim;
		}
		const [, handle, suffix] = source.match(/^(.*!)([^!]*)$/s);
		if (!suffix) onError(`The ${source} tag has no suffix`);
		const prefix = this.tags[handle];
		if (prefix) try {
			return prefix + decodeURIComponent(suffix);
		} catch (error) {
			onError(String(error));
			return null;
		}
		if (handle === "!") return source;
		onError(`Could not resolve tag: ${source}`);
		return null;
	}
	/**
	* Given a fully resolved tag, returns its printable string form,
	* taking into account current tag prefixes and defaults.
	*/
	tagString(tag) {
		for (const [handle, prefix] of Object.entries(this.tags)) if (tag.startsWith(prefix)) return handle + escapeTagName(tag.substring(prefix.length));
		return tag[0] === "!" ? tag : `!<${tag}>`;
	}
	toString(doc) {
		const lines = this.yaml.explicit ? [`%YAML ${this.yaml.version || "1.2"}`] : [];
		const tagEntries = Object.entries(this.tags);
		let tagNames;
		if (doc && tagEntries.length > 0 && isNode(doc.contents)) {
			const tags = {};
			visit$1(doc.contents, (_key, node) => {
				if (isNode(node) && node.tag) tags[node.tag] = true;
			});
			tagNames = Object.keys(tags);
		} else tagNames = [];
		for (const [handle, prefix] of tagEntries) {
			if (handle === "!!" && prefix === "tag:yaml.org,2002:") continue;
			if (!doc || tagNames.some((tn) => tn.startsWith(prefix))) lines.push(`%TAG ${handle} ${prefix}`);
		}
		return lines.join("\n");
	}
};
Directives.defaultYaml = {
	explicit: false,
	version: "1.2"
};
Directives.defaultTags = { "!!": "tag:yaml.org,2002:" };
// node_modules/yaml/browser/dist/doc/anchors.js
/**
* Verify that the input string is a valid anchor.
*
* Will throw on errors.
*/
function anchorIsValid(anchor) {
	if (/[\x00-\x19\s,[\]{}]/.test(anchor)) {
		const msg = `Anchor must not contain whitespace or control characters: ${JSON.stringify(anchor)}`;
		throw new Error(msg);
	}
	return true;
}
function anchorNames(root) {
	const anchors = /* @__PURE__ */ new Set();
	visit$1(root, { Value(_key, node) {
		if (node.anchor) anchors.add(node.anchor);
	} });
	return anchors;
}
/** Find a new anchor name with the given `prefix` and a one-indexed suffix. */
function findNewAnchor(prefix, exclude) {
	for (let i = 1;; ++i) {
		const name = `${prefix}${i}`;
		if (!exclude.has(name)) return name;
	}
}
function createNodeAnchors(doc, prefix) {
	const aliasObjects = [];
	const sourceObjects = /* @__PURE__ */ new Map();
	let prevAnchors = null;
	return {
		onAnchor: (source) => {
			aliasObjects.push(source);
			prevAnchors ?? (prevAnchors = anchorNames(doc));
			const anchor = findNewAnchor(prefix, prevAnchors);
			prevAnchors.add(anchor);
			return anchor;
		},
		/**
		* With circular references, the source node is only resolved after all
		* of its child nodes are. This is why anchors are set only after all of
		* the nodes have been created.
		*/
		setAnchors: () => {
			for (const source of aliasObjects) {
				const ref = sourceObjects.get(source);
				if (typeof ref === "object" && ref.anchor && (isScalar(ref.node) || isCollection(ref.node))) ref.node.anchor = ref.anchor;
				else {
					const error = /* @__PURE__ */ new Error("Failed to resolve repeated object (this should not happen)");
					error.source = source;
					throw error;
				}
			}
		},
		sourceObjects
	};
}
// node_modules/yaml/browser/dist/doc/applyReviver.js
/**
* Applies the JSON.parse reviver algorithm as defined in the ECMA-262 spec,
* in section 24.5.1.1 "Runtime Semantics: InternalizeJSONProperty" of the
* 2021 edition: https://tc39.es/ecma262/#sec-json.parse
*
* Includes extensions for handling Map and Set objects.
*/
function applyReviver(reviver, obj, key, val) {
	if (val && typeof val === "object") {
		if (Array.isArray(val)) for (let i = 0, len = val.length; i < len; ++i) {
			const v0 = val[i];
			const v1 = applyReviver(reviver, val, String(i), v0);
			if (v1 === void 0) delete val[i];
			else if (v1 !== v0) val[i] = v1;
		}
		else if (val instanceof Map) for (const k of Array.from(val.keys())) {
			const v0 = val.get(k);
			const v1 = applyReviver(reviver, val, k, v0);
			if (v1 === void 0) val.delete(k);
			else if (v1 !== v0) val.set(k, v1);
		}
		else if (val instanceof Set) for (const v0 of Array.from(val)) {
			const v1 = applyReviver(reviver, val, v0, v0);
			if (v1 === void 0) val.delete(v0);
			else if (v1 !== v0) {
				val.delete(v0);
				val.add(v1);
			}
		}
		else for (const [k, v0] of Object.entries(val)) {
			const v1 = applyReviver(reviver, val, k, v0);
			if (v1 === void 0) delete val[k];
			else if (v1 !== v0) val[k] = v1;
		}
	}
	return reviver.call(obj, key, val);
}
// node_modules/yaml/browser/dist/nodes/toJS.js
/**
* Recursively convert any node or its contents to native JavaScript
*
* @param value - The input value
* @param arg - If `value` defines a `toJSON()` method, use this
*   as its first argument
* @param ctx - Conversion context, originally set in Document#toJS(). If
*   `{ keep: true }` is not set, output should be suitable for JSON
*   stringification.
*/
function toJS(value, arg, ctx) {
	if (Array.isArray(value)) return value.map((v, i) => toJS(v, String(i), ctx));
	if (value && typeof value.toJSON === "function") {
		if (!ctx || !hasAnchor(value)) return value.toJSON(arg, ctx);
		const data = {
			aliasCount: 0,
			count: 1,
			res: void 0
		};
		ctx.anchors.set(value, data);
		ctx.onCreate = (res) => {
			data.res = res;
			delete ctx.onCreate;
		};
		const res = value.toJSON(arg, ctx);
		if (ctx.onCreate) ctx.onCreate(res);
		return res;
	}
	if (typeof value === "bigint" && !ctx?.keep) return Number(value);
	return value;
}
// node_modules/yaml/browser/dist/nodes/Node.js
var NodeBase = class {
	constructor(type) {
		Object.defineProperty(this, NODE_TYPE, { value: type });
	}
	/** Create a copy of this node.  */
	clone() {
		const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
		if (this.range) copy.range = this.range.slice();
		return copy;
	}
	/** A plain JavaScript representation of this node. */
	toJS(doc, { mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
		if (!isDocument(doc)) throw new TypeError("A document argument is required");
		const ctx = {
			anchors: /* @__PURE__ */ new Map(),
			doc,
			keep: true,
			mapAsMap: mapAsMap === true,
			mapKeyWarned: false,
			maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
		};
		const res = toJS(this, "", ctx);
		if (typeof onAnchor === "function") for (const { count, res } of ctx.anchors.values()) onAnchor(res, count);
		return typeof reviver === "function" ? applyReviver(reviver, { "": res }, "", res) : res;
	}
};
// node_modules/yaml/browser/dist/nodes/Alias.js
var Alias = class extends NodeBase {
	constructor(source) {
		super(ALIAS);
		this.source = source;
		Object.defineProperty(this, "tag", { set() {
			throw new Error("Alias nodes cannot have tags");
		} });
	}
	/**
	* Resolve the value of this alias within `doc`, finding the last
	* instance of the `source` anchor before this node.
	*/
	resolve(doc, ctx) {
		if (ctx?.maxAliasCount === 0) throw new ReferenceError("Alias resolution is disabled");
		let nodes;
		if (ctx?.aliasResolveCache) nodes = ctx.aliasResolveCache;
		else {
			nodes = [];
			visit$1(doc, { Node: (_key, node) => {
				if (isAlias(node) || hasAnchor(node)) nodes.push(node);
			} });
			if (ctx) ctx.aliasResolveCache = nodes;
		}
		let found = void 0;
		for (const node of nodes) {
			if (node === this) break;
			if (node.anchor === this.source) found = node;
		}
		if (found && ctx) {
			const { anchors, doc, maxAliasCount } = ctx;
			let data = anchors.get(found);
			if (!data) {
				toJS(found, null, ctx);
				data = anchors.get(found);
			}
			/* istanbul ignore if */
			if (data?.res === void 0) throw new ReferenceError("This should not happen: Alias anchor was not resolved?");
			if (maxAliasCount >= 0) {
				data.count += 1;
				if (data.aliasCount === 0) data.aliasCount = getAliasCount(doc, found, anchors);
				if (data.count * data.aliasCount > maxAliasCount) throw new ReferenceError("Excessive alias count indicates a resource exhaustion attack");
			}
		}
		return found;
	}
	toJSON(_arg, ctx) {
		if (!ctx) return { source: this.source };
		const source = this.resolve(ctx.doc, ctx);
		if (!source) {
			const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
			throw new ReferenceError(msg);
		}
		return ctx.anchors.get(source).res;
	}
	toString(ctx, _onComment, _onChompKeep) {
		const src = `*${this.source}`;
		if (ctx) {
			anchorIsValid(this.source);
			if (ctx.options.verifyAliasOrder && !ctx.anchors.has(this.source)) {
				const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
				throw new Error(msg);
			}
			if (ctx.implicitKey) return `${src} `;
		}
		return src;
	}
};
function getAliasCount(doc, node, anchors) {
	if (isAlias(node)) {
		const source = node.resolve(doc);
		const anchor = anchors && source && anchors.get(source);
		return anchor ? anchor.count * anchor.aliasCount : 0;
	} else if (isCollection(node)) {
		let count = 0;
		for (const item of node.items) {
			const c = getAliasCount(doc, item, anchors);
			if (c > count) count = c;
		}
		return count;
	} else if (isPair(node)) {
		const kc = getAliasCount(doc, node.key, anchors);
		const vc = getAliasCount(doc, node.value, anchors);
		return Math.max(kc, vc);
	}
	return 1;
}
// node_modules/yaml/browser/dist/nodes/Scalar.js
const isScalarValue = (value) => !value || typeof value !== "function" && typeof value !== "object";
var Scalar = class extends NodeBase {
	constructor(value) {
		super(SCALAR$1);
		this.value = value;
	}
	toJSON(arg, ctx) {
		return ctx?.keep ? this.value : toJS(this.value, arg, ctx);
	}
	toString() {
		return String(this.value);
	}
};
Scalar.BLOCK_FOLDED = "BLOCK_FOLDED";
Scalar.BLOCK_LITERAL = "BLOCK_LITERAL";
Scalar.PLAIN = "PLAIN";
Scalar.QUOTE_DOUBLE = "QUOTE_DOUBLE";
Scalar.QUOTE_SINGLE = "QUOTE_SINGLE";
// node_modules/yaml/browser/dist/doc/createNode.js
const defaultTagPrefix = "tag:yaml.org,2002:";
function findTagObject(value, tagName, tags) {
	if (tagName) {
		const match = tags.filter((t) => t.tag === tagName);
		const tagObj = match.find((t) => !t.format) ?? match[0];
		if (!tagObj) throw new Error(`Tag ${tagName} not found`);
		return tagObj;
	}
	return tags.find((t) => t.identify?.(value) && !t.format);
}
function createNode(value, tagName, ctx) {
	if (isDocument(value)) value = value.contents;
	if (isNode(value)) return value;
	if (isPair(value)) {
		const map = ctx.schema[MAP].createNode?.(ctx.schema, null, ctx);
		map.items.push(value);
		return map;
	}
	if (value instanceof String || value instanceof Number || value instanceof Boolean || typeof BigInt !== "undefined" && value instanceof BigInt) value = value.valueOf();
	const { aliasDuplicateObjects, onAnchor, onTagObj, schema, sourceObjects } = ctx;
	let ref = void 0;
	if (aliasDuplicateObjects && value && typeof value === "object") {
		ref = sourceObjects.get(value);
		if (ref) {
			ref.anchor ?? (ref.anchor = onAnchor(value));
			return new Alias(ref.anchor);
		} else {
			ref = {
				anchor: null,
				node: null
			};
			sourceObjects.set(value, ref);
		}
	}
	if (tagName?.startsWith("!!")) tagName = defaultTagPrefix + tagName.slice(2);
	let tagObj = findTagObject(value, tagName, schema.tags);
	if (!tagObj) {
		if (value && typeof value.toJSON === "function") value = value.toJSON();
		if (!value || typeof value !== "object") {
			const node = new Scalar(value);
			if (ref) ref.node = node;
			return node;
		}
		tagObj = value instanceof Map ? schema[MAP] : Symbol.iterator in Object(value) ? schema[SEQ] : schema[MAP];
	}
	if (onTagObj) {
		onTagObj(tagObj);
		delete ctx.onTagObj;
	}
	const node = tagObj?.createNode ? tagObj.createNode(ctx.schema, value, ctx) : typeof tagObj?.nodeClass?.from === "function" ? tagObj.nodeClass.from(ctx.schema, value, ctx) : new Scalar(value);
	if (tagName) node.tag = tagName;
	else if (!tagObj.default) node.tag = tagObj.tag;
	if (ref) ref.node = node;
	return node;
}
// node_modules/yaml/browser/dist/nodes/Collection.js
function collectionFromPath(schema, path, value) {
	let v = value;
	for (let i = path.length - 1; i >= 0; --i) {
		const k = path[i];
		if (typeof k === "number" && Number.isInteger(k) && k >= 0) {
			const a = [];
			a[k] = v;
			v = a;
		} else v = /* @__PURE__ */ new Map([[k, v]]);
	}
	return createNode(v, void 0, {
		aliasDuplicateObjects: false,
		keepUndefined: false,
		onAnchor: () => {
			throw new Error("This should not happen, please report a bug.");
		},
		schema,
		sourceObjects: /* @__PURE__ */ new Map()
	});
}
const isEmptyPath = (path) => path == null || typeof path === "object" && !!path[Symbol.iterator]().next().done;
var Collection = class extends NodeBase {
	constructor(type, schema) {
		super(type);
		Object.defineProperty(this, "schema", {
			value: schema,
			configurable: true,
			enumerable: false,
			writable: true
		});
	}
	/**
	* Create a copy of this collection.
	*
	* @param schema - If defined, overwrites the original's schema
	*/
	clone(schema) {
		const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
		if (schema) copy.schema = schema;
		copy.items = copy.items.map((it) => isNode(it) || isPair(it) ? it.clone(schema) : it);
		if (this.range) copy.range = this.range.slice();
		return copy;
	}
	/**
	* Adds a value to the collection. For `!!map` and `!!omap` the value must
	* be a Pair instance or a `{ key, value }` object, which may not have a key
	* that already exists in the map.
	*/
	addIn(path, value) {
		if (isEmptyPath(path)) this.add(value);
		else {
			const [key, ...rest] = path;
			const node = this.get(key, true);
			if (isCollection(node)) node.addIn(rest, value);
			else if (node === void 0 && this.schema) this.set(key, collectionFromPath(this.schema, rest, value));
			else throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
		}
	}
	/**
	* Removes a value from the collection.
	* @returns `true` if the item was found and removed.
	*/
	deleteIn(path) {
		const [key, ...rest] = path;
		if (rest.length === 0) return this.delete(key);
		const node = this.get(key, true);
		if (isCollection(node)) return node.deleteIn(rest);
		else throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
	}
	/**
	* Returns item at `key`, or `undefined` if not found. By default unwraps
	* scalar values from their surrounding node; to disable set `keepScalar` to
	* `true` (collections are always returned intact).
	*/
	getIn(path, keepScalar) {
		const [key, ...rest] = path;
		const node = this.get(key, true);
		if (rest.length === 0) return !keepScalar && isScalar(node) ? node.value : node;
		else return isCollection(node) ? node.getIn(rest, keepScalar) : void 0;
	}
	hasAllNullValues(allowScalar) {
		return this.items.every((node) => {
			if (!isPair(node)) return false;
			const n = node.value;
			return n == null || allowScalar && isScalar(n) && n.value == null && !n.commentBefore && !n.comment && !n.tag;
		});
	}
	/**
	* Checks if the collection includes a value with the key `key`.
	*/
	hasIn(path) {
		const [key, ...rest] = path;
		if (rest.length === 0) return this.has(key);
		const node = this.get(key, true);
		return isCollection(node) ? node.hasIn(rest) : false;
	}
	/**
	* Sets a value in this collection. For `!!set`, `value` needs to be a
	* boolean to add/remove the item from the set.
	*/
	setIn(path, value) {
		const [key, ...rest] = path;
		if (rest.length === 0) this.set(key, value);
		else {
			const node = this.get(key, true);
			if (isCollection(node)) node.setIn(rest, value);
			else if (node === void 0 && this.schema) this.set(key, collectionFromPath(this.schema, rest, value));
			else throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
		}
	}
};
// node_modules/yaml/browser/dist/stringify/stringifyComment.js
/**
* Stringifies a comment.
*
* Empty comment lines are left empty,
* lines consisting of a single space are replaced by `#`,
* and all other lines are prefixed with a `#`.
*/
const stringifyComment = (str) => str.replace(/^(?!$)(?: $)?/gm, "#");
function indentComment(comment, indent) {
	if (/^\n+$/.test(comment)) return comment.substring(1);
	return indent ? comment.replace(/^(?! *$)/gm, indent) : comment;
}
const lineComment = (str, indent, comment) => str.endsWith("\n") ? indentComment(comment, indent) : comment.includes("\n") ? "\n" + indentComment(comment, indent) : (str.endsWith(" ") ? "" : " ") + comment;
// node_modules/yaml/browser/dist/stringify/foldFlowLines.js
const FOLD_FLOW = "flow";
const FOLD_BLOCK = "block";
const FOLD_QUOTED = "quoted";
/**
* Tries to keep input at up to `lineWidth` characters, splitting only on spaces
* not followed by newlines or spaces unless `mode` is `'quoted'`. Lines are
* terminated with `\n` and started with `indent`.
*/
function foldFlowLines(text, indent, mode = "flow", { indentAtStart, lineWidth = 80, minContentWidth = 20, onFold, onOverflow } = {}) {
	if (!lineWidth || lineWidth < 0) return text;
	if (lineWidth < minContentWidth) minContentWidth = 0;
	const endStep = Math.max(1 + minContentWidth, 1 + lineWidth - indent.length);
	if (text.length <= endStep) return text;
	const folds = [];
	const escapedFolds = {};
	let end = lineWidth - indent.length;
	if (typeof indentAtStart === "number") {
		if (indentAtStart > lineWidth - Math.max(2, minContentWidth)) folds.push(0);
		else end = lineWidth - indentAtStart;
	}
	let split = void 0;
	let prev = void 0;
	let overflow = false;
	let i = -1;
	let escStart = -1;
	let escEnd = -1;
	if (mode === "block") {
		i = consumeMoreIndentedLines(text, i, indent.length);
		if (i !== -1) end = i + endStep;
	}
	for (let ch; ch = text[i += 1];) {
		if (mode === "quoted" && ch === "\\") {
			escStart = i;
			switch (text[i + 1]) {
				case "x":
					i += 3;
					break;
				case "u":
					i += 5;
					break;
				case "U":
					i += 9;
					break;
				default: i += 1;
			}
			escEnd = i;
		}
		if (ch === "\n") {
			if (mode === "block") i = consumeMoreIndentedLines(text, i, indent.length);
			end = i + indent.length + endStep;
			split = void 0;
		} else {
			if (ch === " " && prev && prev !== " " && prev !== "\n" && prev !== "	") {
				const next = text[i + 1];
				if (next && next !== " " && next !== "\n" && next !== "	") split = i;
			}
			if (i >= end) {
				if (split) {
					folds.push(split);
					end = split + endStep;
					split = void 0;
				} else if (mode === "quoted") {
					while (prev === " " || prev === "	") {
						prev = ch;
						ch = text[i += 1];
						overflow = true;
					}
					const j = i > escEnd + 1 ? i - 2 : escStart - 1;
					if (escapedFolds[j]) return text;
					folds.push(j);
					escapedFolds[j] = true;
					end = j + endStep;
					split = void 0;
				} else overflow = true;
			}
		}
		prev = ch;
	}
	if (overflow && onOverflow) onOverflow();
	if (folds.length === 0) return text;
	if (onFold) onFold();
	let res = text.slice(0, folds[0]);
	for (let i = 0; i < folds.length; ++i) {
		const fold = folds[i];
		const end = folds[i + 1] || text.length;
		if (fold === 0) res = `\n${indent}${text.slice(0, end)}`;
		else {
			if (mode === "quoted" && escapedFolds[fold]) res += `${text[fold]}\\`;
			res += `\n${indent}${text.slice(fold + 1, end)}`;
		}
	}
	return res;
}
/**
* Presumes `i + 1` is at the start of a line
* @returns index of last newline in more-indented block
*/
function consumeMoreIndentedLines(text, i, indent) {
	let end = i;
	let start = i + 1;
	let ch = text[start];
	while (ch === " " || ch === "	") if (i < start + indent) ch = text[++i];
	else {
		do
			ch = text[++i];
		while (ch && ch !== "\n");
		end = i;
		start = i + 1;
		ch = text[start];
	}
	return end;
}
// node_modules/yaml/browser/dist/stringify/stringifyString.js
const getFoldOptions = (ctx, isBlock) => ({
	indentAtStart: isBlock ? ctx.indent.length : ctx.indentAtStart,
	lineWidth: ctx.options.lineWidth,
	minContentWidth: ctx.options.minContentWidth
});
const containsDocumentMarker = (str) => /^(%|---|\.\.\.)/m.test(str);
function lineLengthOverLimit(str, lineWidth, indentLength) {
	if (!lineWidth || lineWidth < 0) return false;
	const limit = lineWidth - indentLength;
	const strLen = str.length;
	if (strLen <= limit) return false;
	for (let i = 0, start = 0; i < strLen; ++i) if (str[i] === "\n") {
		if (i - start > limit) return true;
		start = i + 1;
		if (strLen - start <= limit) return false;
	}
	return true;
}
function doubleQuotedString(value, ctx) {
	const json = JSON.stringify(value);
	if (ctx.options.doubleQuotedAsJSON) return json;
	const { implicitKey } = ctx;
	const minMultiLineLength = ctx.options.doubleQuotedMinMultiLineLength;
	const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
	let str = "";
	let start = 0;
	for (let i = 0, ch = json[i]; ch; ch = json[++i]) {
		if (ch === " " && json[i + 1] === "\\" && json[i + 2] === "n") {
			str += json.slice(start, i) + "\\ ";
			i += 1;
			start = i;
			ch = "\\";
		}
		if (ch === "\\") switch (json[i + 1]) {
			case "u":
				{
					str += json.slice(start, i);
					const code = json.substr(i + 2, 4);
					switch (code) {
						case "0000":
							str += "\\0";
							break;
						case "0007":
							str += "\\a";
							break;
						case "000b":
							str += "\\v";
							break;
						case "001b":
							str += "\\e";
							break;
						case "0085":
							str += "\\N";
							break;
						case "00a0":
							str += "\\_";
							break;
						case "2028":
							str += "\\L";
							break;
						case "2029":
							str += "\\P";
							break;
						default: if (code.substr(0, 2) === "00") str += "\\x" + code.substr(2);
						else str += json.substr(i, 6);
					}
					i += 5;
					start = i + 1;
				}
				break;
			case "n":
				if (implicitKey || json[i + 2] === "\"" || json.length < minMultiLineLength) i += 1;
				else {
					str += json.slice(start, i) + "\n\n";
					while (json[i + 2] === "\\" && json[i + 3] === "n" && json[i + 4] !== "\"") {
						str += "\n";
						i += 2;
					}
					str += indent;
					if (json[i + 2] === " ") str += "\\";
					i += 1;
					start = i + 1;
				}
				break;
			default: i += 1;
		}
	}
	str = start ? str + json.slice(start) : json;
	return implicitKey ? str : foldFlowLines(str, indent, FOLD_QUOTED, getFoldOptions(ctx, false));
}
function singleQuotedString(value, ctx) {
	if (ctx.options.singleQuote === false || ctx.implicitKey && value.includes("\n") || /[ \t]\n|\n[ \t]/.test(value)) return doubleQuotedString(value, ctx);
	const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
	const res = "'" + value.replace(/'/g, "''").replace(/\n+/g, `$&\n${indent}`) + "'";
	return ctx.implicitKey ? res : foldFlowLines(res, indent, FOLD_FLOW, getFoldOptions(ctx, false));
}
function quotedString(value, ctx) {
	const { singleQuote } = ctx.options;
	let qs;
	if (singleQuote === false) qs = doubleQuotedString;
	else {
		const hasDouble = value.includes("\"");
		const hasSingle = value.includes("'");
		if (hasDouble && !hasSingle) qs = singleQuotedString;
		else if (hasSingle && !hasDouble) qs = doubleQuotedString;
		else qs = singleQuote ? singleQuotedString : doubleQuotedString;
	}
	return qs(value, ctx);
}
let blockEndNewlines;
try {
	blockEndNewlines = /* @__PURE__ */ new RegExp("(^|(?<!\n))\n+(?!\n|$)", "g");
} catch {
	blockEndNewlines = /\n+(?!\n|$)/g;
}
function blockString({ comment, type, value }, ctx, onComment, onChompKeep) {
	const { blockQuote, commentString, lineWidth } = ctx.options;
	if (!blockQuote || /\n[\t ]+$/.test(value)) return quotedString(value, ctx);
	const indent = ctx.indent || (ctx.forceBlockIndent || containsDocumentMarker(value) ? "  " : "");
	const literal = blockQuote === "literal" ? true : blockQuote === "folded" || type === Scalar.BLOCK_FOLDED ? false : type === Scalar.BLOCK_LITERAL ? true : !lineLengthOverLimit(value, lineWidth, indent.length);
	if (!value) return literal ? "|\n" : ">\n";
	let chomp;
	let endStart;
	for (endStart = value.length; endStart > 0; --endStart) {
		const ch = value[endStart - 1];
		if (ch !== "\n" && ch !== "	" && ch !== " ") break;
	}
	let end = value.substring(endStart);
	const endNlPos = end.indexOf("\n");
	if (endNlPos === -1) chomp = "-";
	else if (value === end || endNlPos !== end.length - 1) {
		chomp = "+";
		if (onChompKeep) onChompKeep();
	} else chomp = "";
	if (end) {
		value = value.slice(0, -end.length);
		if (end[end.length - 1] === "\n") end = end.slice(0, -1);
		end = end.replace(blockEndNewlines, `$&${indent}`);
	}
	let startWithSpace = false;
	let startEnd;
	let startNlPos = -1;
	for (startEnd = 0; startEnd < value.length; ++startEnd) {
		const ch = value[startEnd];
		if (ch === " ") startWithSpace = true;
		else if (ch === "\n") startNlPos = startEnd;
		else break;
	}
	let start = value.substring(0, startNlPos < startEnd ? startNlPos + 1 : startEnd);
	if (start) {
		value = value.substring(start.length);
		start = start.replace(/\n+/g, `$&${indent}`);
	}
	let header = (startWithSpace ? indent ? "2" : "1" : "") + chomp;
	if (comment) {
		header += " " + commentString(comment.replace(/ ?[\r\n]+/g, " "));
		if (onComment) onComment();
	}
	if (!literal) {
		const foldedValue = value.replace(/\n+/g, "\n$&").replace(/(?:^|\n)([\t ].*)(?:([\n\t ]*)\n(?![\n\t ]))?/g, "$1$2").replace(/\n+/g, `$&${indent}`);
		let literalFallback = false;
		const foldOptions = getFoldOptions(ctx, true);
		if (blockQuote !== "folded" && type !== Scalar.BLOCK_FOLDED) foldOptions.onOverflow = () => {
			literalFallback = true;
		};
		const body = foldFlowLines(`${start}${foldedValue}${end}`, indent, FOLD_BLOCK, foldOptions);
		if (!literalFallback) return `>${header}\n${indent}${body}`;
	}
	value = value.replace(/\n+/g, `$&${indent}`);
	return `|${header}\n${indent}${start}${value}${end}`;
}
function plainString(item, ctx, onComment, onChompKeep) {
	const { type, value } = item;
	const { actualString, implicitKey, indent, indentStep, inFlow } = ctx;
	if (implicitKey && value.includes("\n") || inFlow && /[[\]{},]/.test(value)) return quotedString(value, ctx);
	if (/^[\n\t ,[\]{}#&*!|>'"%@`]|^[?-]$|^[?-][ \t]|[\n:][ \t]|[ \t]\n|[\n\t ]#|[\n\t :]$/.test(value)) return implicitKey || inFlow || !value.includes("\n") ? quotedString(value, ctx) : blockString(item, ctx, onComment, onChompKeep);
	if (!implicitKey && !inFlow && type !== Scalar.PLAIN && value.includes("\n")) return blockString(item, ctx, onComment, onChompKeep);
	if (containsDocumentMarker(value)) {
		if (indent === "") {
			ctx.forceBlockIndent = true;
			return blockString(item, ctx, onComment, onChompKeep);
		} else if (implicitKey && indent === indentStep) return quotedString(value, ctx);
	}
	const str = value.replace(/\n+/g, `$&\n${indent}`);
	if (actualString) {
		const test = (tag) => tag.default && tag.tag !== "tag:yaml.org,2002:str" && tag.test?.test(str);
		const { compat, tags } = ctx.doc.schema;
		if (tags.some(test) || compat?.some(test)) return quotedString(value, ctx);
	}
	return implicitKey ? str : foldFlowLines(str, indent, FOLD_FLOW, getFoldOptions(ctx, false));
}
function stringifyString(item, ctx, onComment, onChompKeep) {
	const { implicitKey, inFlow } = ctx;
	const ss = typeof item.value === "string" ? item : Object.assign({}, item, { value: String(item.value) });
	let { type } = item;
	if (type !== Scalar.QUOTE_DOUBLE) {
		if (/[\x00-\x08\x0b-\x1f\x7f-\x9f\u{D800}-\u{DFFF}]/u.test(ss.value)) type = Scalar.QUOTE_DOUBLE;
	}
	const _stringify = (_type) => {
		switch (_type) {
			case Scalar.BLOCK_FOLDED:
			case Scalar.BLOCK_LITERAL: return implicitKey || inFlow ? quotedString(ss.value, ctx) : blockString(ss, ctx, onComment, onChompKeep);
			case Scalar.QUOTE_DOUBLE: return doubleQuotedString(ss.value, ctx);
			case Scalar.QUOTE_SINGLE: return singleQuotedString(ss.value, ctx);
			case Scalar.PLAIN: return plainString(ss, ctx, onComment, onChompKeep);
			default: return null;
		}
	};
	let res = _stringify(type);
	if (res === null) {
		const { defaultKeyType, defaultStringType } = ctx.options;
		const t = implicitKey && defaultKeyType || defaultStringType;
		res = _stringify(t);
		if (res === null) throw new Error(`Unsupported default string type ${t}`);
	}
	return res;
}
// node_modules/yaml/browser/dist/stringify/stringify.js
function createStringifyContext(doc, options) {
	const opt = Object.assign({
		blockQuote: true,
		commentString: stringifyComment,
		defaultKeyType: null,
		defaultStringType: "PLAIN",
		directives: null,
		doubleQuotedAsJSON: false,
		doubleQuotedMinMultiLineLength: 40,
		falseStr: "false",
		flowCollectionPadding: true,
		indentSeq: true,
		lineWidth: 80,
		minContentWidth: 20,
		nullStr: "null",
		simpleKeys: false,
		singleQuote: null,
		trailingComma: false,
		trueStr: "true",
		verifyAliasOrder: true
	}, doc.schema.toStringOptions, options);
	let inFlow;
	switch (opt.collectionStyle) {
		case "block":
			inFlow = false;
			break;
		case "flow":
			inFlow = true;
			break;
		default: inFlow = null;
	}
	return {
		anchors: /* @__PURE__ */ new Set(),
		doc,
		flowCollectionPadding: opt.flowCollectionPadding ? " " : "",
		indent: "",
		indentStep: typeof opt.indent === "number" ? " ".repeat(opt.indent) : "  ",
		inFlow,
		options: opt
	};
}
function getTagObject(tags, item) {
	if (item.tag) {
		const match = tags.filter((t) => t.tag === item.tag);
		if (match.length > 0) return match.find((t) => t.format === item.format) ?? match[0];
	}
	let tagObj = void 0;
	let obj;
	if (isScalar(item)) {
		obj = item.value;
		let match = tags.filter((t) => t.identify?.(obj));
		if (match.length > 1) {
			const testMatch = match.filter((t) => t.test);
			if (testMatch.length > 0) match = testMatch;
		}
		tagObj = match.find((t) => t.format === item.format) ?? match.find((t) => !t.format);
	} else {
		obj = item;
		tagObj = tags.find((t) => t.nodeClass && obj instanceof t.nodeClass);
	}
	if (!tagObj) {
		const name = obj?.constructor?.name ?? (obj === null ? "null" : typeof obj);
		throw new Error(`Tag not resolved for ${name} value`);
	}
	return tagObj;
}
function stringifyProps(node, tagObj, { anchors, doc }) {
	if (!doc.directives) return "";
	const props = [];
	const anchor = (isScalar(node) || isCollection(node)) && node.anchor;
	if (anchor && anchorIsValid(anchor)) {
		anchors.add(anchor);
		props.push(`&${anchor}`);
	}
	const tag = node.tag ?? (tagObj.default ? null : tagObj.tag);
	if (tag) props.push(doc.directives.tagString(tag));
	return props.join(" ");
}
function stringify(item, ctx, onComment, onChompKeep) {
	if (isPair(item)) return item.toString(ctx, onComment, onChompKeep);
	if (isAlias(item)) {
		if (ctx.doc.directives) return item.toString(ctx);
		if (ctx.resolvedAliases?.has(item)) throw new TypeError(`Cannot stringify circular structure without alias nodes`);
		else {
			if (ctx.resolvedAliases) ctx.resolvedAliases.add(item);
			else ctx.resolvedAliases = /* @__PURE__ */ new Set([item]);
			item = item.resolve(ctx.doc);
		}
	}
	let tagObj = void 0;
	const node = isNode(item) ? item : ctx.doc.createNode(item, { onTagObj: (o) => tagObj = o });
	tagObj ?? (tagObj = getTagObject(ctx.doc.schema.tags, node));
	const props = stringifyProps(node, tagObj, ctx);
	if (props.length > 0) ctx.indentAtStart = (ctx.indentAtStart ?? 0) + props.length + 1;
	const str = typeof tagObj.stringify === "function" ? tagObj.stringify(node, ctx, onComment, onChompKeep) : isScalar(node) ? stringifyString(node, ctx, onComment, onChompKeep) : node.toString(ctx, onComment, onChompKeep);
	if (!props) return str;
	return isScalar(node) || str[0] === "{" || str[0] === "[" ? `${props} ${str}` : `${props}\n${ctx.indent}${str}`;
}
// node_modules/yaml/browser/dist/stringify/stringifyPair.js
function stringifyPair({ key, value }, ctx, onComment, onChompKeep) {
	const { allNullValues, doc, indent, indentStep, options: { commentString, indentSeq, simpleKeys } } = ctx;
	let keyComment = isNode(key) && key.comment || null;
	if (simpleKeys) {
		if (keyComment) throw new Error("With simple keys, key nodes cannot have comments");
		if (isCollection(key) || !isNode(key) && typeof key === "object") throw new Error("With simple keys, collection cannot be used as a key value");
	}
	let explicitKey = !simpleKeys && (!key || keyComment && value == null && !ctx.inFlow || isCollection(key) || (isScalar(key) ? key.type === Scalar.BLOCK_FOLDED || key.type === Scalar.BLOCK_LITERAL : typeof key === "object"));
	ctx = Object.assign({}, ctx, {
		allNullValues: false,
		implicitKey: !explicitKey && (simpleKeys || !allNullValues),
		indent: indent + indentStep
	});
	let keyCommentDone = false;
	let chompKeep = false;
	let str = stringify(key, ctx, () => keyCommentDone = true, () => chompKeep = true);
	if (!explicitKey && !ctx.inFlow && str.length > 1024) {
		if (simpleKeys) throw new Error("With simple keys, single line scalar must not span more than 1024 characters");
		explicitKey = true;
	}
	if (ctx.inFlow) {
		if (allNullValues || value == null) {
			if (keyCommentDone && onComment) onComment();
			return str === "" ? "?" : explicitKey ? `? ${str}` : str;
		}
	} else if (allNullValues && !simpleKeys || value == null && explicitKey) {
		str = `? ${str}`;
		if (keyComment && !keyCommentDone) str += lineComment(str, ctx.indent, commentString(keyComment));
		else if (chompKeep && onChompKeep) onChompKeep();
		return str;
	}
	if (keyCommentDone) keyComment = null;
	if (explicitKey) {
		if (keyComment) str += lineComment(str, ctx.indent, commentString(keyComment));
		str = `? ${str}\n${indent}:`;
	} else {
		str = `${str}:`;
		if (keyComment) str += lineComment(str, ctx.indent, commentString(keyComment));
	}
	let vsb, vcb, valueComment;
	if (isNode(value)) {
		vsb = !!value.spaceBefore;
		vcb = value.commentBefore;
		valueComment = value.comment;
	} else {
		vsb = false;
		vcb = null;
		valueComment = null;
		if (value && typeof value === "object") value = doc.createNode(value);
	}
	ctx.implicitKey = false;
	if (!explicitKey && !keyComment && isScalar(value)) ctx.indentAtStart = str.length + 1;
	chompKeep = false;
	if (!indentSeq && indentStep.length >= 2 && !ctx.inFlow && !explicitKey && isSeq(value) && !value.flow && !value.tag && !value.anchor) ctx.indent = ctx.indent.substring(2);
	let valueCommentDone = false;
	const valueStr = stringify(value, ctx, () => valueCommentDone = true, () => chompKeep = true);
	let ws = " ";
	if (keyComment || vsb || vcb) {
		ws = vsb ? "\n" : "";
		if (vcb) {
			const cs = commentString(vcb);
			ws += `\n${indentComment(cs, ctx.indent)}`;
		}
		if (valueStr === "" && !ctx.inFlow) {
			if (ws === "\n" && valueComment) ws = "\n\n";
		} else ws += `\n${ctx.indent}`;
	} else if (!explicitKey && isCollection(value)) {
		const vs0 = valueStr[0];
		const nl0 = valueStr.indexOf("\n");
		const hasNewline = nl0 !== -1;
		const flow = ctx.inFlow ?? value.flow ?? value.items.length === 0;
		if (hasNewline || !flow) {
			let hasPropsLine = false;
			if (hasNewline && (vs0 === "&" || vs0 === "!")) {
				let sp0 = valueStr.indexOf(" ");
				if (vs0 === "&" && sp0 !== -1 && sp0 < nl0 && valueStr[sp0 + 1] === "!") sp0 = valueStr.indexOf(" ", sp0 + 1);
				if (sp0 === -1 || nl0 < sp0) hasPropsLine = true;
			}
			if (!hasPropsLine) ws = `\n${ctx.indent}`;
		}
	} else if (valueStr === "" || valueStr[0] === "\n") ws = "";
	str += ws + valueStr;
	if (ctx.inFlow) {
		if (valueCommentDone && onComment) onComment();
	} else if (valueComment && !valueCommentDone) str += lineComment(str, ctx.indent, commentString(valueComment));
	else if (chompKeep && onChompKeep) onChompKeep();
	return str;
}
// node_modules/yaml/browser/dist/log.js
function warn(logLevel, warning) {
	if (logLevel === "debug" || logLevel === "warn") console.warn(warning);
}
// node_modules/yaml/browser/dist/schema/yaml-1.1/merge.js
const MERGE_KEY = "<<";
const merge = {
	identify: (value) => value === MERGE_KEY || typeof value === "symbol" && value.description === MERGE_KEY,
	default: "key",
	tag: "tag:yaml.org,2002:merge",
	test: /^<<$/,
	resolve: () => Object.assign(new Scalar(Symbol(MERGE_KEY)), { addToJSMap: addMergeToJSMap }),
	stringify: () => MERGE_KEY
};
const isMergeKey = (ctx, key) => (merge.identify(key) || isScalar(key) && (!key.type || key.type === Scalar.PLAIN) && merge.identify(key.value)) && ctx?.doc.schema.tags.some((tag) => tag.tag === merge.tag && tag.default);
function addMergeToJSMap(ctx, map, value) {
	const source = resolveAliasValue(ctx, value);
	if (isSeq(source)) for (const it of source.items) mergeValue(ctx, map, it);
	else if (Array.isArray(source)) for (const it of source) mergeValue(ctx, map, it);
	else mergeValue(ctx, map, source);
}
function mergeValue(ctx, map, value) {
	const source = resolveAliasValue(ctx, value);
	if (!isMap(source)) throw new Error("Merge sources must be maps or map aliases");
	const srcMap = source.toJSON(null, ctx, Map);
	for (const [key, value] of srcMap) if (map instanceof Map) {
		if (!map.has(key)) map.set(key, value);
	} else if (map instanceof Set) map.add(key);
	else if (!Object.prototype.hasOwnProperty.call(map, key)) Object.defineProperty(map, key, {
		value,
		writable: true,
		enumerable: true,
		configurable: true
	});
	return map;
}
function resolveAliasValue(ctx, value) {
	return ctx && isAlias(value) ? value.resolve(ctx.doc, ctx) : value;
}
// node_modules/yaml/browser/dist/nodes/addPairToJSMap.js
function addPairToJSMap(ctx, map, { key, value }) {
	if (isNode(key) && key.addToJSMap) key.addToJSMap(ctx, map, value);
	else if (isMergeKey(ctx, key)) addMergeToJSMap(ctx, map, value);
	else {
		const jsKey = toJS(key, "", ctx);
		if (map instanceof Map) map.set(jsKey, toJS(value, jsKey, ctx));
		else if (map instanceof Set) map.add(jsKey);
		else {
			const stringKey = stringifyKey(key, jsKey, ctx);
			const jsValue = toJS(value, stringKey, ctx);
			if (stringKey in map) Object.defineProperty(map, stringKey, {
				value: jsValue,
				writable: true,
				enumerable: true,
				configurable: true
			});
			else map[stringKey] = jsValue;
		}
	}
	return map;
}
function stringifyKey(key, jsKey, ctx) {
	if (jsKey === null) return "";
	if (typeof jsKey !== "object") return String(jsKey);
	if (isNode(key) && ctx?.doc) {
		const strCtx = createStringifyContext(ctx.doc, {});
		strCtx.anchors = /* @__PURE__ */ new Set();
		for (const node of ctx.anchors.keys()) strCtx.anchors.add(node.anchor);
		strCtx.inFlow = true;
		strCtx.inStringifyKey = true;
		const strKey = key.toString(strCtx);
		if (!ctx.mapKeyWarned) {
			let jsonStr = JSON.stringify(strKey);
			if (jsonStr.length > 40) jsonStr = jsonStr.substring(0, 36) + "...\"";
			warn(ctx.doc.options.logLevel, `Keys with collection values will be stringified due to JS Object restrictions: ${jsonStr}. Set mapAsMap: true to use object keys.`);
			ctx.mapKeyWarned = true;
		}
		return strKey;
	}
	return JSON.stringify(jsKey);
}
// node_modules/yaml/browser/dist/nodes/Pair.js
function createPair(key, value, ctx) {
	return new Pair(createNode(key, void 0, ctx), createNode(value, void 0, ctx));
}
var Pair = class Pair {
	constructor(key, value = null) {
		Object.defineProperty(this, NODE_TYPE, { value: PAIR });
		this.key = key;
		this.value = value;
	}
	clone(schema) {
		let { key, value } = this;
		if (isNode(key)) key = key.clone(schema);
		if (isNode(value)) value = value.clone(schema);
		return new Pair(key, value);
	}
	toJSON(_, ctx) {
		return addPairToJSMap(ctx, ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {}, this);
	}
	toString(ctx, onComment, onChompKeep) {
		return ctx?.doc ? stringifyPair(this, ctx, onComment, onChompKeep) : JSON.stringify(this);
	}
};
// node_modules/yaml/browser/dist/stringify/stringifyCollection.js
function stringifyCollection(collection, ctx, options) {
	return (ctx.inFlow ?? collection.flow ? stringifyFlowCollection : stringifyBlockCollection)(collection, ctx, options);
}
function stringifyBlockCollection({ comment, items }, ctx, { blockItemPrefix, flowChars, itemIndent, onChompKeep, onComment }) {
	const { indent, options: { commentString } } = ctx;
	const itemCtx = Object.assign({}, ctx, {
		indent: itemIndent,
		type: null
	});
	let chompKeep = false;
	const lines = [];
	for (let i = 0; i < items.length; ++i) {
		const item = items[i];
		let comment = null;
		if (isNode(item)) {
			if (!chompKeep && item.spaceBefore) lines.push("");
			addCommentBefore(ctx, lines, item.commentBefore, chompKeep);
			if (item.comment) comment = item.comment;
		} else if (isPair(item)) {
			const ik = isNode(item.key) ? item.key : null;
			if (ik) {
				if (!chompKeep && ik.spaceBefore) lines.push("");
				addCommentBefore(ctx, lines, ik.commentBefore, chompKeep);
			}
		}
		chompKeep = false;
		let str = stringify(item, itemCtx, () => comment = null, () => chompKeep = true);
		if (comment) str += lineComment(str, itemIndent, commentString(comment));
		if (chompKeep && comment) chompKeep = false;
		lines.push(blockItemPrefix + str);
	}
	let str;
	if (lines.length === 0) str = flowChars.start + flowChars.end;
	else {
		str = lines[0];
		for (let i = 1; i < lines.length; ++i) {
			const line = lines[i];
			str += line ? `\n${indent}${line}` : "\n";
		}
	}
	if (comment) {
		str += "\n" + indentComment(commentString(comment), indent);
		if (onComment) onComment();
	} else if (chompKeep && onChompKeep) onChompKeep();
	return str;
}
function stringifyFlowCollection({ items }, ctx, { flowChars, itemIndent }) {
	const { indent, indentStep, flowCollectionPadding: fcPadding, options: { commentString } } = ctx;
	itemIndent += indentStep;
	const itemCtx = Object.assign({}, ctx, {
		indent: itemIndent,
		inFlow: true,
		type: null
	});
	let reqNewline = false;
	let linesAtValue = 0;
	const lines = [];
	for (let i = 0; i < items.length; ++i) {
		const item = items[i];
		let comment = null;
		if (isNode(item)) {
			if (item.spaceBefore) lines.push("");
			addCommentBefore(ctx, lines, item.commentBefore, false);
			if (item.comment) comment = item.comment;
		} else if (isPair(item)) {
			const ik = isNode(item.key) ? item.key : null;
			if (ik) {
				if (ik.spaceBefore) lines.push("");
				addCommentBefore(ctx, lines, ik.commentBefore, false);
				if (ik.comment) reqNewline = true;
			}
			const iv = isNode(item.value) ? item.value : null;
			if (iv) {
				if (iv.comment) comment = iv.comment;
				if (iv.commentBefore) reqNewline = true;
			} else if (item.value == null && ik?.comment) comment = ik.comment;
		}
		if (comment) reqNewline = true;
		let str = stringify(item, itemCtx, () => comment = null);
		reqNewline || (reqNewline = lines.length > linesAtValue || str.includes("\n"));
		if (i < items.length - 1) str += ",";
		else if (ctx.options.trailingComma) {
			if (ctx.options.lineWidth > 0) reqNewline || (reqNewline = lines.reduce((sum, line) => sum + line.length + 2, 2) + (str.length + 2) > ctx.options.lineWidth);
			if (reqNewline) str += ",";
		}
		if (comment) str += lineComment(str, itemIndent, commentString(comment));
		lines.push(str);
		linesAtValue = lines.length;
	}
	const { start, end } = flowChars;
	if (lines.length === 0) return start + end;
	else {
		if (!reqNewline) {
			const len = lines.reduce((sum, line) => sum + line.length + 2, 2);
			reqNewline = ctx.options.lineWidth > 0 && len > ctx.options.lineWidth;
		}
		if (reqNewline) {
			let str = start;
			for (const line of lines) str += line ? `\n${indentStep}${indent}${line}` : "\n";
			return `${str}\n${indent}${end}`;
		} else return `${start}${fcPadding}${lines.join(" ")}${fcPadding}${end}`;
	}
}
function addCommentBefore({ indent, options: { commentString } }, lines, comment, chompKeep) {
	if (comment && chompKeep) comment = comment.replace(/^\n+/, "");
	if (comment) {
		const ic = indentComment(commentString(comment), indent);
		lines.push(ic.trimStart());
	}
}
// node_modules/yaml/browser/dist/nodes/YAMLMap.js
function findPair(items, key) {
	const k = isScalar(key) ? key.value : key;
	for (const it of items) if (isPair(it)) {
		if (it.key === key || it.key === k) return it;
		if (isScalar(it.key) && it.key.value === k) return it;
	}
}
var YAMLMap = class extends Collection {
	static get tagName() {
		return "tag:yaml.org,2002:map";
	}
	constructor(schema) {
		super(MAP, schema);
		this.items = [];
	}
	/**
	* A generic collection parsing method that can be extended
	* to other node classes that inherit from YAMLMap
	*/
	static from(schema, obj, ctx) {
		const { keepUndefined, replacer } = ctx;
		const map = new this(schema);
		const add = (key, value) => {
			if (typeof replacer === "function") value = replacer.call(obj, key, value);
			else if (Array.isArray(replacer) && !replacer.includes(key)) return;
			if (value !== void 0 || keepUndefined) map.items.push(createPair(key, value, ctx));
		};
		if (obj instanceof Map) for (const [key, value] of obj) add(key, value);
		else if (obj && typeof obj === "object") for (const key of Object.keys(obj)) add(key, obj[key]);
		if (typeof schema.sortMapEntries === "function") map.items.sort(schema.sortMapEntries);
		return map;
	}
	/**
	* Adds a value to the collection.
	*
	* @param overwrite - If not set `true`, using a key that is already in the
	*   collection will throw. Otherwise, overwrites the previous value.
	*/
	add(pair, overwrite) {
		let _pair;
		if (isPair(pair)) _pair = pair;
		else if (!pair || typeof pair !== "object" || !("key" in pair)) _pair = new Pair(pair, pair?.value);
		else _pair = new Pair(pair.key, pair.value);
		const prev = findPair(this.items, _pair.key);
		const sortEntries = this.schema?.sortMapEntries;
		if (prev) {
			if (!overwrite) throw new Error(`Key ${_pair.key} already set`);
			if (isScalar(prev.value) && isScalarValue(_pair.value)) prev.value.value = _pair.value;
			else prev.value = _pair.value;
		} else if (sortEntries) {
			const i = this.items.findIndex((item) => sortEntries(_pair, item) < 0);
			if (i === -1) this.items.push(_pair);
			else this.items.splice(i, 0, _pair);
		} else this.items.push(_pair);
	}
	delete(key) {
		const it = findPair(this.items, key);
		if (!it) return false;
		return this.items.splice(this.items.indexOf(it), 1).length > 0;
	}
	get(key, keepScalar) {
		const node = findPair(this.items, key)?.value;
		return (!keepScalar && isScalar(node) ? node.value : node) ?? void 0;
	}
	has(key) {
		return !!findPair(this.items, key);
	}
	set(key, value) {
		this.add(new Pair(key, value), true);
	}
	/**
	* @param ctx - Conversion context, originally set in Document#toJS()
	* @param {Class} Type - If set, forces the returned collection type
	* @returns Instance of Type, Map, or Object
	*/
	toJSON(_, ctx, Type) {
		const map = Type ? new Type() : ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
		if (ctx?.onCreate) ctx.onCreate(map);
		for (const item of this.items) addPairToJSMap(ctx, map, item);
		return map;
	}
	toString(ctx, onComment, onChompKeep) {
		if (!ctx) return JSON.stringify(this);
		for (const item of this.items) if (!isPair(item)) throw new Error(`Map items must all be pairs; found ${JSON.stringify(item)} instead`);
		if (!ctx.allNullValues && this.hasAllNullValues(false)) ctx = Object.assign({}, ctx, { allNullValues: true });
		return stringifyCollection(this, ctx, {
			blockItemPrefix: "",
			flowChars: {
				start: "{",
				end: "}"
			},
			itemIndent: ctx.indent || "",
			onChompKeep,
			onComment
		});
	}
};
// node_modules/yaml/browser/dist/schema/common/map.js
const map = {
	collection: "map",
	default: true,
	nodeClass: YAMLMap,
	tag: "tag:yaml.org,2002:map",
	resolve(map, onError) {
		if (!isMap(map)) onError("Expected a mapping for this tag");
		return map;
	},
	createNode: (schema, obj, ctx) => YAMLMap.from(schema, obj, ctx)
};
// node_modules/yaml/browser/dist/nodes/YAMLSeq.js
var YAMLSeq = class extends Collection {
	static get tagName() {
		return "tag:yaml.org,2002:seq";
	}
	constructor(schema) {
		super(SEQ, schema);
		this.items = [];
	}
	add(value) {
		this.items.push(value);
	}
	/**
	* Removes a value from the collection.
	*
	* `key` must contain a representation of an integer for this to succeed.
	* It may be wrapped in a `Scalar`.
	*
	* @returns `true` if the item was found and removed.
	*/
	delete(key) {
		const idx = asItemIndex(key);
		if (typeof idx !== "number") return false;
		return this.items.splice(idx, 1).length > 0;
	}
	get(key, keepScalar) {
		const idx = asItemIndex(key);
		if (typeof idx !== "number") return void 0;
		const it = this.items[idx];
		return !keepScalar && isScalar(it) ? it.value : it;
	}
	/**
	* Checks if the collection includes a value with the key `key`.
	*
	* `key` must contain a representation of an integer for this to succeed.
	* It may be wrapped in a `Scalar`.
	*/
	has(key) {
		const idx = asItemIndex(key);
		return typeof idx === "number" && idx < this.items.length;
	}
	/**
	* Sets a value in this collection. For `!!set`, `value` needs to be a
	* boolean to add/remove the item from the set.
	*
	* If `key` does not contain a representation of an integer, this will throw.
	* It may be wrapped in a `Scalar`.
	*/
	set(key, value) {
		const idx = asItemIndex(key);
		if (typeof idx !== "number") throw new Error(`Expected a valid index, not ${key}.`);
		const prev = this.items[idx];
		if (isScalar(prev) && isScalarValue(value)) prev.value = value;
		else this.items[idx] = value;
	}
	toJSON(_, ctx) {
		const seq = [];
		if (ctx?.onCreate) ctx.onCreate(seq);
		let i = 0;
		for (const item of this.items) seq.push(toJS(item, String(i++), ctx));
		return seq;
	}
	toString(ctx, onComment, onChompKeep) {
		if (!ctx) return JSON.stringify(this);
		return stringifyCollection(this, ctx, {
			blockItemPrefix: "- ",
			flowChars: {
				start: "[",
				end: "]"
			},
			itemIndent: (ctx.indent || "") + "  ",
			onChompKeep,
			onComment
		});
	}
	static from(schema, obj, ctx) {
		const { replacer } = ctx;
		const seq = new this(schema);
		if (obj && Symbol.iterator in Object(obj)) {
			let i = 0;
			for (let it of obj) {
				if (typeof replacer === "function") {
					const key = obj instanceof Set ? it : String(i++);
					it = replacer.call(obj, key, it);
				}
				seq.items.push(createNode(it, void 0, ctx));
			}
		}
		return seq;
	}
};
function asItemIndex(key) {
	let idx = isScalar(key) ? key.value : key;
	if (idx && typeof idx === "string") idx = Number(idx);
	return typeof idx === "number" && Number.isInteger(idx) && idx >= 0 ? idx : null;
}
// node_modules/yaml/browser/dist/schema/common/seq.js
const seq = {
	collection: "seq",
	default: true,
	nodeClass: YAMLSeq,
	tag: "tag:yaml.org,2002:seq",
	resolve(seq, onError) {
		if (!isSeq(seq)) onError("Expected a sequence for this tag");
		return seq;
	},
	createNode: (schema, obj, ctx) => YAMLSeq.from(schema, obj, ctx)
};
// node_modules/yaml/browser/dist/schema/common/string.js
const string = {
	identify: (value) => typeof value === "string",
	default: true,
	tag: "tag:yaml.org,2002:str",
	resolve: (str) => str,
	stringify(item, ctx, onComment, onChompKeep) {
		ctx = Object.assign({ actualString: true }, ctx);
		return stringifyString(item, ctx, onComment, onChompKeep);
	}
};
// node_modules/yaml/browser/dist/schema/common/null.js
const nullTag = {
	identify: (value) => value == null,
	createNode: () => new Scalar(null),
	default: true,
	tag: "tag:yaml.org,2002:null",
	test: /^(?:~|[Nn]ull|NULL)?$/,
	resolve: () => new Scalar(null),
	stringify: ({ source }, ctx) => typeof source === "string" && nullTag.test.test(source) ? source : ctx.options.nullStr
};
// node_modules/yaml/browser/dist/schema/core/bool.js
const boolTag = {
	identify: (value) => typeof value === "boolean",
	default: true,
	tag: "tag:yaml.org,2002:bool",
	test: /^(?:[Tt]rue|TRUE|[Ff]alse|FALSE)$/,
	resolve: (str) => new Scalar(str[0] === "t" || str[0] === "T"),
	stringify({ source, value }, ctx) {
		if (source && boolTag.test.test(source)) {
			if (value === (source[0] === "t" || source[0] === "T")) return source;
		}
		return value ? ctx.options.trueStr : ctx.options.falseStr;
	}
};
// node_modules/yaml/browser/dist/stringify/stringifyNumber.js
function stringifyNumber({ format, minFractionDigits, tag, value }) {
	if (typeof value === "bigint") return String(value);
	const num = typeof value === "number" ? value : Number(value);
	if (!isFinite(num)) return isNaN(num) ? ".nan" : num < 0 ? "-.inf" : ".inf";
	let n = Object.is(value, -0) ? "-0" : JSON.stringify(value);
	if (!format && minFractionDigits && (!tag || tag === "tag:yaml.org,2002:float") && /^-?\d/.test(n) && !n.includes("e")) {
		let i = n.indexOf(".");
		if (i < 0) {
			i = n.length;
			n += ".";
		}
		let d = minFractionDigits - (n.length - i - 1);
		while (d-- > 0) n += "0";
	}
	return n;
}
// node_modules/yaml/browser/dist/schema/core/float.js
const floatNaN$1 = {
	identify: (value) => typeof value === "number",
	default: true,
	tag: "tag:yaml.org,2002:float",
	test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
	resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
	stringify: stringifyNumber
};
const floatExp$1 = {
	identify: (value) => typeof value === "number",
	default: true,
	tag: "tag:yaml.org,2002:float",
	format: "EXP",
	test: /^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)[eE][-+]?[0-9]+$/,
	resolve: (str) => parseFloat(str),
	stringify(node) {
		const num = Number(node.value);
		return isFinite(num) ? num.toExponential() : stringifyNumber(node);
	}
};
const float$1 = {
	identify: (value) => typeof value === "number",
	default: true,
	tag: "tag:yaml.org,2002:float",
	test: /^[-+]?(?:\.[0-9]+|[0-9]+\.[0-9]*)$/,
	resolve(str) {
		const node = new Scalar(parseFloat(str));
		const dot = str.indexOf(".");
		if (dot !== -1 && str[str.length - 1] === "0") node.minFractionDigits = str.length - dot - 1;
		return node;
	},
	stringify: stringifyNumber
};
// node_modules/yaml/browser/dist/schema/core/int.js
const intIdentify$2 = (value) => typeof value === "bigint" || Number.isInteger(value);
const intResolve$1 = (str, offset, radix, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str.substring(offset), radix);
function intStringify$1(node, radix, prefix) {
	const { value } = node;
	if (intIdentify$2(value) && value >= 0) return prefix + value.toString(radix);
	return stringifyNumber(node);
}
const intOct$1 = {
	identify: (value) => intIdentify$2(value) && value >= 0,
	default: true,
	tag: "tag:yaml.org,2002:int",
	format: "OCT",
	test: /^0o[0-7]+$/,
	resolve: (str, _onError, opt) => intResolve$1(str, 2, 8, opt),
	stringify: (node) => intStringify$1(node, 8, "0o")
};
const int$1 = {
	identify: intIdentify$2,
	default: true,
	tag: "tag:yaml.org,2002:int",
	test: /^[-+]?[0-9]+$/,
	resolve: (str, _onError, opt) => intResolve$1(str, 0, 10, opt),
	stringify: stringifyNumber
};
const intHex$1 = {
	identify: (value) => intIdentify$2(value) && value >= 0,
	default: true,
	tag: "tag:yaml.org,2002:int",
	format: "HEX",
	test: /^0x[0-9a-fA-F]+$/,
	resolve: (str, _onError, opt) => intResolve$1(str, 2, 16, opt),
	stringify: (node) => intStringify$1(node, 16, "0x")
};
// node_modules/yaml/browser/dist/schema/core/schema.js
const schema$2 = [
	map,
	seq,
	string,
	nullTag,
	boolTag,
	intOct$1,
	int$1,
	intHex$1,
	floatNaN$1,
	floatExp$1,
	float$1
];
// node_modules/yaml/browser/dist/schema/json/schema.js
function intIdentify$1(value) {
	return typeof value === "bigint" || Number.isInteger(value);
}
const stringifyJSON = ({ value }) => JSON.stringify(value);
const jsonScalars = [
	{
		identify: (value) => typeof value === "string",
		default: true,
		tag: "tag:yaml.org,2002:str",
		resolve: (str) => str,
		stringify: stringifyJSON
	},
	{
		identify: (value) => value == null,
		createNode: () => new Scalar(null),
		default: true,
		tag: "tag:yaml.org,2002:null",
		test: /^null$/,
		resolve: () => null,
		stringify: stringifyJSON
	},
	{
		identify: (value) => typeof value === "boolean",
		default: true,
		tag: "tag:yaml.org,2002:bool",
		test: /^true$|^false$/,
		resolve: (str) => str === "true",
		stringify: stringifyJSON
	},
	{
		identify: intIdentify$1,
		default: true,
		tag: "tag:yaml.org,2002:int",
		test: /^-?(?:0|[1-9][0-9]*)$/,
		resolve: (str, _onError, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str, 10),
		stringify: ({ value }) => intIdentify$1(value) ? value.toString() : JSON.stringify(value)
	},
	{
		identify: (value) => typeof value === "number",
		default: true,
		tag: "tag:yaml.org,2002:float",
		test: /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]*)?(?:[eE][-+]?[0-9]+)?$/,
		resolve: (str) => parseFloat(str),
		stringify: stringifyJSON
	}
];
const schema$1 = [map, seq].concat(jsonScalars, {
	default: true,
	tag: "",
	test: /^/,
	resolve(str, onError) {
		onError(`Unresolved plain scalar ${JSON.stringify(str)}`);
		return str;
	}
});
// node_modules/yaml/browser/dist/schema/yaml-1.1/binary.js
const binary = {
	identify: (value) => value instanceof Uint8Array,
	default: false,
	tag: "tag:yaml.org,2002:binary",
	/**
	* Returns a Buffer in node and an Uint8Array in browsers
	*
	* To use the resulting buffer as an image, you'll want to do something like:
	*
	*   const blob = new Blob([buffer], { type: 'image/jpeg' })
	*   document.querySelector('#photo').src = URL.createObjectURL(blob)
	*/
	resolve(src, onError) {
		if (typeof atob === "function") {
			const str = atob(src.replace(/[\n\r]/g, ""));
			const buffer = new Uint8Array(str.length);
			for (let i = 0; i < str.length; ++i) buffer[i] = str.charCodeAt(i);
			return buffer;
		} else {
			onError("This environment does not support reading binary tags; either Buffer or atob is required");
			return src;
		}
	},
	stringify({ comment, type, value }, ctx, onComment, onChompKeep) {
		if (!value) return "";
		const buf = value;
		let str;
		if (typeof btoa === "function") {
			let s = "";
			for (let i = 0; i < buf.length; ++i) s += String.fromCharCode(buf[i]);
			str = btoa(s);
		} else throw new Error("This environment does not support writing binary tags; either Buffer or btoa is required");
		type ?? (type = Scalar.BLOCK_LITERAL);
		if (type !== Scalar.QUOTE_DOUBLE) {
			const lineWidth = Math.max(ctx.options.lineWidth - ctx.indent.length, ctx.options.minContentWidth);
			const n = Math.ceil(str.length / lineWidth);
			const lines = new Array(n);
			for (let i = 0, o = 0; i < n; ++i, o += lineWidth) lines[i] = str.substr(o, lineWidth);
			str = lines.join(type === Scalar.BLOCK_LITERAL ? "\n" : " ");
		}
		return stringifyString({
			comment,
			type,
			value: str
		}, ctx, onComment, onChompKeep);
	}
};
// node_modules/yaml/browser/dist/schema/yaml-1.1/pairs.js
function resolvePairs(seq, onError) {
	if (isSeq(seq)) for (let i = 0; i < seq.items.length; ++i) {
		let item = seq.items[i];
		if (isPair(item)) continue;
		else if (isMap(item)) {
			if (item.items.length > 1) onError("Each pair must have its own sequence indicator");
			const pair = item.items[0] || new Pair(new Scalar(null));
			if (item.commentBefore) pair.key.commentBefore = pair.key.commentBefore ? `${item.commentBefore}\n${pair.key.commentBefore}` : item.commentBefore;
			if (item.comment) {
				const cn = pair.value ?? pair.key;
				cn.comment = cn.comment ? `${item.comment}\n${cn.comment}` : item.comment;
			}
			item = pair;
		}
		seq.items[i] = isPair(item) ? item : new Pair(item);
	}
	else onError("Expected a sequence for this tag");
	return seq;
}
function createPairs(schema, iterable, ctx) {
	const { replacer } = ctx;
	const pairs = new YAMLSeq(schema);
	pairs.tag = "tag:yaml.org,2002:pairs";
	let i = 0;
	if (iterable && Symbol.iterator in Object(iterable)) for (let it of iterable) {
		if (typeof replacer === "function") it = replacer.call(iterable, String(i++), it);
		let key, value;
		if (Array.isArray(it)) {
			if (it.length === 2) {
				key = it[0];
				value = it[1];
			} else throw new TypeError(`Expected [key, value] tuple: ${it}`);
		} else if (it && it instanceof Object) {
			const keys = Object.keys(it);
			if (keys.length === 1) {
				key = keys[0];
				value = it[key];
			} else throw new TypeError(`Expected tuple with one key, not ${keys.length} keys`);
		} else key = it;
		pairs.items.push(createPair(key, value, ctx));
	}
	return pairs;
}
const pairs = {
	collection: "seq",
	default: false,
	tag: "tag:yaml.org,2002:pairs",
	resolve: resolvePairs,
	createNode: createPairs
};
// node_modules/yaml/browser/dist/schema/yaml-1.1/omap.js
var YAMLOMap = class YAMLOMap extends YAMLSeq {
	constructor() {
		super();
		this.add = YAMLMap.prototype.add.bind(this);
		this.delete = YAMLMap.prototype.delete.bind(this);
		this.get = YAMLMap.prototype.get.bind(this);
		this.has = YAMLMap.prototype.has.bind(this);
		this.set = YAMLMap.prototype.set.bind(this);
		this.tag = YAMLOMap.tag;
	}
	/**
	* If `ctx` is given, the return type is actually `Map<unknown, unknown>`,
	* but TypeScript won't allow widening the signature of a child method.
	*/
	toJSON(_, ctx) {
		if (!ctx) return super.toJSON(_);
		const map = /* @__PURE__ */ new Map();
		if (ctx?.onCreate) ctx.onCreate(map);
		for (const pair of this.items) {
			let key, value;
			if (isPair(pair)) {
				key = toJS(pair.key, "", ctx);
				value = toJS(pair.value, key, ctx);
			} else key = toJS(pair, "", ctx);
			if (map.has(key)) throw new Error("Ordered maps must not include duplicate keys");
			map.set(key, value);
		}
		return map;
	}
	static from(schema, iterable, ctx) {
		const pairs = createPairs(schema, iterable, ctx);
		const omap = new this();
		omap.items = pairs.items;
		return omap;
	}
};
YAMLOMap.tag = "tag:yaml.org,2002:omap";
const omap = {
	collection: "seq",
	identify: (value) => value instanceof Map,
	nodeClass: YAMLOMap,
	default: false,
	tag: "tag:yaml.org,2002:omap",
	resolve(seq, onError) {
		const pairs = resolvePairs(seq, onError);
		const seenKeys = [];
		for (const { key } of pairs.items) if (isScalar(key)) {
			if (seenKeys.includes(key.value)) onError(`Ordered maps must not include duplicate keys: ${key.value}`);
			else seenKeys.push(key.value);
		}
		return Object.assign(new YAMLOMap(), pairs);
	},
	createNode: (schema, iterable, ctx) => YAMLOMap.from(schema, iterable, ctx)
};
// node_modules/yaml/browser/dist/schema/yaml-1.1/bool.js
function boolStringify({ value, source }, ctx) {
	if (source && (value ? trueTag : falseTag).test.test(source)) return source;
	return value ? ctx.options.trueStr : ctx.options.falseStr;
}
const trueTag = {
	identify: (value) => value === true,
	default: true,
	tag: "tag:yaml.org,2002:bool",
	test: /^(?:Y|y|[Yy]es|YES|[Tt]rue|TRUE|[Oo]n|ON)$/,
	resolve: () => new Scalar(true),
	stringify: boolStringify
};
const falseTag = {
	identify: (value) => value === false,
	default: true,
	tag: "tag:yaml.org,2002:bool",
	test: /^(?:N|n|[Nn]o|NO|[Ff]alse|FALSE|[Oo]ff|OFF)$/,
	resolve: () => new Scalar(false),
	stringify: boolStringify
};
// node_modules/yaml/browser/dist/schema/yaml-1.1/float.js
const floatNaN = {
	identify: (value) => typeof value === "number",
	default: true,
	tag: "tag:yaml.org,2002:float",
	test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
	resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
	stringify: stringifyNumber
};
const floatExp = {
	identify: (value) => typeof value === "number",
	default: true,
	tag: "tag:yaml.org,2002:float",
	format: "EXP",
	test: /^[-+]?(?:[0-9][0-9_]*)?(?:\.[0-9_]*)?[eE][-+]?[0-9]+$/,
	resolve: (str) => parseFloat(str.replace(/_/g, "")),
	stringify(node) {
		const num = Number(node.value);
		return isFinite(num) ? num.toExponential() : stringifyNumber(node);
	}
};
const float = {
	identify: (value) => typeof value === "number",
	default: true,
	tag: "tag:yaml.org,2002:float",
	test: /^[-+]?(?:[0-9][0-9_]*)?\.[0-9_]*$/,
	resolve(str) {
		const node = new Scalar(parseFloat(str.replace(/_/g, "")));
		const dot = str.indexOf(".");
		if (dot !== -1) {
			const f = str.substring(dot + 1).replace(/_/g, "");
			if (f[f.length - 1] === "0") node.minFractionDigits = f.length;
		}
		return node;
	},
	stringify: stringifyNumber
};
// node_modules/yaml/browser/dist/schema/yaml-1.1/int.js
const intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
function intResolve(str, offset, radix, { intAsBigInt }) {
	const sign = str[0];
	if (sign === "-" || sign === "+") offset += 1;
	str = str.substring(offset).replace(/_/g, "");
	if (intAsBigInt) {
		switch (radix) {
			case 2:
				str = `0b${str}`;
				break;
			case 8:
				str = `0o${str}`;
				break;
			case 16: str = `0x${str}`;
		}
		const n = BigInt(str);
		return sign === "-" ? BigInt(-1) * n : n;
	}
	const n = parseInt(str, radix);
	return sign === "-" ? -1 * n : n;
}
function intStringify(node, radix, prefix) {
	const { value } = node;
	if (intIdentify(value)) {
		const str = value.toString(radix);
		return value < 0 ? "-" + prefix + str.substr(1) : prefix + str;
	}
	return stringifyNumber(node);
}
const intBin = {
	identify: intIdentify,
	default: true,
	tag: "tag:yaml.org,2002:int",
	format: "BIN",
	test: /^[-+]?0b[0-1_]+$/,
	resolve: (str, _onError, opt) => intResolve(str, 2, 2, opt),
	stringify: (node) => intStringify(node, 2, "0b")
};
const intOct = {
	identify: intIdentify,
	default: true,
	tag: "tag:yaml.org,2002:int",
	format: "OCT",
	test: /^[-+]?0[0-7_]+$/,
	resolve: (str, _onError, opt) => intResolve(str, 1, 8, opt),
	stringify: (node) => intStringify(node, 8, "0")
};
const int = {
	identify: intIdentify,
	default: true,
	tag: "tag:yaml.org,2002:int",
	test: /^[-+]?[0-9][0-9_]*$/,
	resolve: (str, _onError, opt) => intResolve(str, 0, 10, opt),
	stringify: stringifyNumber
};
const intHex = {
	identify: intIdentify,
	default: true,
	tag: "tag:yaml.org,2002:int",
	format: "HEX",
	test: /^[-+]?0x[0-9a-fA-F_]+$/,
	resolve: (str, _onError, opt) => intResolve(str, 2, 16, opt),
	stringify: (node) => intStringify(node, 16, "0x")
};
// node_modules/yaml/browser/dist/schema/yaml-1.1/set.js
var YAMLSet = class YAMLSet extends YAMLMap {
	constructor(schema) {
		super(schema);
		this.tag = YAMLSet.tag;
	}
	add(key) {
		let pair;
		if (isPair(key)) pair = key;
		else if (key && typeof key === "object" && "key" in key && "value" in key && key.value === null) pair = new Pair(key.key, null);
		else pair = new Pair(key, null);
		if (!findPair(this.items, pair.key)) this.items.push(pair);
	}
	/**
	* If `keepPair` is `true`, returns the Pair matching `key`.
	* Otherwise, returns the value of that Pair's key.
	*/
	get(key, keepPair) {
		const pair = findPair(this.items, key);
		return !keepPair && isPair(pair) ? isScalar(pair.key) ? pair.key.value : pair.key : pair;
	}
	set(key, value) {
		if (typeof value !== "boolean") throw new Error(`Expected boolean value for set(key, value) in a YAML set, not ${typeof value}`);
		const prev = findPair(this.items, key);
		if (prev && !value) this.items.splice(this.items.indexOf(prev), 1);
		else if (!prev && value) this.items.push(new Pair(key));
	}
	toJSON(_, ctx) {
		return super.toJSON(_, ctx, Set);
	}
	toString(ctx, onComment, onChompKeep) {
		if (!ctx) return JSON.stringify(this);
		if (this.hasAllNullValues(true)) return super.toString(Object.assign({}, ctx, { allNullValues: true }), onComment, onChompKeep);
		else throw new Error("Set items must all have null values");
	}
	static from(schema, iterable, ctx) {
		const { replacer } = ctx;
		const set = new this(schema);
		if (iterable && Symbol.iterator in Object(iterable)) for (let value of iterable) {
			if (typeof replacer === "function") value = replacer.call(iterable, value, value);
			set.items.push(createPair(value, null, ctx));
		}
		return set;
	}
};
YAMLSet.tag = "tag:yaml.org,2002:set";
const set = {
	collection: "map",
	identify: (value) => value instanceof Set,
	nodeClass: YAMLSet,
	default: false,
	tag: "tag:yaml.org,2002:set",
	createNode: (schema, iterable, ctx) => YAMLSet.from(schema, iterable, ctx),
	resolve(map, onError) {
		if (isMap(map)) {
			if (map.hasAllNullValues(true)) return Object.assign(new YAMLSet(), map);
			else onError("Set items must all have null values");
		} else onError("Expected a mapping for this tag");
		return map;
	}
};
// node_modules/yaml/browser/dist/schema/yaml-1.1/timestamp.js
/** Internal types handle bigint as number, because TS can't figure it out. */
function parseSexagesimal(str, asBigInt) {
	const sign = str[0];
	const parts = sign === "-" || sign === "+" ? str.substring(1) : str;
	const num = (n) => asBigInt ? BigInt(n) : Number(n);
	const res = parts.replace(/_/g, "").split(":").reduce((res, p) => res * num(60) + num(p), num(0));
	return sign === "-" ? num(-1) * res : res;
}
/**
* hhhh:mm:ss.sss
*
* Internal types handle bigint as number, because TS can't figure it out.
*/
function stringifySexagesimal(node) {
	let { value } = node;
	let num = (n) => n;
	if (typeof value === "bigint") num = (n) => BigInt(n);
	else if (isNaN(value) || !isFinite(value)) return stringifyNumber(node);
	let sign = "";
	if (value < 0) {
		sign = "-";
		value *= num(-1);
	}
	const _60 = num(60);
	const parts = [value % _60];
	if (value < 60) parts.unshift(0);
	else {
		value = (value - parts[0]) / _60;
		parts.unshift(value % _60);
		if (value >= 60) {
			value = (value - parts[0]) / _60;
			parts.unshift(value);
		}
	}
	return sign + parts.map((n) => String(n).padStart(2, "0")).join(":").replace(/000000\d*$/, "");
}
const intTime = {
	identify: (value) => typeof value === "bigint" || Number.isInteger(value),
	default: true,
	tag: "tag:yaml.org,2002:int",
	format: "TIME",
	test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+$/,
	resolve: (str, _onError, { intAsBigInt }) => parseSexagesimal(str, intAsBigInt),
	stringify: stringifySexagesimal
};
const floatTime = {
	identify: (value) => typeof value === "number",
	default: true,
	tag: "tag:yaml.org,2002:float",
	format: "TIME",
	test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\.[0-9_]*$/,
	resolve: (str) => parseSexagesimal(str, false),
	stringify: stringifySexagesimal
};
const timestamp = {
	identify: (value) => value instanceof Date,
	default: true,
	tag: "tag:yaml.org,2002:timestamp",
	test: RegExp("^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})(?:(?:t|T|[ \\t]+)([0-9]{1,2}):([0-9]{1,2}):([0-9]{1,2}(\\.[0-9]+)?)(?:[ \\t]*(Z|[-+][012]?[0-9](?::[0-9]{2})?))?)?$"),
	resolve(str) {
		const match = str.match(timestamp.test);
		if (!match) throw new Error("!!timestamp expects a date, starting with yyyy-mm-dd");
		const [, year, month, day, hour, minute, second] = match.map(Number);
		const millisec = match[7] ? Number((match[7] + "00").substr(1, 3)) : 0;
		let date = Date.UTC(year, month - 1, day, hour || 0, minute || 0, second || 0, millisec);
		const tz = match[8];
		if (tz && tz !== "Z") {
			let d = parseSexagesimal(tz, false);
			if (Math.abs(d) < 30) d *= 60;
			date -= 6e4 * d;
		}
		return new Date(date);
	},
	stringify: ({ value }) => value?.toISOString().replace(/(T00:00:00)?\.000Z$/, "") ?? ""
};
// node_modules/yaml/browser/dist/schema/yaml-1.1/schema.js
const schema = [
	map,
	seq,
	string,
	nullTag,
	trueTag,
	falseTag,
	intBin,
	intOct,
	int,
	intHex,
	floatNaN,
	floatExp,
	float,
	binary,
	merge,
	omap,
	pairs,
	set,
	intTime,
	floatTime,
	timestamp
];
// node_modules/yaml/browser/dist/schema/tags.js
const schemas = /* @__PURE__ */ new Map([
	["core", schema$2],
	["failsafe", [
		map,
		seq,
		string
	]],
	["json", schema$1],
	["yaml11", schema],
	["yaml-1.1", schema]
]);
const tagsByName = {
	binary,
	bool: boolTag,
	float: float$1,
	floatExp: floatExp$1,
	floatNaN: floatNaN$1,
	floatTime,
	int: int$1,
	intHex: intHex$1,
	intOct: intOct$1,
	intTime,
	map,
	merge,
	null: nullTag,
	omap,
	pairs,
	seq,
	set,
	timestamp
};
const coreKnownTags = {
	"tag:yaml.org,2002:binary": binary,
	"tag:yaml.org,2002:merge": merge,
	"tag:yaml.org,2002:omap": omap,
	"tag:yaml.org,2002:pairs": pairs,
	"tag:yaml.org,2002:set": set,
	"tag:yaml.org,2002:timestamp": timestamp
};
function getTags(customTags, schemaName, addMergeTag) {
	const schemaTags = schemas.get(schemaName);
	if (schemaTags && !customTags) return addMergeTag && !schemaTags.includes(merge) ? schemaTags.concat(merge) : schemaTags.slice();
	let tags = schemaTags;
	if (!tags) {
		if (Array.isArray(customTags)) tags = [];
		else {
			const keys = Array.from(schemas.keys()).filter((key) => key !== "yaml11").map((key) => JSON.stringify(key)).join(", ");
			throw new Error(`Unknown schema "${schemaName}"; use one of ${keys} or define customTags array`);
		}
	}
	if (Array.isArray(customTags)) for (const tag of customTags) tags = tags.concat(tag);
	else if (typeof customTags === "function") tags = customTags(tags.slice());
	if (addMergeTag) tags = tags.concat(merge);
	return tags.reduce((tags, tag) => {
		const tagObj = typeof tag === "string" ? tagsByName[tag] : tag;
		if (!tagObj) {
			const tagName = JSON.stringify(tag);
			const keys = Object.keys(tagsByName).map((key) => JSON.stringify(key)).join(", ");
			throw new Error(`Unknown custom tag ${tagName}; use one of ${keys}`);
		}
		if (!tags.includes(tagObj)) tags.push(tagObj);
		return tags;
	}, []);
}
// node_modules/yaml/browser/dist/schema/Schema.js
const sortMapEntriesByKey = (a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
var Schema = class Schema {
	constructor({ compat, customTags, merge, resolveKnownTags, schema, sortMapEntries, toStringDefaults }) {
		this.compat = Array.isArray(compat) ? getTags(compat, "compat") : compat ? getTags(null, compat) : null;
		this.name = typeof schema === "string" && schema || "core";
		this.knownTags = resolveKnownTags ? coreKnownTags : {};
		this.tags = getTags(customTags, this.name, merge);
		this.toStringOptions = toStringDefaults ?? null;
		Object.defineProperty(this, MAP, { value: map });
		Object.defineProperty(this, SCALAR$1, { value: string });
		Object.defineProperty(this, SEQ, { value: seq });
		this.sortMapEntries = typeof sortMapEntries === "function" ? sortMapEntries : sortMapEntries === true ? sortMapEntriesByKey : null;
	}
	clone() {
		const copy = Object.create(Schema.prototype, Object.getOwnPropertyDescriptors(this));
		copy.tags = this.tags.slice();
		return copy;
	}
};
// node_modules/yaml/browser/dist/stringify/stringifyDocument.js
function stringifyDocument(doc, options) {
	const lines = [];
	let hasDirectives = options.directives === true;
	if (options.directives !== false && doc.directives) {
		const dir = doc.directives.toString(doc);
		if (dir) {
			lines.push(dir);
			hasDirectives = true;
		} else if (doc.directives.docStart) hasDirectives = true;
	}
	if (hasDirectives) lines.push("---");
	const ctx = createStringifyContext(doc, options);
	const { commentString } = ctx.options;
	if (doc.commentBefore) {
		if (lines.length !== 1) lines.unshift("");
		const cs = commentString(doc.commentBefore);
		lines.unshift(indentComment(cs, ""));
	}
	let chompKeep = false;
	let contentComment = null;
	if (doc.contents) {
		if (isNode(doc.contents)) {
			if (doc.contents.spaceBefore && hasDirectives) lines.push("");
			if (doc.contents.commentBefore) {
				const cs = commentString(doc.contents.commentBefore);
				lines.push(indentComment(cs, ""));
			}
			ctx.forceBlockIndent = !!doc.comment;
			contentComment = doc.contents.comment;
		}
		const onChompKeep = contentComment ? void 0 : () => chompKeep = true;
		let body = stringify(doc.contents, ctx, () => contentComment = null, onChompKeep);
		if (contentComment) body += lineComment(body, "", commentString(contentComment));
		if ((body[0] === "|" || body[0] === ">") && lines[lines.length - 1] === "---") lines[lines.length - 1] = `--- ${body}`;
		else lines.push(body);
	} else lines.push(stringify(doc.contents, ctx));
	if (doc.directives?.docEnd) {
		if (doc.comment) {
			const cs = commentString(doc.comment);
			if (cs.includes("\n")) {
				lines.push("...");
				lines.push(indentComment(cs, ""));
			} else lines.push(`... ${cs}`);
		} else lines.push("...");
	} else {
		let dc = doc.comment;
		if (dc && chompKeep) dc = dc.replace(/^\n+/, "");
		if (dc) {
			if ((!chompKeep || contentComment) && lines[lines.length - 1] !== "") lines.push("");
			lines.push(indentComment(commentString(dc), ""));
		}
	}
	return lines.join("\n") + "\n";
}
// node_modules/yaml/browser/dist/doc/Document.js
var Document = class Document {
	constructor(value, replacer, options) {
		/** A comment before this Document */
		this.commentBefore = null;
		/** A comment immediately after this Document */
		this.comment = null;
		/** Errors encountered during parsing. */
		this.errors = [];
		/** Warnings encountered during parsing. */
		this.warnings = [];
		Object.defineProperty(this, NODE_TYPE, { value: DOC });
		let _replacer = null;
		if (typeof replacer === "function" || Array.isArray(replacer)) _replacer = replacer;
		else if (options === void 0 && replacer) {
			options = replacer;
			replacer = void 0;
		}
		const opt = Object.assign({
			intAsBigInt: false,
			keepSourceTokens: false,
			logLevel: "warn",
			prettyErrors: true,
			strict: true,
			stringKeys: false,
			uniqueKeys: true,
			version: "1.2"
		}, options);
		this.options = opt;
		let { version } = opt;
		if (options?._directives) {
			this.directives = options._directives.atDocument();
			if (this.directives.yaml.explicit) version = this.directives.yaml.version;
		} else this.directives = new Directives({ version });
		this.setSchema(version, options);
		this.contents = value === void 0 ? null : this.createNode(value, _replacer, options);
	}
	/**
	* Create a deep copy of this Document and its contents.
	*
	* Custom Node values that inherit from `Object` still refer to their original instances.
	*/
	clone() {
		const copy = Object.create(Document.prototype, { [NODE_TYPE]: { value: DOC } });
		copy.commentBefore = this.commentBefore;
		copy.comment = this.comment;
		copy.errors = this.errors.slice();
		copy.warnings = this.warnings.slice();
		copy.options = Object.assign({}, this.options);
		if (this.directives) copy.directives = this.directives.clone();
		copy.schema = this.schema.clone();
		copy.contents = isNode(this.contents) ? this.contents.clone(copy.schema) : this.contents;
		if (this.range) copy.range = this.range.slice();
		return copy;
	}
	/** Adds a value to the document. */
	add(value) {
		if (assertCollection(this.contents)) this.contents.add(value);
	}
	/** Adds a value to the document. */
	addIn(path, value) {
		if (assertCollection(this.contents)) this.contents.addIn(path, value);
	}
	/**
	* Create a new `Alias` node, ensuring that the target `node` has the required anchor.
	*
	* If `node` already has an anchor, `name` is ignored.
	* Otherwise, the `node.anchor` value will be set to `name`,
	* or if an anchor with that name is already present in the document,
	* `name` will be used as a prefix for a new unique anchor.
	* If `name` is undefined, the generated anchor will use 'a' as a prefix.
	*/
	createAlias(node, name) {
		if (!node.anchor) {
			const prev = anchorNames(this);
			node.anchor = !name || prev.has(name) ? findNewAnchor(name || "a", prev) : name;
		}
		return new Alias(node.anchor);
	}
	createNode(value, replacer, options) {
		let _replacer = void 0;
		if (typeof replacer === "function") {
			value = replacer.call({ "": value }, "", value);
			_replacer = replacer;
		} else if (Array.isArray(replacer)) {
			const keyToStr = (v) => typeof v === "number" || v instanceof String || v instanceof Number;
			const asStr = replacer.filter(keyToStr).map(String);
			if (asStr.length > 0) replacer = replacer.concat(asStr);
			_replacer = replacer;
		} else if (options === void 0 && replacer) {
			options = replacer;
			replacer = void 0;
		}
		const { aliasDuplicateObjects, anchorPrefix, flow, keepUndefined, onTagObj, tag } = options ?? {};
		const { onAnchor, setAnchors, sourceObjects } = createNodeAnchors(this, anchorPrefix || "a");
		const ctx = {
			aliasDuplicateObjects: aliasDuplicateObjects ?? true,
			keepUndefined: keepUndefined ?? false,
			onAnchor,
			onTagObj,
			replacer: _replacer,
			schema: this.schema,
			sourceObjects
		};
		const node = createNode(value, tag, ctx);
		if (flow && isCollection(node)) node.flow = true;
		setAnchors();
		return node;
	}
	/**
	* Convert a key and a value into a `Pair` using the current schema,
	* recursively wrapping all values as `Scalar` or `Collection` nodes.
	*/
	createPair(key, value, options = {}) {
		return new Pair(this.createNode(key, null, options), this.createNode(value, null, options));
	}
	/**
	* Removes a value from the document.
	* @returns `true` if the item was found and removed.
	*/
	delete(key) {
		return assertCollection(this.contents) ? this.contents.delete(key) : false;
	}
	/**
	* Removes a value from the document.
	* @returns `true` if the item was found and removed.
	*/
	deleteIn(path) {
		if (isEmptyPath(path)) {
			if (this.contents == null) return false;
			this.contents = null;
			return true;
		}
		return assertCollection(this.contents) ? this.contents.deleteIn(path) : false;
	}
	/**
	* Returns item at `key`, or `undefined` if not found. By default unwraps
	* scalar values from their surrounding node; to disable set `keepScalar` to
	* `true` (collections are always returned intact).
	*/
	get(key, keepScalar) {
		return isCollection(this.contents) ? this.contents.get(key, keepScalar) : void 0;
	}
	/**
	* Returns item at `path`, or `undefined` if not found. By default unwraps
	* scalar values from their surrounding node; to disable set `keepScalar` to
	* `true` (collections are always returned intact).
	*/
	getIn(path, keepScalar) {
		if (isEmptyPath(path)) return !keepScalar && isScalar(this.contents) ? this.contents.value : this.contents;
		return isCollection(this.contents) ? this.contents.getIn(path, keepScalar) : void 0;
	}
	/**
	* Checks if the document includes a value with the key `key`.
	*/
	has(key) {
		return isCollection(this.contents) ? this.contents.has(key) : false;
	}
	/**
	* Checks if the document includes a value at `path`.
	*/
	hasIn(path) {
		if (isEmptyPath(path)) return this.contents !== void 0;
		return isCollection(this.contents) ? this.contents.hasIn(path) : false;
	}
	/**
	* Sets a value in this document. For `!!set`, `value` needs to be a
	* boolean to add/remove the item from the set.
	*/
	set(key, value) {
		if (this.contents == null) this.contents = collectionFromPath(this.schema, [key], value);
		else if (assertCollection(this.contents)) this.contents.set(key, value);
	}
	/**
	* Sets a value in this document. For `!!set`, `value` needs to be a
	* boolean to add/remove the item from the set.
	*/
	setIn(path, value) {
		if (isEmptyPath(path)) this.contents = value;
		else if (this.contents == null) this.contents = collectionFromPath(this.schema, Array.from(path), value);
		else if (assertCollection(this.contents)) this.contents.setIn(path, value);
	}
	/**
	* Change the YAML version and schema used by the document.
	* A `null` version disables support for directives, explicit tags, anchors, and aliases.
	* It also requires the `schema` option to be given as a `Schema` instance value.
	*
	* Overrides all previously set schema options.
	*/
	setSchema(version, options = {}) {
		if (typeof version === "number") version = String(version);
		let opt;
		switch (version) {
			case "1.1":
				if (this.directives) this.directives.yaml.version = "1.1";
				else this.directives = new Directives({ version: "1.1" });
				opt = {
					resolveKnownTags: false,
					schema: "yaml-1.1"
				};
				break;
			case "1.2":
			case "next":
				if (this.directives) this.directives.yaml.version = version;
				else this.directives = new Directives({ version });
				opt = {
					resolveKnownTags: true,
					schema: "core"
				};
				break;
			case null:
				if (this.directives) delete this.directives;
				opt = null;
				break;
			default: {
				const sv = JSON.stringify(version);
				throw new Error(`Expected '1.1', '1.2' or null as first argument, but found: ${sv}`);
			}
		}
		if (options.schema instanceof Object) this.schema = options.schema;
		else if (opt) this.schema = new Schema(Object.assign(opt, options));
		else throw new Error(`With a null YAML version, the { schema: Schema } option is required`);
	}
	toJS({ json, jsonArg, mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
		const ctx = {
			anchors: /* @__PURE__ */ new Map(),
			doc: this,
			keep: !json,
			mapAsMap: mapAsMap === true,
			mapKeyWarned: false,
			maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
		};
		const res = toJS(this.contents, jsonArg ?? "", ctx);
		if (typeof onAnchor === "function") for (const { count, res } of ctx.anchors.values()) onAnchor(res, count);
		return typeof reviver === "function" ? applyReviver(reviver, { "": res }, "", res) : res;
	}
	/**
	* A JSON representation of the document `contents`.
	*
	* @param jsonArg Used by `JSON.stringify` to indicate the array index or
	*   property name.
	*/
	toJSON(jsonArg, onAnchor) {
		return this.toJS({
			json: true,
			jsonArg,
			mapAsMap: false,
			onAnchor
		});
	}
	/** A YAML representation of the document. */
	toString(options = {}) {
		if (this.errors.length > 0) throw new Error("Document with errors cannot be stringified");
		if ("indent" in options && (!Number.isInteger(options.indent) || Number(options.indent) <= 0)) {
			const s = JSON.stringify(options.indent);
			throw new Error(`"indent" option must be a positive integer, not ${s}`);
		}
		return stringifyDocument(this, options);
	}
};
function assertCollection(contents) {
	if (isCollection(contents)) return true;
	throw new Error("Expected a YAML collection as document contents");
}
// node_modules/yaml/browser/dist/errors.js
var YAMLError = class extends Error {
	constructor(name, pos, code, message) {
		super();
		this.name = name;
		this.code = code;
		this.message = message;
		this.pos = pos;
	}
};
var YAMLParseError = class extends YAMLError {
	constructor(pos, code, message) {
		super("YAMLParseError", pos, code, message);
	}
};
var YAMLWarning = class extends YAMLError {
	constructor(pos, code, message) {
		super("YAMLWarning", pos, code, message);
	}
};
const prettifyError = (src, lc) => (error) => {
	if (error.pos[0] === -1) return;
	error.linePos = error.pos.map((pos) => lc.linePos(pos));
	const { line, col } = error.linePos[0];
	error.message += ` at line ${line}, column ${col}`;
	let ci = col - 1;
	let lineStr = src.substring(lc.lineStarts[line - 1], lc.lineStarts[line]).replace(/[\n\r]+$/, "");
	if (ci >= 60 && lineStr.length > 80) {
		const trimStart = Math.min(ci - 39, lineStr.length - 79);
		lineStr = "…" + lineStr.substring(trimStart);
		ci -= trimStart - 1;
	}
	if (lineStr.length > 80) lineStr = lineStr.substring(0, 79) + "…";
	if (line > 1 && /^ *$/.test(lineStr.substring(0, ci))) {
		let prev = src.substring(lc.lineStarts[line - 2], lc.lineStarts[line - 1]);
		if (prev.length > 80) prev = prev.substring(0, 79) + "…\n";
		lineStr = prev + lineStr;
	}
	if (/[^ ]/.test(lineStr)) {
		let count = 1;
		const end = error.linePos[1];
		if (end?.line === line && end.col > col) count = Math.max(1, Math.min(end.col - col, 80 - ci));
		const pointer = " ".repeat(ci) + "^".repeat(count);
		error.message += `:\n\n${lineStr}\n${pointer}\n`;
	}
};
// node_modules/yaml/browser/dist/compose/resolve-props.js
function resolveProps(tokens, { flow, indicator, next, offset, onError, parentIndent, startOnNewline }) {
	let spaceBefore = false;
	let atNewline = startOnNewline;
	let hasSpace = startOnNewline;
	let comment = "";
	let commentSep = "";
	let hasNewline = false;
	let reqSpace = false;
	let tab = null;
	let anchor = null;
	let tag = null;
	let newlineAfterProp = null;
	let comma = null;
	let found = null;
	let start = null;
	for (const token of tokens) {
		if (reqSpace) {
			if (token.type !== "space" && token.type !== "newline" && token.type !== "comma") onError(token.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
			reqSpace = false;
		}
		if (tab) {
			if (atNewline && token.type !== "comment" && token.type !== "newline") onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
			tab = null;
		}
		switch (token.type) {
			case "space":
				if (!flow && (indicator !== "doc-start" || next?.type !== "flow-collection") && token.source.includes("	")) tab = token;
				hasSpace = true;
				break;
			case "comment": {
				if (!hasSpace) onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
				const cb = token.source.substring(1) || " ";
				if (!comment) comment = cb;
				else comment += commentSep + cb;
				commentSep = "";
				atNewline = false;
				break;
			}
			case "newline":
				if (atNewline) {
					if (comment) comment += token.source;
					else if (!found || indicator !== "seq-item-ind") spaceBefore = true;
				} else commentSep += token.source;
				atNewline = true;
				hasNewline = true;
				if (anchor || tag) newlineAfterProp = token;
				hasSpace = true;
				break;
			case "anchor":
				if (anchor) onError(token, "MULTIPLE_ANCHORS", "A node can have at most one anchor");
				if (token.source.endsWith(":")) onError(token.offset + token.source.length - 1, "BAD_ALIAS", "Anchor ending in : is ambiguous", true);
				anchor = token;
				start ?? (start = token.offset);
				atNewline = false;
				hasSpace = false;
				reqSpace = true;
				break;
			case "tag":
				if (tag) onError(token, "MULTIPLE_TAGS", "A node can have at most one tag");
				tag = token;
				start ?? (start = token.offset);
				atNewline = false;
				hasSpace = false;
				reqSpace = true;
				break;
			case indicator:
				if (anchor || tag) onError(token, "BAD_PROP_ORDER", `Anchors and tags must be after the ${token.source} indicator`);
				if (found) onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.source} in ${flow ?? "collection"}`);
				found = token;
				atNewline = indicator === "seq-item-ind" || indicator === "explicit-key-ind";
				hasSpace = false;
				break;
			case "comma": if (flow) {
				if (comma) onError(token, "UNEXPECTED_TOKEN", `Unexpected , in ${flow}`);
				comma = token;
				atNewline = false;
				hasSpace = false;
				break;
			}
			default:
				onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.type} token`);
				atNewline = false;
				hasSpace = false;
		}
	}
	const last = tokens[tokens.length - 1];
	const end = last ? last.offset + last.source.length : offset;
	if (reqSpace && next && next.type !== "space" && next.type !== "newline" && next.type !== "comma" && (next.type !== "scalar" || next.source !== "")) onError(next.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
	if (tab && (atNewline && tab.indent <= parentIndent || next?.type === "block-map" || next?.type === "block-seq")) onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
	return {
		comma,
		found,
		spaceBefore,
		comment,
		hasNewline,
		anchor,
		tag,
		newlineAfterProp,
		end,
		start: start ?? end
	};
}
// node_modules/yaml/browser/dist/compose/util-contains-newline.js
function containsNewline(key) {
	if (!key) return null;
	switch (key.type) {
		case "alias":
		case "scalar":
		case "double-quoted-scalar":
		case "single-quoted-scalar":
			if (key.source.includes("\n")) return true;
			if (key.end) {
				for (const st of key.end) if (st.type === "newline") return true;
			}
			return false;
		case "flow-collection":
			for (const it of key.items) {
				for (const st of it.start) if (st.type === "newline") return true;
				if (it.sep) {
					for (const st of it.sep) if (st.type === "newline") return true;
				}
				if (containsNewline(it.key) || containsNewline(it.value)) return true;
			}
			return false;
		default: return true;
	}
}
// node_modules/yaml/browser/dist/compose/util-flow-indent-check.js
function flowIndentCheck(indent, fc, onError) {
	if (fc?.type === "flow-collection") {
		const end = fc.end[0];
		if (end.indent === indent && (end.source === "]" || end.source === "}") && containsNewline(fc)) onError(end, "BAD_INDENT", "Flow end indicator should be more indented than parent", true);
	}
}
// node_modules/yaml/browser/dist/compose/util-map-includes.js
function mapIncludes(ctx, items, search) {
	const { uniqueKeys } = ctx.options;
	if (uniqueKeys === false) return false;
	const isEqual = typeof uniqueKeys === "function" ? uniqueKeys : (a, b) => a === b || isScalar(a) && isScalar(b) && a.value === b.value;
	return items.some((pair) => isEqual(pair.key, search));
}
// node_modules/yaml/browser/dist/compose/resolve-block-map.js
const startColMsg = "All mapping items must start at the same column";
function resolveBlockMap({ composeNode, composeEmptyNode }, ctx, bm, onError, tag) {
	const map = new ((tag?.nodeClass) ?? YAMLMap)(ctx.schema);
	if (ctx.atRoot) ctx.atRoot = false;
	let offset = bm.offset;
	let commentEnd = null;
	for (const collItem of bm.items) {
		const { start, key, sep, value } = collItem;
		const keyProps = resolveProps(start, {
			indicator: "explicit-key-ind",
			next: key ?? sep?.[0],
			offset,
			onError,
			parentIndent: bm.indent,
			startOnNewline: true
		});
		const implicitKey = !keyProps.found;
		if (implicitKey) {
			if (key) {
				if (key.type === "block-seq") onError(offset, "BLOCK_AS_IMPLICIT_KEY", "A block sequence may not be used as an implicit map key");
				else if ("indent" in key && key.indent !== bm.indent) onError(offset, "BAD_INDENT", startColMsg);
			}
			if (!keyProps.anchor && !keyProps.tag && !sep) {
				commentEnd = keyProps.end;
				if (keyProps.comment) {
					if (map.comment) map.comment += "\n" + keyProps.comment;
					else map.comment = keyProps.comment;
				}
				continue;
			}
			if (keyProps.newlineAfterProp || containsNewline(key)) onError(key ?? start[start.length - 1], "MULTILINE_IMPLICIT_KEY", "Implicit keys need to be on a single line");
		} else if (keyProps.found?.indent !== bm.indent) onError(offset, "BAD_INDENT", startColMsg);
		ctx.atKey = true;
		const keyStart = keyProps.end;
		const keyNode = key ? composeNode(ctx, key, keyProps, onError) : composeEmptyNode(ctx, keyStart, start, null, keyProps, onError);
		if (ctx.schema.compat) flowIndentCheck(bm.indent, key, onError);
		ctx.atKey = false;
		if (mapIncludes(ctx, map.items, keyNode)) onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
		const valueProps = resolveProps(sep ?? [], {
			indicator: "map-value-ind",
			next: value,
			offset: keyNode.range[2],
			onError,
			parentIndent: bm.indent,
			startOnNewline: !key || key.type === "block-scalar"
		});
		offset = valueProps.end;
		if (valueProps.found) {
			if (implicitKey) {
				if (value?.type === "block-map" && !valueProps.hasNewline) onError(offset, "BLOCK_AS_IMPLICIT_KEY", "Nested mappings are not allowed in compact mappings");
				if (ctx.options.strict && keyProps.start < valueProps.found.offset - 1024) onError(keyNode.range, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit block mapping key");
			}
			const valueNode = value ? composeNode(ctx, value, valueProps, onError) : composeEmptyNode(ctx, offset, sep, null, valueProps, onError);
			if (ctx.schema.compat) flowIndentCheck(bm.indent, value, onError);
			offset = valueNode.range[2];
			const pair = new Pair(keyNode, valueNode);
			if (ctx.options.keepSourceTokens) pair.srcToken = collItem;
			map.items.push(pair);
		} else {
			if (implicitKey) onError(keyNode.range, "MISSING_CHAR", "Implicit map keys need to be followed by map values");
			if (valueProps.comment) {
				if (keyNode.comment) keyNode.comment += "\n" + valueProps.comment;
				else keyNode.comment = valueProps.comment;
			}
			const pair = new Pair(keyNode);
			if (ctx.options.keepSourceTokens) pair.srcToken = collItem;
			map.items.push(pair);
		}
	}
	if (commentEnd && commentEnd < offset) onError(commentEnd, "IMPOSSIBLE", "Map comment with trailing content");
	map.range = [
		bm.offset,
		offset,
		commentEnd ?? offset
	];
	return map;
}
// node_modules/yaml/browser/dist/compose/resolve-block-seq.js
function resolveBlockSeq({ composeNode, composeEmptyNode }, ctx, bs, onError, tag) {
	const seq = new ((tag?.nodeClass) ?? YAMLSeq)(ctx.schema);
	if (ctx.atRoot) ctx.atRoot = false;
	if (ctx.atKey) ctx.atKey = false;
	let offset = bs.offset;
	let commentEnd = null;
	for (const { start, value } of bs.items) {
		const props = resolveProps(start, {
			indicator: "seq-item-ind",
			next: value,
			offset,
			onError,
			parentIndent: bs.indent,
			startOnNewline: true
		});
		if (!props.found) {
			if (props.anchor || props.tag || value) {
				if (value?.type === "block-seq") onError(props.end, "BAD_INDENT", "All sequence items must start at the same column");
				else onError(offset, "MISSING_CHAR", "Sequence item without - indicator");
			} else {
				commentEnd = props.end;
				if (props.comment) seq.comment = props.comment;
				continue;
			}
		}
		const node = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, start, null, props, onError);
		if (ctx.schema.compat) flowIndentCheck(bs.indent, value, onError);
		offset = node.range[2];
		seq.items.push(node);
	}
	seq.range = [
		bs.offset,
		offset,
		commentEnd ?? offset
	];
	return seq;
}
// node_modules/yaml/browser/dist/compose/resolve-end.js
function resolveEnd(end, offset, reqSpace, onError) {
	let comment = "";
	if (end) {
		let hasSpace = false;
		let sep = "";
		for (const token of end) {
			const { source, type } = token;
			switch (type) {
				case "space":
					hasSpace = true;
					break;
				case "comment": {
					if (reqSpace && !hasSpace) onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
					const cb = source.substring(1) || " ";
					if (!comment) comment = cb;
					else comment += sep + cb;
					sep = "";
					break;
				}
				case "newline":
					if (comment) sep += source;
					hasSpace = true;
					break;
				default: onError(token, "UNEXPECTED_TOKEN", `Unexpected ${type} at node end`);
			}
			offset += source.length;
		}
	}
	return {
		comment,
		offset
	};
}
// node_modules/yaml/browser/dist/compose/resolve-flow-collection.js
const blockMsg = "Block collections are not allowed within flow collections";
const isBlock = (token) => token && (token.type === "block-map" || token.type === "block-seq");
function resolveFlowCollection({ composeNode, composeEmptyNode }, ctx, fc, onError, tag) {
	const isMap = fc.start.source === "{";
	const fcName = isMap ? "flow map" : "flow sequence";
	const coll = new ((tag?.nodeClass) ?? (isMap ? YAMLMap : YAMLSeq))(ctx.schema);
	coll.flow = true;
	const atRoot = ctx.atRoot;
	if (atRoot) ctx.atRoot = false;
	if (ctx.atKey) ctx.atKey = false;
	let offset = fc.offset + fc.start.source.length;
	for (let i = 0; i < fc.items.length; ++i) {
		const collItem = fc.items[i];
		const { start, key, sep, value } = collItem;
		const props = resolveProps(start, {
			flow: fcName,
			indicator: "explicit-key-ind",
			next: key ?? sep?.[0],
			offset,
			onError,
			parentIndent: fc.indent,
			startOnNewline: false
		});
		if (!props.found) {
			if (!props.anchor && !props.tag && !sep && !value) {
				if (i === 0 && props.comma) onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
				else if (i < fc.items.length - 1) onError(props.start, "UNEXPECTED_TOKEN", `Unexpected empty item in ${fcName}`);
				if (props.comment) {
					if (coll.comment) coll.comment += "\n" + props.comment;
					else coll.comment = props.comment;
				}
				offset = props.end;
				continue;
			}
			if (!isMap && ctx.options.strict && containsNewline(key)) onError(key, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
		}
		if (i === 0) {
			if (props.comma) onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
		} else {
			if (!props.comma) onError(props.start, "MISSING_CHAR", `Missing , between ${fcName} items`);
			if (props.comment) {
				let prevItemComment = "";
				loop: for (const st of start) switch (st.type) {
					case "comma":
					case "space": break;
					case "comment":
						prevItemComment = st.source.substring(1);
						break loop;
					default: break loop;
				}
				if (prevItemComment) {
					let prev = coll.items[coll.items.length - 1];
					if (isPair(prev)) prev = prev.value ?? prev.key;
					if (prev.comment) prev.comment += "\n" + prevItemComment;
					else prev.comment = prevItemComment;
					props.comment = props.comment.substring(prevItemComment.length + 1);
				}
			}
		}
		if (!isMap && !sep && !props.found) {
			const valueNode = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, sep, null, props, onError);
			coll.items.push(valueNode);
			offset = valueNode.range[2];
			if (isBlock(value)) onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
		} else {
			ctx.atKey = true;
			const keyStart = props.end;
			const keyNode = key ? composeNode(ctx, key, props, onError) : composeEmptyNode(ctx, keyStart, start, null, props, onError);
			if (isBlock(key)) onError(keyNode.range, "BLOCK_IN_FLOW", blockMsg);
			ctx.atKey = false;
			const valueProps = resolveProps(sep ?? [], {
				flow: fcName,
				indicator: "map-value-ind",
				next: value,
				offset: keyNode.range[2],
				onError,
				parentIndent: fc.indent,
				startOnNewline: false
			});
			if (valueProps.found) {
				if (!isMap && !props.found && ctx.options.strict) {
					if (sep) for (const st of sep) {
						if (st === valueProps.found) break;
						if (st.type === "newline") {
							onError(st, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
							break;
						}
					}
					if (props.start < valueProps.found.offset - 1024) onError(valueProps.found, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit flow sequence key");
				}
			} else if (value) {
				if ("source" in value && value.source?.[0] === ":") onError(value, "MISSING_CHAR", `Missing space after : in ${fcName}`);
				else onError(valueProps.start, "MISSING_CHAR", `Missing , or : between ${fcName} items`);
			}
			const valueNode = value ? composeNode(ctx, value, valueProps, onError) : valueProps.found ? composeEmptyNode(ctx, valueProps.end, sep, null, valueProps, onError) : null;
			if (valueNode) {
				if (isBlock(value)) onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
			} else if (valueProps.comment) {
				if (keyNode.comment) keyNode.comment += "\n" + valueProps.comment;
				else keyNode.comment = valueProps.comment;
			}
			const pair = new Pair(keyNode, valueNode);
			if (ctx.options.keepSourceTokens) pair.srcToken = collItem;
			if (isMap) {
				const map = coll;
				if (mapIncludes(ctx, map.items, keyNode)) onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
				map.items.push(pair);
			} else {
				const map = new YAMLMap(ctx.schema);
				map.flow = true;
				map.items.push(pair);
				const endRange = (valueNode ?? keyNode).range;
				map.range = [
					keyNode.range[0],
					endRange[1],
					endRange[2]
				];
				coll.items.push(map);
			}
			offset = valueNode ? valueNode.range[2] : valueProps.end;
		}
	}
	const expectedEnd = isMap ? "}" : "]";
	const [ce, ...ee] = fc.end;
	let cePos = offset;
	if (ce?.source === expectedEnd) cePos = ce.offset + ce.source.length;
	else {
		const name = fcName[0].toUpperCase() + fcName.substring(1);
		const msg = atRoot ? `${name} must end with a ${expectedEnd}` : `${name} in block collection must be sufficiently indented and end with a ${expectedEnd}`;
		onError(offset, atRoot ? "MISSING_CHAR" : "BAD_INDENT", msg);
		if (ce && ce.source.length !== 1) ee.unshift(ce);
	}
	if (ee.length > 0) {
		const end = resolveEnd(ee, cePos, ctx.options.strict, onError);
		if (end.comment) {
			if (coll.comment) coll.comment += "\n" + end.comment;
			else coll.comment = end.comment;
		}
		coll.range = [
			fc.offset,
			cePos,
			end.offset
		];
	} else coll.range = [
		fc.offset,
		cePos,
		cePos
	];
	return coll;
}
// node_modules/yaml/browser/dist/compose/compose-collection.js
function resolveCollection(CN, ctx, token, onError, tagName, tag) {
	const coll = token.type === "block-map" ? resolveBlockMap(CN, ctx, token, onError, tag) : token.type === "block-seq" ? resolveBlockSeq(CN, ctx, token, onError, tag) : resolveFlowCollection(CN, ctx, token, onError, tag);
	const Coll = coll.constructor;
	if (tagName === "!" || tagName === Coll.tagName) {
		coll.tag = Coll.tagName;
		return coll;
	}
	if (tagName) coll.tag = tagName;
	return coll;
}
function composeCollection(CN, ctx, token, props, onError) {
	const tagToken = props.tag;
	const tagName = !tagToken ? null : ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg));
	if (token.type === "block-seq") {
		const { anchor, newlineAfterProp: nl } = props;
		const lastProp = anchor && tagToken ? anchor.offset > tagToken.offset ? anchor : tagToken : anchor ?? tagToken;
		if (lastProp && (!nl || nl.offset < lastProp.offset)) onError(lastProp, "MISSING_CHAR", "Missing newline after block sequence props");
	}
	const expType = token.type === "block-map" ? "map" : token.type === "block-seq" ? "seq" : token.start.source === "{" ? "map" : "seq";
	if (!tagToken || !tagName || tagName === "!" || tagName === YAMLMap.tagName && expType === "map" || tagName === YAMLSeq.tagName && expType === "seq") return resolveCollection(CN, ctx, token, onError, tagName);
	let tag = ctx.schema.tags.find((t) => t.tag === tagName && t.collection === expType);
	if (!tag) {
		const kt = ctx.schema.knownTags[tagName];
		if (kt?.collection === expType) {
			ctx.schema.tags.push(Object.assign({}, kt, { default: false }));
			tag = kt;
		} else {
			if (kt) onError(tagToken, "BAD_COLLECTION_TYPE", `${kt.tag} used for ${expType} collection, but expects ${kt.collection ?? "scalar"}`, true);
			else onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, true);
			return resolveCollection(CN, ctx, token, onError, tagName);
		}
	}
	const coll = resolveCollection(CN, ctx, token, onError, tagName, tag);
	const res = tag.resolve?.(coll, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg), ctx.options) ?? coll;
	const node = isNode(res) ? res : new Scalar(res);
	node.range = coll.range;
	node.tag = tagName;
	if (tag?.format) node.format = tag.format;
	return node;
}
// node_modules/yaml/browser/dist/compose/resolve-block-scalar.js
function resolveBlockScalar(ctx, scalar, onError) {
	const start = scalar.offset;
	const header = parseBlockScalarHeader(scalar, ctx.options.strict, onError);
	if (!header) return {
		value: "",
		type: null,
		comment: "",
		range: [
			start,
			start,
			start
		]
	};
	const type = header.mode === ">" ? Scalar.BLOCK_FOLDED : Scalar.BLOCK_LITERAL;
	const lines = scalar.source ? splitLines(scalar.source) : [];
	let chompStart = lines.length;
	for (let i = lines.length - 1; i >= 0; --i) {
		const content = lines[i][1];
		if (content === "" || content === "\r") chompStart = i;
		else break;
	}
	if (chompStart === 0) {
		const value = header.chomp === "+" && lines.length > 0 ? "\n".repeat(Math.max(1, lines.length - 1)) : "";
		let end = start + header.length;
		if (scalar.source) end += scalar.source.length;
		return {
			value,
			type,
			comment: header.comment,
			range: [
				start,
				end,
				end
			]
		};
	}
	let trimIndent = scalar.indent + header.indent;
	let offset = scalar.offset + header.length;
	let contentStart = 0;
	for (let i = 0; i < chompStart; ++i) {
		const [indent, content] = lines[i];
		if (content === "" || content === "\r") {
			if (header.indent === 0 && indent.length > trimIndent) trimIndent = indent.length;
		} else {
			if (indent.length < trimIndent) onError(offset + indent.length, "MISSING_CHAR", "Block scalars with more-indented leading empty lines must use an explicit indentation indicator");
			if (header.indent === 0) trimIndent = indent.length;
			contentStart = i;
			if (trimIndent === 0 && !ctx.atRoot) onError(offset, "BAD_INDENT", "Block scalar values in collections must be indented");
			break;
		}
		offset += indent.length + content.length + 1;
	}
	for (let i = lines.length - 1; i >= chompStart; --i) if (lines[i][0].length > trimIndent) chompStart = i + 1;
	let value = "";
	let sep = "";
	let prevMoreIndented = false;
	for (let i = 0; i < contentStart; ++i) value += lines[i][0].slice(trimIndent) + "\n";
	for (let i = contentStart; i < chompStart; ++i) {
		let [indent, content] = lines[i];
		offset += indent.length + content.length + 1;
		const crlf = content[content.length - 1] === "\r";
		if (crlf) content = content.slice(0, -1);
		/* istanbul ignore if already caught in lexer */
		if (content && indent.length < trimIndent) {
			const message = `Block scalar lines must not be less indented than their ${header.indent ? "explicit indentation indicator" : "first line"}`;
			onError(offset - content.length - (crlf ? 2 : 1), "BAD_INDENT", message);
			indent = "";
		}
		if (type === Scalar.BLOCK_LITERAL) {
			value += sep + indent.slice(trimIndent) + content;
			sep = "\n";
		} else if (indent.length > trimIndent || content[0] === "	") {
			if (sep === " ") sep = "\n";
			else if (!prevMoreIndented && sep === "\n") sep = "\n\n";
			value += sep + indent.slice(trimIndent) + content;
			sep = "\n";
			prevMoreIndented = true;
		} else if (content === "") {
			if (sep === "\n") value += "\n";
			else sep = "\n";
		} else {
			value += sep + content;
			sep = " ";
			prevMoreIndented = false;
		}
	}
	switch (header.chomp) {
		case "-": break;
		case "+":
			for (let i = chompStart; i < lines.length; ++i) value += "\n" + lines[i][0].slice(trimIndent);
			if (value[value.length - 1] !== "\n") value += "\n";
			break;
		default: value += "\n";
	}
	const end = start + header.length + scalar.source.length;
	return {
		value,
		type,
		comment: header.comment,
		range: [
			start,
			end,
			end
		]
	};
}
function parseBlockScalarHeader({ offset, props }, strict, onError) {
	/* istanbul ignore if should not happen */
	if (props[0].type !== "block-scalar-header") {
		onError(props[0], "IMPOSSIBLE", "Block scalar header not found");
		return null;
	}
	const { source } = props[0];
	const mode = source[0];
	let indent = 0;
	let chomp = "";
	let error = -1;
	for (let i = 1; i < source.length; ++i) {
		const ch = source[i];
		if (!chomp && (ch === "-" || ch === "+")) chomp = ch;
		else {
			const n = Number(ch);
			if (!indent && n) indent = n;
			else if (error === -1) error = offset + i;
		}
	}
	if (error !== -1) onError(error, "UNEXPECTED_TOKEN", `Block scalar header includes extra characters: ${source}`);
	let hasSpace = false;
	let comment = "";
	let length = source.length;
	for (let i = 1; i < props.length; ++i) {
		const token = props[i];
		switch (token.type) {
			case "space": hasSpace = true;
			case "newline":
				length += token.source.length;
				break;
			case "comment":
				if (strict && !hasSpace) onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
				length += token.source.length;
				comment = token.source.substring(1);
				break;
			case "error":
				onError(token, "UNEXPECTED_TOKEN", token.message);
				length += token.source.length;
				break;
			/* istanbul ignore next should not happen */
			default: {
				onError(token, "UNEXPECTED_TOKEN", `Unexpected token in block scalar header: ${token.type}`);
				const ts = token.source;
				if (ts && typeof ts === "string") length += ts.length;
			}
		}
	}
	return {
		mode,
		indent,
		chomp,
		comment,
		length
	};
}
/** @returns Array of lines split up as `[indent, content]` */
function splitLines(source) {
	const split = source.split(/\n( *)/);
	const first = split[0];
	const m = first.match(/^( *)/);
	const lines = [m?.[1] ? [m[1], first.slice(m[1].length)] : ["", first]];
	for (let i = 1; i < split.length; i += 2) lines.push([split[i], split[i + 1]]);
	return lines;
}
// node_modules/yaml/browser/dist/compose/resolve-flow-scalar.js
function resolveFlowScalar(scalar, strict, onError) {
	const { offset, type, source, end } = scalar;
	let _type;
	let value;
	const _onError = (rel, code, msg) => onError(offset + rel, code, msg);
	switch (type) {
		case "scalar":
			_type = Scalar.PLAIN;
			value = plainValue(source, _onError);
			break;
		case "single-quoted-scalar":
			_type = Scalar.QUOTE_SINGLE;
			value = singleQuotedValue(source, _onError);
			break;
		case "double-quoted-scalar":
			_type = Scalar.QUOTE_DOUBLE;
			value = doubleQuotedValue(source, _onError);
			break;
		/* istanbul ignore next should not happen */
		default:
			onError(scalar, "UNEXPECTED_TOKEN", `Expected a flow scalar value, but found: ${type}`);
			return {
				value: "",
				type: null,
				comment: "",
				range: [
					offset,
					offset + source.length,
					offset + source.length
				]
			};
	}
	const valueEnd = offset + source.length;
	const re = resolveEnd(end, valueEnd, strict, onError);
	return {
		value,
		type: _type,
		comment: re.comment,
		range: [
			offset,
			valueEnd,
			re.offset
		]
	};
}
function plainValue(source, onError) {
	let badChar = "";
	switch (source[0]) {
		/* istanbul ignore next should not happen */
		case "	":
			badChar = "a tab character";
			break;
		case ",":
			badChar = "flow indicator character ,";
			break;
		case "%":
			badChar = "directive indicator character %";
			break;
		case "|":
		case ">":
			badChar = `block scalar indicator ${source[0]}`;
			break;
		case "@":
		case "`": badChar = `reserved character ${source[0]}`;
	}
	if (badChar) onError(0, "BAD_SCALAR_START", `Plain value cannot start with ${badChar}`);
	return unfoldLines(source);
}
function singleQuotedValue(source, onError) {
	if (source[source.length - 1] !== "'" || source.length === 1) onError(source.length, "MISSING_CHAR", "Missing closing 'quote");
	return unfoldLines(source.slice(1, -1)).replace(/''/g, "'");
}
function unfoldLines(source) {
	const line = /(.*?)\r?\n/sy;
	let match = line.exec(source);
	if (!match) return source;
	/**
	* The negative lookbehinds in these RegExps are to
	* prevent causing a polynomial search time in certain cases.
	*
	* The try-catch is for Safari < 16.4 and other old browsers:
	* https://caniuse.com/js-regexp-lookbehind
	*/
	let trimEnd, trimBoth;
	try {
		trimEnd = /* @__PURE__ */ new RegExp("(?<![ 	])[ 	]+$");
		trimBoth = /* @__PURE__ */ new RegExp("^[ 	]+|(?<![ 	])[ 	]+$", "g");
	} catch {
		trimEnd = /[ \t]+$/;
		trimBoth = /^[ \t]+|[ \t]+$/g;
	}
	let res = match[1].replace(trimEnd, "");
	let sep = " ";
	let pos = line.lastIndex;
	while (match = line.exec(source)) {
		const lm = match[1].replace(trimBoth, "");
		if (lm === "") {
			if (sep === "\n") res += sep;
			else sep = "\n";
		} else {
			res += sep + lm;
			sep = " ";
		}
		pos = line.lastIndex;
	}
	const last = /[ \t]*(.*)/sy;
	last.lastIndex = pos;
	match = last.exec(source);
	return res + sep + (match?.[1] ?? "");
}
function doubleQuotedValue(source, onError) {
	let res = "";
	for (let i = 1; i < source.length - 1; ++i) {
		const ch = source[i];
		if (ch === "\r" && source[i + 1] === "\n") continue;
		if (ch === "\n") {
			const { fold, offset } = foldNewline(source, i);
			res += fold;
			i = offset;
		} else if (ch === "\\") {
			let next = source[++i];
			const cc = escapeCodes[next];
			if (cc) res += cc;
			else if (next === "\n") {
				next = source[i + 1];
				while (next === " " || next === "	") next = source[++i + 1];
			} else if (next === "\r" && source[i + 1] === "\n") {
				next = source[++i + 1];
				while (next === " " || next === "	") next = source[++i + 1];
			} else if (next === "x" || next === "u" || next === "U") {
				const length = next === "x" ? 2 : next === "u" ? 4 : 8;
				res += parseCharCode(source, i + 1, length, onError);
				i += length;
			} else {
				const raw = source.substr(i - 1, 2);
				onError(i - 1, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
				res += raw;
			}
		} else if (ch === " " || ch === "	") {
			const wsStart = i;
			let next = source[i + 1];
			while (next === " " || next === "	") next = source[++i + 1];
			if (next !== "\n" && !(next === "\r" && source[i + 2] === "\n")) res += i > wsStart ? source.slice(wsStart, i + 1) : ch;
		} else res += ch;
	}
	if (source[source.length - 1] !== "\"" || source.length === 1) onError(source.length, "MISSING_CHAR", "Missing closing \"quote");
	return res;
}
/**
* Fold a single newline into a space, multiple newlines to N - 1 newlines.
* Presumes `source[offset] === '\n'`
*/
function foldNewline(source, offset) {
	let fold = "";
	let ch = source[offset + 1];
	while (ch === " " || ch === "	" || ch === "\n" || ch === "\r") {
		if (ch === "\r" && source[offset + 2] !== "\n") break;
		if (ch === "\n") fold += "\n";
		offset += 1;
		ch = source[offset + 1];
	}
	if (!fold) fold = " ";
	return {
		fold,
		offset
	};
}
const escapeCodes = {
	"0": "\0",
	a: "\x07",
	b: "\b",
	e: "\x1B",
	f: "\f",
	n: "\n",
	r: "\r",
	t: "	",
	v: "\v",
	N: "",
	_: "\xA0",
	L: "\u2028",
	P: "\u2029",
	" ": " ",
	"\"": "\"",
	"/": "/",
	"\\": "\\",
	"	": "	"
};
function parseCharCode(source, offset, length, onError) {
	const cc = source.substr(offset, length);
	const code = cc.length === length && /^[0-9a-fA-F]+$/.test(cc) ? parseInt(cc, 16) : NaN;
	try {
		return String.fromCodePoint(code);
	} catch {
		const raw = source.substr(offset - 2, length + 2);
		onError(offset - 2, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
		return raw;
	}
}
// node_modules/yaml/browser/dist/compose/compose-scalar.js
function composeScalar(ctx, token, tagToken, onError) {
	const { value, type, comment, range } = token.type === "block-scalar" ? resolveBlockScalar(ctx, token, onError) : resolveFlowScalar(token, ctx.options.strict, onError);
	const tagName = tagToken ? ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg)) : null;
	let tag;
	if (ctx.options.stringKeys && ctx.atKey) tag = ctx.schema[SCALAR$1];
	else if (tagName) tag = findScalarTagByName(ctx.schema, value, tagName, tagToken, onError);
	else if (token.type === "scalar") tag = findScalarTagByTest(ctx, value, token, onError);
	else tag = ctx.schema[SCALAR$1];
	let scalar;
	try {
		const res = tag.resolve(value, (msg) => onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg), ctx.options);
		scalar = isScalar(res) ? res : new Scalar(res);
	} catch (error) {
		const msg = error instanceof Error ? error.message : String(error);
		onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg);
		scalar = new Scalar(value);
	}
	scalar.range = range;
	scalar.source = value;
	if (type) scalar.type = type;
	if (tagName) scalar.tag = tagName;
	if (tag.format) scalar.format = tag.format;
	if (comment) scalar.comment = comment;
	return scalar;
}
function findScalarTagByName(schema, value, tagName, tagToken, onError) {
	if (tagName === "!") return schema[SCALAR$1];
	const matchWithTest = [];
	for (const tag of schema.tags) if (!tag.collection && tag.tag === tagName) {
		if (tag.default && tag.test) matchWithTest.push(tag);
		else return tag;
	}
	for (const tag of matchWithTest) if (tag.test?.test(value)) return tag;
	const kt = schema.knownTags[tagName];
	if (kt && !kt.collection) {
		schema.tags.push(Object.assign({}, kt, {
			default: false,
			test: void 0
		}));
		return kt;
	}
	onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, tagName !== "tag:yaml.org,2002:str");
	return schema[SCALAR$1];
}
function findScalarTagByTest({ atKey, directives, schema }, value, token, onError) {
	const tag = schema.tags.find((tag) => (tag.default === true || atKey && tag.default === "key") && tag.test?.test(value)) || schema[SCALAR$1];
	if (schema.compat) {
		const compat = schema.compat.find((tag) => tag.default && tag.test?.test(value)) ?? schema[SCALAR$1];
		if (tag.tag !== compat.tag) onError(token, "TAG_RESOLVE_FAILED", `Value may be parsed as either ${directives.tagString(tag.tag)} or ${directives.tagString(compat.tag)}`, true);
	}
	return tag;
}
// node_modules/yaml/browser/dist/compose/util-empty-scalar-position.js
function emptyScalarPosition(offset, before, pos) {
	if (before) {
		pos ?? (pos = before.length);
		for (let i = pos - 1; i >= 0; --i) {
			let st = before[i];
			switch (st.type) {
				case "space":
				case "comment":
				case "newline":
					offset -= st.source.length;
					continue;
			}
			st = before[++i];
			while (st?.type === "space") {
				offset += st.source.length;
				st = before[++i];
			}
			break;
		}
	}
	return offset;
}
// node_modules/yaml/browser/dist/compose/compose-node.js
const CN = {
	composeNode,
	composeEmptyNode
};
function composeNode(ctx, token, props, onError) {
	const atKey = ctx.atKey;
	const { spaceBefore, comment, anchor, tag } = props;
	let node;
	let isSrcToken = true;
	switch (token.type) {
		case "alias":
			node = composeAlias(ctx, token, onError);
			if (anchor || tag) onError(token, "ALIAS_PROPS", "An alias node must not specify any properties");
			break;
		case "scalar":
		case "single-quoted-scalar":
		case "double-quoted-scalar":
		case "block-scalar":
			node = composeScalar(ctx, token, tag, onError);
			if (anchor) node.anchor = anchor.source.substring(1);
			break;
		case "block-map":
		case "block-seq":
		case "flow-collection":
			try {
				node = composeCollection(CN, ctx, token, props, onError);
				if (anchor) node.anchor = anchor.source.substring(1);
			} catch (error) {
				onError(token, "RESOURCE_EXHAUSTION", error instanceof Error ? error.message : String(error));
			}
			break;
		default:
			onError(token, "UNEXPECTED_TOKEN", token.type === "error" ? token.message : `Unsupported token (type: ${token.type})`);
			isSrcToken = false;
	}
	node ?? (node = composeEmptyNode(ctx, token.offset, void 0, null, props, onError));
	if (anchor && node.anchor === "") onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
	if (atKey && ctx.options.stringKeys && (!isScalar(node) || typeof node.value !== "string" || node.tag && node.tag !== "tag:yaml.org,2002:str")) onError(tag ?? token, "NON_STRING_KEY", "With stringKeys, all keys must be strings");
	if (spaceBefore) node.spaceBefore = true;
	if (comment) {
		if (token.type === "scalar" && token.source === "") node.comment = comment;
		else node.commentBefore = comment;
	}
	if (ctx.options.keepSourceTokens && isSrcToken) node.srcToken = token;
	return node;
}
function composeEmptyNode(ctx, offset, before, pos, { spaceBefore, comment, anchor, tag, end }, onError) {
	const node = composeScalar(ctx, {
		type: "scalar",
		offset: emptyScalarPosition(offset, before, pos),
		indent: -1,
		source: ""
	}, tag, onError);
	if (anchor) {
		node.anchor = anchor.source.substring(1);
		if (node.anchor === "") onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
	}
	if (spaceBefore) node.spaceBefore = true;
	if (comment) {
		node.comment = comment;
		node.range[2] = end;
	}
	return node;
}
function composeAlias({ options }, { offset, source, end }, onError) {
	const alias = new Alias(source.substring(1));
	if (alias.source === "") onError(offset, "BAD_ALIAS", "Alias cannot be an empty string");
	if (alias.source.endsWith(":")) onError(offset + source.length - 1, "BAD_ALIAS", "Alias ending in : is ambiguous", true);
	const valueEnd = offset + source.length;
	const re = resolveEnd(end, valueEnd, options.strict, onError);
	alias.range = [
		offset,
		valueEnd,
		re.offset
	];
	if (re.comment) alias.comment = re.comment;
	return alias;
}
// node_modules/yaml/browser/dist/compose/compose-doc.js
function composeDoc(options, directives, { offset, start, value, end }, onError) {
	const doc = new Document(void 0, Object.assign({ _directives: directives }, options));
	const ctx = {
		atKey: false,
		atRoot: true,
		directives: doc.directives,
		options: doc.options,
		schema: doc.schema
	};
	const props = resolveProps(start, {
		indicator: "doc-start",
		next: value ?? end?.[0],
		offset,
		onError,
		parentIndent: 0,
		startOnNewline: true
	});
	if (props.found) {
		doc.directives.docStart = true;
		if (value && (value.type === "block-map" || value.type === "block-seq") && !props.hasNewline) onError(props.end, "MISSING_CHAR", "Block collection cannot start on same line with directives-end marker");
	}
	doc.contents = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, start, null, props, onError);
	const contentEnd = doc.contents.range[2];
	const re = resolveEnd(end, contentEnd, false, onError);
	if (re.comment) doc.comment = re.comment;
	doc.range = [
		offset,
		contentEnd,
		re.offset
	];
	return doc;
}
// node_modules/yaml/browser/dist/compose/composer.js
function getErrorPos(src) {
	if (typeof src === "number") return [src, src + 1];
	if (Array.isArray(src)) return src.length === 2 ? src : [src[0], src[1]];
	const { offset, source } = src;
	return [offset, offset + (typeof source === "string" ? source.length : 1)];
}
function parsePrelude(prelude) {
	let comment = "";
	let atComment = false;
	let afterEmptyLine = false;
	for (let i = 0; i < prelude.length; ++i) {
		const source = prelude[i];
		switch (source[0]) {
			case "#":
				comment += (comment === "" ? "" : afterEmptyLine ? "\n\n" : "\n") + (source.substring(1) || " ");
				atComment = true;
				afterEmptyLine = false;
				break;
			case "%":
				if (prelude[i + 1]?.[0] !== "#") i += 1;
				atComment = false;
				break;
			default:
				if (!atComment) afterEmptyLine = true;
				atComment = false;
		}
	}
	return {
		comment,
		afterEmptyLine
	};
}
/**
* Compose a stream of CST nodes into a stream of YAML Documents.
*
* ```ts
* import { Composer, Parser } from 'yaml'
*
* const src: string = ...
* const tokens = new Parser().parse(src)
* const docs = new Composer().compose(tokens)
* ```
*/
var Composer = class {
	constructor(options = {}) {
		this.doc = null;
		this.atDirectives = false;
		this.prelude = [];
		this.errors = [];
		this.warnings = [];
		this.onError = (source, code, message, warning) => {
			const pos = getErrorPos(source);
			if (warning) this.warnings.push(new YAMLWarning(pos, code, message));
			else this.errors.push(new YAMLParseError(pos, code, message));
		};
		this.directives = new Directives({ version: options.version || "1.2" });
		this.options = options;
	}
	decorate(doc, afterDoc) {
		const { comment, afterEmptyLine } = parsePrelude(this.prelude);
		if (comment) {
			const dc = doc.contents;
			if (afterDoc) doc.comment = doc.comment ? `${doc.comment}\n${comment}` : comment;
			else if (afterEmptyLine || doc.directives.docStart || !dc) doc.commentBefore = comment;
			else if (isCollection(dc) && !dc.flow && dc.items.length > 0) {
				let it = dc.items[0];
				if (isPair(it)) it = it.key;
				const cb = it.commentBefore;
				it.commentBefore = cb ? `${comment}\n${cb}` : comment;
			} else {
				const cb = dc.commentBefore;
				dc.commentBefore = cb ? `${comment}\n${cb}` : comment;
			}
		}
		if (afterDoc) {
			for (let i = 0; i < this.errors.length; ++i) doc.errors.push(this.errors[i]);
			for (let i = 0; i < this.warnings.length; ++i) doc.warnings.push(this.warnings[i]);
		} else {
			doc.errors = this.errors;
			doc.warnings = this.warnings;
		}
		this.prelude = [];
		this.errors = [];
		this.warnings = [];
	}
	/**
	* Current stream status information.
	*
	* Mostly useful at the end of input for an empty stream.
	*/
	streamInfo() {
		return {
			comment: parsePrelude(this.prelude).comment,
			directives: this.directives,
			errors: this.errors,
			warnings: this.warnings
		};
	}
	/**
	* Compose tokens into documents.
	*
	* @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
	* @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
	*/
	*compose(tokens, forceDoc = false, endOffset = -1) {
		for (const token of tokens) yield* this.next(token);
		yield* this.end(forceDoc, endOffset);
	}
	/** Advance the composer by one CST token. */
	*next(token) {
		switch (token.type) {
			case "directive":
				this.directives.add(token.source, (offset, message, warning) => {
					const pos = getErrorPos(token);
					pos[0] += offset;
					this.onError(pos, "BAD_DIRECTIVE", message, warning);
				});
				this.prelude.push(token.source);
				this.atDirectives = true;
				break;
			case "document": {
				const doc = composeDoc(this.options, this.directives, token, this.onError);
				if (this.atDirectives && !doc.directives.docStart) this.onError(token, "MISSING_CHAR", "Missing directives-end/doc-start indicator line");
				this.decorate(doc, false);
				if (this.doc) yield this.doc;
				this.doc = doc;
				this.atDirectives = false;
				break;
			}
			case "byte-order-mark":
			case "space": break;
			case "comment":
			case "newline":
				this.prelude.push(token.source);
				break;
			case "error": {
				const msg = token.source ? `${token.message}: ${JSON.stringify(token.source)}` : token.message;
				const error = new YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg);
				if (this.atDirectives || !this.doc) this.errors.push(error);
				else this.doc.errors.push(error);
				break;
			}
			case "doc-end": {
				if (!this.doc) {
					this.errors.push(new YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", "Unexpected doc-end without preceding document"));
					break;
				}
				this.doc.directives.docEnd = true;
				const end = resolveEnd(token.end, token.offset + token.source.length, this.doc.options.strict, this.onError);
				this.decorate(this.doc, true);
				if (end.comment) {
					const dc = this.doc.comment;
					this.doc.comment = dc ? `${dc}\n${end.comment}` : end.comment;
				}
				this.doc.range[2] = end.offset;
				break;
			}
			default: this.errors.push(new YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", `Unsupported token ${token.type}`));
		}
	}
	/**
	* Call at end of input to yield any remaining document.
	*
	* @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
	* @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
	*/
	*end(forceDoc = false, endOffset = -1) {
		if (this.doc) {
			this.decorate(this.doc, true);
			yield this.doc;
			this.doc = null;
		} else if (forceDoc) {
			const doc = new Document(void 0, Object.assign({ _directives: this.directives }, this.options));
			if (this.atDirectives) this.onError(endOffset, "MISSING_CHAR", "Missing directives-end indicator line");
			doc.range = [
				0,
				endOffset,
				endOffset
			];
			this.decorate(doc, false);
			yield doc;
		}
	}
};
// node_modules/yaml/browser/dist/parse/cst-visit.js
const BREAK = Symbol("break visit");
const SKIP = Symbol("skip children");
const REMOVE = Symbol("remove item");
/**
* Apply a visitor to a CST document or item.
*
* Walks through the tree (depth-first) starting from the root, calling a
* `visitor` function with two arguments when entering each item:
*   - `item`: The current item, which included the following members:
*     - `start: SourceToken[]` – Source tokens before the key or value,
*       possibly including its anchor or tag.
*     - `key?: Token | null` – Set for pair values. May then be `null`, if
*       the key before the `:` separator is empty.
*     - `sep?: SourceToken[]` – Source tokens between the key and the value,
*       which should include the `:` map value indicator if `value` is set.
*     - `value?: Token` – The value of a sequence item, or of a map pair.
*   - `path`: The steps from the root to the current node, as an array of
*     `['key' | 'value', number]` tuples.
*
* The return value of the visitor may be used to control the traversal:
*   - `undefined` (default): Do nothing and continue
*   - `visit.SKIP`: Do not visit the children of this token, continue with
*      next sibling
*   - `visit.BREAK`: Terminate traversal completely
*   - `visit.REMOVE`: Remove the current item, then continue with the next one
*   - `number`: Set the index of the next step. This is useful especially if
*     the index of the current token has changed.
*   - `function`: Define the next visitor for this item. After the original
*     visitor is called on item entry, next visitors are called after handling
*     a non-empty `key` and when exiting the item.
*/
function visit(cst, visitor) {
	if ("type" in cst && cst.type === "document") cst = {
		start: cst.start,
		value: cst.value
	};
	_visit(Object.freeze([]), cst, visitor);
}
/** Terminate visit traversal completely */
visit.BREAK = BREAK;
/** Do not visit the children of the current item */
visit.SKIP = SKIP;
/** Remove the current item */
visit.REMOVE = REMOVE;
/** Find the item at `path` from `cst` as the root */
visit.itemAtPath = (cst, path) => {
	let item = cst;
	for (const [field, index] of path) {
		const tok = item?.[field];
		if (tok && "items" in tok) item = tok.items[index];
		else return void 0;
	}
	return item;
};
/**
* Get the immediate parent collection of the item at `path` from `cst` as the root.
*
* Throws an error if the collection is not found, which should never happen if the item itself exists.
*/
visit.parentCollection = (cst, path) => {
	const parent = visit.itemAtPath(cst, path.slice(0, -1));
	const field = path[path.length - 1][0];
	const coll = parent?.[field];
	if (coll && "items" in coll) return coll;
	throw new Error("Parent collection not found");
};
function _visit(path, item, visitor) {
	let ctrl = visitor(item, path);
	if (typeof ctrl === "symbol") return ctrl;
	for (const field of ["key", "value"]) {
		const token = item[field];
		if (token && "items" in token) {
			for (let i = 0; i < token.items.length; ++i) {
				const ci = _visit(Object.freeze(path.concat([[field, i]])), token.items[i], visitor);
				if (typeof ci === "number") i = ci - 1;
				else if (ci === BREAK) return BREAK;
				else if (ci === REMOVE) {
					token.items.splice(i, 1);
					i -= 1;
				}
			}
			if (typeof ctrl === "function" && field === "key") ctrl = ctrl(item, path);
		}
	}
	return typeof ctrl === "function" ? ctrl(item, path) : ctrl;
}
/** Identify the type of a lexer token. May return `null` for unknown tokens. */
function tokenType(source) {
	switch (source) {
		case "﻿": return "byte-order-mark";
		case "": return "doc-mode";
		case "": return "flow-error-end";
		case "": return "scalar";
		case "---": return "doc-start";
		case "...": return "doc-end";
		case "":
		case "\n":
		case "\r\n": return "newline";
		case "-": return "seq-item-ind";
		case "?": return "explicit-key-ind";
		case ":": return "map-value-ind";
		case "{": return "flow-map-start";
		case "}": return "flow-map-end";
		case "[": return "flow-seq-start";
		case "]": return "flow-seq-end";
		case ",": return "comma";
	}
	switch (source[0]) {
		case " ":
		case "	": return "space";
		case "#": return "comment";
		case "%": return "directive-line";
		case "*": return "alias";
		case "&": return "anchor";
		case "!": return "tag";
		case "'": return "single-quoted-scalar";
		case "\"": return "double-quoted-scalar";
		case "|":
		case ">": return "block-scalar-header";
	}
	return null;
}
// node_modules/yaml/browser/dist/parse/lexer.js
function isEmpty(ch) {
	switch (ch) {
		case void 0:
		case " ":
		case "\n":
		case "\r":
		case "	": return true;
		default: return false;
	}
}
const hexDigits = /* @__PURE__ */ new Set("0123456789ABCDEFabcdef");
const tagChars = /* @__PURE__ */ new Set("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-#;/?:@&=+$_.!~*'()");
const flowIndicatorChars = /* @__PURE__ */ new Set(",[]{}");
const invalidAnchorChars = /* @__PURE__ */ new Set(" ,[]{}\n\r	");
const isNotAnchorChar = (ch) => !ch || invalidAnchorChars.has(ch);
/**
* Splits an input string into lexical tokens, i.e. smaller strings that are
* easily identifiable by `tokens.tokenType()`.
*
* Lexing starts always in a "stream" context. Incomplete input may be buffered
* until a complete token can be emitted.
*
* In addition to slices of the original input, the following control characters
* may also be emitted:
*
* - `\x02` (Start of Text): A document starts with the next token
* - `\x18` (Cancel): Unexpected end of flow-mode (indicates an error)
* - `\x1f` (Unit Separator): Next token is a scalar value
* - `\u{FEFF}` (Byte order mark): Emitted separately outside documents
*/
var Lexer = class {
	constructor() {
		/**
		* Flag indicating whether the end of the current buffer marks the end of
		* all input
		*/
		this.atEnd = false;
		/**
		* Explicit indent set in block scalar header, as an offset from the current
		* minimum indent, so e.g. set to 1 from a header `|2+`. Set to -1 if not
		* explicitly set.
		*/
		this.blockScalarIndent = -1;
		/**
		* Block scalars that include a + (keep) chomping indicator in their header
		* include trailing empty lines, which are otherwise excluded from the
		* scalar's contents.
		*/
		this.blockScalarKeep = false;
		/** Current input */
		this.buffer = "";
		/**
		* Flag noting whether the map value indicator : can immediately follow this
		* node within a flow context.
		*/
		this.flowKey = false;
		/** Count of surrounding flow collection levels. */
		this.flowLevel = 0;
		/**
		* Minimum level of indentation required for next lines to be parsed as a
		* part of the current scalar value.
		*/
		this.indentNext = 0;
		/** Indentation level of the current line. */
		this.indentValue = 0;
		/** Position of the next \n character. */
		this.lineEndPos = null;
		/** Stores the state of the lexer if reaching the end of incpomplete input */
		this.next = null;
		/** A pointer to `buffer`; the current position of the lexer. */
		this.pos = 0;
	}
	/**
	* Generate YAML tokens from the `source` string. If `incomplete`,
	* a part of the last line may be left as a buffer for the next call.
	*
	* @returns A generator of lexical tokens
	*/
	*lex(source, incomplete = false) {
		if (source) {
			if (typeof source !== "string") throw TypeError("source is not a string");
			this.buffer = this.buffer ? this.buffer + source : source;
			this.lineEndPos = null;
		}
		this.atEnd = !incomplete;
		let next = this.next ?? "stream";
		while (next && (incomplete || this.hasChars(1))) next = yield* this.parseNext(next);
	}
	atLineEnd() {
		let i = this.pos;
		let ch = this.buffer[i];
		while (ch === " " || ch === "	") ch = this.buffer[++i];
		if (!ch || ch === "#" || ch === "\n") return true;
		if (ch === "\r") return this.buffer[i + 1] === "\n";
		return false;
	}
	charAt(n) {
		return this.buffer[this.pos + n];
	}
	continueScalar(offset) {
		let ch = this.buffer[offset];
		if (this.indentNext > 0) {
			let indent = 0;
			while (ch === " ") ch = this.buffer[++indent + offset];
			if (ch === "\r") {
				const next = this.buffer[indent + offset + 1];
				if (next === "\n" || !next && !this.atEnd) return offset + indent + 1;
			}
			return ch === "\n" || indent >= this.indentNext || !ch && !this.atEnd ? offset + indent : -1;
		}
		if (ch === "-" || ch === ".") {
			const dt = this.buffer.substr(offset, 3);
			if ((dt === "---" || dt === "...") && isEmpty(this.buffer[offset + 3])) return -1;
		}
		return offset;
	}
	getLine() {
		let end = this.lineEndPos;
		if (typeof end !== "number" || end !== -1 && end < this.pos) {
			end = this.buffer.indexOf("\n", this.pos);
			this.lineEndPos = end;
		}
		if (end === -1) return this.atEnd ? this.buffer.substring(this.pos) : null;
		if (this.buffer[end - 1] === "\r") end -= 1;
		return this.buffer.substring(this.pos, end);
	}
	hasChars(n) {
		return this.pos + n <= this.buffer.length;
	}
	setNext(state) {
		this.buffer = this.buffer.substring(this.pos);
		this.pos = 0;
		this.lineEndPos = null;
		this.next = state;
		return null;
	}
	peek(n) {
		return this.buffer.substr(this.pos, n);
	}
	*parseNext(next) {
		switch (next) {
			case "stream": return yield* this.parseStream();
			case "line-start": return yield* this.parseLineStart();
			case "block-start": return yield* this.parseBlockStart();
			case "doc": return yield* this.parseDocument();
			case "flow": return yield* this.parseFlowCollection();
			case "quoted-scalar": return yield* this.parseQuotedScalar();
			case "block-scalar": return yield* this.parseBlockScalar();
			case "plain-scalar": return yield* this.parsePlainScalar();
		}
	}
	*parseStream() {
		let line = this.getLine();
		if (line === null) return this.setNext("stream");
		if (line[0] === "﻿") {
			yield* this.pushCount(1);
			line = line.substring(1);
		}
		if (line[0] === "%") {
			let dirEnd = line.length;
			let cs = line.indexOf("#");
			while (cs !== -1) {
				const ch = line[cs - 1];
				if (ch === " " || ch === "	") {
					dirEnd = cs - 1;
					break;
				} else cs = line.indexOf("#", cs + 1);
			}
			while (true) {
				const ch = line[dirEnd - 1];
				if (ch === " " || ch === "	") dirEnd -= 1;
				else break;
			}
			const n = (yield* this.pushCount(dirEnd)) + (yield* this.pushSpaces(true));
			yield* this.pushCount(line.length - n);
			this.pushNewline();
			return "stream";
		}
		if (this.atLineEnd()) {
			const sp = yield* this.pushSpaces(true);
			yield* this.pushCount(line.length - sp);
			yield* this.pushNewline();
			return "stream";
		}
		yield "";
		return yield* this.parseLineStart();
	}
	*parseLineStart() {
		const ch = this.charAt(0);
		if (!ch && !this.atEnd) return this.setNext("line-start");
		if (ch === "-" || ch === ".") {
			if (!this.atEnd && !this.hasChars(4)) return this.setNext("line-start");
			const s = this.peek(3);
			if ((s === "---" || s === "...") && isEmpty(this.charAt(3))) {
				yield* this.pushCount(3);
				this.indentValue = 0;
				this.indentNext = 0;
				return s === "---" ? "doc" : "stream";
			}
		}
		this.indentValue = yield* this.pushSpaces(false);
		if (this.indentNext > this.indentValue && !isEmpty(this.charAt(1))) this.indentNext = this.indentValue;
		return yield* this.parseBlockStart();
	}
	*parseBlockStart() {
		const [ch0, ch1] = this.peek(2);
		if (!ch1 && !this.atEnd) return this.setNext("block-start");
		if ((ch0 === "-" || ch0 === "?" || ch0 === ":") && isEmpty(ch1)) {
			const n = (yield* this.pushCount(1)) + (yield* this.pushSpaces(true));
			this.indentNext = this.indentValue + 1;
			this.indentValue += n;
			return "block-start";
		}
		return "doc";
	}
	*parseDocument() {
		yield* this.pushSpaces(true);
		const line = this.getLine();
		if (line === null) return this.setNext("doc");
		let n = yield* this.pushIndicators();
		switch (line[n]) {
			case "#": yield* this.pushCount(line.length - n);
			case void 0:
				yield* this.pushNewline();
				return yield* this.parseLineStart();
			case "{":
			case "[":
				yield* this.pushCount(1);
				this.flowKey = false;
				this.flowLevel = 1;
				return "flow";
			case "}":
			case "]":
				yield* this.pushCount(1);
				return "doc";
			case "*":
				yield* this.pushUntil(isNotAnchorChar);
				return "doc";
			case "\"":
			case "'": return yield* this.parseQuotedScalar();
			case "|":
			case ">":
				n += yield* this.parseBlockScalarHeader();
				n += yield* this.pushSpaces(true);
				yield* this.pushCount(line.length - n);
				yield* this.pushNewline();
				return yield* this.parseBlockScalar();
			default: return yield* this.parsePlainScalar();
		}
	}
	*parseFlowCollection() {
		let nl, sp;
		let indent = -1;
		do {
			nl = yield* this.pushNewline();
			if (nl > 0) {
				sp = yield* this.pushSpaces(false);
				this.indentValue = indent = sp;
			} else sp = 0;
			sp += yield* this.pushSpaces(true);
		} while (nl + sp > 0);
		const line = this.getLine();
		if (line === null) return this.setNext("flow");
		if (indent !== -1 && indent < this.indentNext && line[0] !== "#" || indent === 0 && (line.startsWith("---") || line.startsWith("...")) && isEmpty(line[3])) {
			if (!(indent === this.indentNext - 1 && this.flowLevel === 1 && (line[0] === "]" || line[0] === "}"))) {
				this.flowLevel = 0;
				yield "";
				return yield* this.parseLineStart();
			}
		}
		let n = 0;
		while (line[n] === ",") {
			n += yield* this.pushCount(1);
			n += yield* this.pushSpaces(true);
			this.flowKey = false;
		}
		n += yield* this.pushIndicators();
		switch (line[n]) {
			case void 0: return "flow";
			case "#":
				yield* this.pushCount(line.length - n);
				return "flow";
			case "{":
			case "[":
				yield* this.pushCount(1);
				this.flowKey = false;
				this.flowLevel += 1;
				return "flow";
			case "}":
			case "]":
				yield* this.pushCount(1);
				this.flowKey = true;
				this.flowLevel -= 1;
				return this.flowLevel ? "flow" : "doc";
			case "*":
				yield* this.pushUntil(isNotAnchorChar);
				return "flow";
			case "\"":
			case "'":
				this.flowKey = true;
				return yield* this.parseQuotedScalar();
			case ":": {
				const next = this.charAt(1);
				if (this.flowKey || isEmpty(next) || next === ",") {
					this.flowKey = false;
					yield* this.pushCount(1);
					yield* this.pushSpaces(true);
					return "flow";
				}
			}
			default:
				this.flowKey = false;
				return yield* this.parsePlainScalar();
		}
	}
	*parseQuotedScalar() {
		const quote = this.charAt(0);
		let end = this.buffer.indexOf(quote, this.pos + 1);
		if (quote === "'") while (end !== -1 && this.buffer[end + 1] === "'") end = this.buffer.indexOf("'", end + 2);
		else while (end !== -1) {
			let n = 0;
			while (this.buffer[end - 1 - n] === "\\") n += 1;
			if (n % 2 === 0) break;
			end = this.buffer.indexOf("\"", end + 1);
		}
		const qb = this.buffer.substring(0, end);
		let nl = qb.indexOf("\n", this.pos);
		if (nl !== -1) {
			while (nl !== -1) {
				const cs = this.continueScalar(nl + 1);
				if (cs === -1) break;
				nl = qb.indexOf("\n", cs);
			}
			if (nl !== -1) end = nl - (qb[nl - 1] === "\r" ? 2 : 1);
		}
		if (end === -1) {
			if (!this.atEnd) return this.setNext("quoted-scalar");
			end = this.buffer.length;
		}
		yield* this.pushToIndex(end + 1, false);
		return this.flowLevel ? "flow" : "doc";
	}
	*parseBlockScalarHeader() {
		this.blockScalarIndent = -1;
		this.blockScalarKeep = false;
		let i = this.pos;
		while (true) {
			const ch = this.buffer[++i];
			if (ch === "+") this.blockScalarKeep = true;
			else if (ch > "0" && ch <= "9") this.blockScalarIndent = Number(ch) - 1;
			else if (ch !== "-") break;
		}
		return yield* this.pushUntil((ch) => isEmpty(ch) || ch === "#");
	}
	*parseBlockScalar() {
		let nl = this.pos - 1;
		let indent = 0;
		let ch;
		loop: for (let i = this.pos; ch = this.buffer[i]; ++i) switch (ch) {
			case " ":
				indent += 1;
				break;
			case "\n":
				nl = i;
				indent = 0;
				break;
			case "\r": {
				const next = this.buffer[i + 1];
				if (!next && !this.atEnd) return this.setNext("block-scalar");
				if (next === "\n") break;
			}
			default: break loop;
		}
		if (!ch && !this.atEnd) return this.setNext("block-scalar");
		if (indent >= this.indentNext) {
			if (this.blockScalarIndent === -1) this.indentNext = indent;
			else this.indentNext = this.blockScalarIndent + (this.indentNext === 0 ? 1 : this.indentNext);
			do {
				const cs = this.continueScalar(nl + 1);
				if (cs === -1) break;
				nl = this.buffer.indexOf("\n", cs);
			} while (nl !== -1);
			if (nl === -1) {
				if (!this.atEnd) return this.setNext("block-scalar");
				nl = this.buffer.length;
			}
		}
		let i = nl + 1;
		ch = this.buffer[i];
		while (ch === " ") ch = this.buffer[++i];
		if (ch === "	") {
			while (ch === "	" || ch === " " || ch === "\r" || ch === "\n") ch = this.buffer[++i];
			nl = i - 1;
		} else if (!this.blockScalarKeep) do {
			let i = nl - 1;
			let ch = this.buffer[i];
			if (ch === "\r") ch = this.buffer[--i];
			const lastChar = i;
			while (ch === " ") ch = this.buffer[--i];
			if (ch === "\n" && i >= this.pos && i + 1 + indent > lastChar) nl = i;
			else break;
		} while (true);
		yield "";
		yield* this.pushToIndex(nl + 1, true);
		return yield* this.parseLineStart();
	}
	*parsePlainScalar() {
		const inFlow = this.flowLevel > 0;
		let end = this.pos - 1;
		let i = this.pos - 1;
		let ch;
		while (ch = this.buffer[++i]) if (ch === ":") {
			const next = this.buffer[i + 1];
			if (isEmpty(next) || inFlow && flowIndicatorChars.has(next)) break;
			end = i;
		} else if (isEmpty(ch)) {
			let next = this.buffer[i + 1];
			if (ch === "\r") {
				if (next === "\n") {
					i += 1;
					ch = "\n";
					next = this.buffer[i + 1];
				} else end = i;
			}
			if (next === "#" || inFlow && flowIndicatorChars.has(next)) break;
			if (ch === "\n") {
				const cs = this.continueScalar(i + 1);
				if (cs === -1) break;
				i = Math.max(i, cs - 2);
			}
		} else {
			if (inFlow && flowIndicatorChars.has(ch)) break;
			end = i;
		}
		if (!ch && !this.atEnd) return this.setNext("plain-scalar");
		yield "";
		yield* this.pushToIndex(end + 1, true);
		return inFlow ? "flow" : "doc";
	}
	*pushCount(n) {
		if (n > 0) {
			yield this.buffer.substr(this.pos, n);
			this.pos += n;
			return n;
		}
		return 0;
	}
	*pushToIndex(i, allowEmpty) {
		const s = this.buffer.slice(this.pos, i);
		if (s) {
			yield s;
			this.pos += s.length;
			return s.length;
		} else if (allowEmpty) yield "";
		return 0;
	}
	*pushIndicators() {
		let n = 0;
		loop: while (true) {
			switch (this.charAt(0)) {
				case "!":
					n += yield* this.pushTag();
					n += yield* this.pushSpaces(true);
					continue loop;
				case "&":
					n += yield* this.pushUntil(isNotAnchorChar);
					n += yield* this.pushSpaces(true);
					continue loop;
				case "-":
				case "?":
				case ":": {
					const inFlow = this.flowLevel > 0;
					const ch1 = this.charAt(1);
					if (isEmpty(ch1) || inFlow && flowIndicatorChars.has(ch1)) {
						if (!inFlow) this.indentNext = this.indentValue + 1;
						else if (this.flowKey) this.flowKey = false;
						n += yield* this.pushCount(1);
						n += yield* this.pushSpaces(true);
						continue loop;
					}
				}
			}
			break loop;
		}
		return n;
	}
	*pushTag() {
		if (this.charAt(1) === "<") {
			let i = this.pos + 2;
			let ch = this.buffer[i];
			while (!isEmpty(ch) && ch !== ">") ch = this.buffer[++i];
			return yield* this.pushToIndex(ch === ">" ? i + 1 : i, false);
		} else {
			let i = this.pos + 1;
			let ch = this.buffer[i];
			while (ch) if (tagChars.has(ch)) ch = this.buffer[++i];
			else if (ch === "%" && hexDigits.has(this.buffer[i + 1]) && hexDigits.has(this.buffer[i + 2])) ch = this.buffer[i += 3];
			else break;
			return yield* this.pushToIndex(i, false);
		}
	}
	*pushNewline() {
		const ch = this.buffer[this.pos];
		if (ch === "\n") return yield* this.pushCount(1);
		else if (ch === "\r" && this.charAt(1) === "\n") return yield* this.pushCount(2);
		else return 0;
	}
	*pushSpaces(allowTabs) {
		let i = this.pos - 1;
		let ch;
		do
			ch = this.buffer[++i];
		while (ch === " " || allowTabs && ch === "	");
		const n = i - this.pos;
		if (n > 0) {
			yield this.buffer.substr(this.pos, n);
			this.pos = i;
		}
		return n;
	}
	*pushUntil(test) {
		let i = this.pos;
		let ch = this.buffer[i];
		while (!test(ch)) ch = this.buffer[++i];
		return yield* this.pushToIndex(i, false);
	}
};
// node_modules/yaml/browser/dist/parse/line-counter.js
/**
* Tracks newlines during parsing in order to provide an efficient API for
* determining the one-indexed `{ line, col }` position for any offset
* within the input.
*/
var LineCounter = class {
	constructor() {
		this.lineStarts = [];
		/**
		* Should be called in ascending order. Otherwise, call
		* `lineCounter.lineStarts.sort()` before calling `linePos()`.
		*/
		this.addNewLine = (offset) => this.lineStarts.push(offset);
		/**
		* Performs a binary search and returns the 1-indexed { line, col }
		* position of `offset`. If `line === 0`, `addNewLine` has never been
		* called or `offset` is before the first known newline.
		*/
		this.linePos = (offset) => {
			let low = 0;
			let high = this.lineStarts.length;
			while (low < high) {
				const mid = low + high >> 1;
				if (this.lineStarts[mid] < offset) low = mid + 1;
				else high = mid;
			}
			if (this.lineStarts[low] === offset) return {
				line: low + 1,
				col: 1
			};
			if (low === 0) return {
				line: 0,
				col: offset
			};
			const start = this.lineStarts[low - 1];
			return {
				line: low,
				col: offset - start + 1
			};
		};
	}
};
// node_modules/yaml/browser/dist/parse/parser.js
function includesToken(list, type) {
	for (let i = 0; i < list.length; ++i) if (list[i].type === type) return true;
	return false;
}
function findNonEmptyIndex(list) {
	for (let i = 0; i < list.length; ++i) switch (list[i].type) {
		case "space":
		case "comment":
		case "newline": break;
		default: return i;
	}
	return -1;
}
function isFlowToken(token) {
	switch (token?.type) {
		case "alias":
		case "scalar":
		case "single-quoted-scalar":
		case "double-quoted-scalar":
		case "flow-collection": return true;
		default: return false;
	}
}
function getPrevProps(parent) {
	switch (parent.type) {
		case "document": return parent.start;
		case "block-map": {
			const it = parent.items[parent.items.length - 1];
			return it.sep ?? it.start;
		}
		case "block-seq": return parent.items[parent.items.length - 1].start;
		/* istanbul ignore next should not happen */
		default: return [];
	}
}
/** Note: May modify input array */
function getFirstKeyStartProps(prev) {
	if (prev.length === 0) return [];
	let i = prev.length;
	loop: while (--i >= 0) switch (prev[i].type) {
		case "doc-start":
		case "explicit-key-ind":
		case "map-value-ind":
		case "seq-item-ind":
		case "newline": break loop;
	}
	while (prev[++i]?.type === "space");
	return prev.splice(i, prev.length);
}
function arrayPushArray(target, source) {
	if (source.length < 1e5) Array.prototype.push.apply(target, source);
	else for (let i = 0; i < source.length; ++i) target.push(source[i]);
}
function fixFlowSeqItems(fc) {
	if (fc.start.type === "flow-seq-start") {
		for (const it of fc.items) if (it.sep && !it.value && !includesToken(it.start, "explicit-key-ind") && !includesToken(it.sep, "map-value-ind")) {
			if (it.key) it.value = it.key;
			delete it.key;
			if (isFlowToken(it.value)) {
				if (it.value.end) arrayPushArray(it.value.end, it.sep);
				else it.value.end = it.sep;
			} else arrayPushArray(it.start, it.sep);
			delete it.sep;
		}
	}
}
/**
* A YAML concrete syntax tree (CST) parser
*
* ```ts
* const src: string = ...
* for (const token of new Parser().parse(src)) {
*   // token: Token
* }
* ```
*
* To use the parser with a user-provided lexer:
*
* ```ts
* function* parse(source: string, lexer: Lexer) {
*   const parser = new Parser()
*   for (const lexeme of lexer.lex(source))
*     yield* parser.next(lexeme)
*   yield* parser.end()
* }
*
* const src: string = ...
* const lexer = new Lexer()
* for (const token of parse(src, lexer)) {
*   // token: Token
* }
* ```
*/
var Parser = class {
	/**
	* @param onNewLine - If defined, called separately with the start position of
	*   each new line (in `parse()`, including the start of input).
	*/
	constructor(onNewLine) {
		/** If true, space and sequence indicators count as indentation */
		this.atNewLine = true;
		/** If true, next token is a scalar value */
		this.atScalar = false;
		/** Current indentation level */
		this.indent = 0;
		/** Current offset since the start of parsing */
		this.offset = 0;
		/** On the same line with a block map key */
		this.onKeyLine = false;
		/** Top indicates the node that's currently being built */
		this.stack = [];
		/** The source of the current token, set in parse() */
		this.source = "";
		/** The type of the current token, set in parse() */
		this.type = "";
		this.lexer = new Lexer();
		this.onNewLine = onNewLine;
	}
	/**
	* Parse `source` as a YAML stream.
	* If `incomplete`, a part of the last line may be left as a buffer for the next call.
	*
	* Errors are not thrown, but yielded as `{ type: 'error', message }` tokens.
	*
	* @returns A generator of tokens representing each directive, document, and other structure.
	*/
	*parse(source, incomplete = false) {
		if (this.onNewLine && this.offset === 0) this.onNewLine(0);
		for (const lexeme of this.lexer.lex(source, incomplete)) yield* this.next(lexeme);
		if (!incomplete) yield* this.end();
	}
	/**
	* Advance the parser by the `source` of one lexical token.
	*/
	*next(source) {
		this.source = source;
		if (this.atScalar) {
			this.atScalar = false;
			yield* this.step();
			this.offset += source.length;
			return;
		}
		const type = tokenType(source);
		if (!type) {
			const message = `Not a YAML token: ${source}`;
			yield* this.pop({
				type: "error",
				offset: this.offset,
				message,
				source
			});
			this.offset += source.length;
		} else if (type === "scalar") {
			this.atNewLine = false;
			this.atScalar = true;
			this.type = "scalar";
		} else {
			this.type = type;
			yield* this.step();
			switch (type) {
				case "newline":
					this.atNewLine = true;
					this.indent = 0;
					if (this.onNewLine) this.onNewLine(this.offset + source.length);
					break;
				case "space":
					if (this.atNewLine && source[0] === " ") this.indent += source.length;
					break;
				case "explicit-key-ind":
				case "map-value-ind":
				case "seq-item-ind":
					if (this.atNewLine) this.indent += source.length;
					break;
				case "doc-mode":
				case "flow-error-end": return;
				default: this.atNewLine = false;
			}
			this.offset += source.length;
		}
	}
	/** Call at end of input to push out any remaining constructions */
	*end() {
		while (this.stack.length > 0) yield* this.pop();
	}
	get sourceToken() {
		return {
			type: this.type,
			offset: this.offset,
			indent: this.indent,
			source: this.source
		};
	}
	*step() {
		const top = this.peek(1);
		if (this.type === "doc-end" && top?.type !== "doc-end") {
			while (this.stack.length > 0) yield* this.pop();
			this.stack.push({
				type: "doc-end",
				offset: this.offset,
				source: this.source
			});
			return;
		}
		if (!top) return yield* this.stream();
		switch (top.type) {
			case "document": return yield* this.document(top);
			case "alias":
			case "scalar":
			case "single-quoted-scalar":
			case "double-quoted-scalar": return yield* this.scalar(top);
			case "block-scalar": return yield* this.blockScalar(top);
			case "block-map": return yield* this.blockMap(top);
			case "block-seq": return yield* this.blockSequence(top);
			case "flow-collection": return yield* this.flowCollection(top);
			case "doc-end": return yield* this.documentEnd(top);
		}
		/* istanbul ignore next should not happen */
		yield* this.pop();
	}
	peek(n) {
		return this.stack[this.stack.length - n];
	}
	*pop(error) {
		const token = error ?? this.stack.pop();
		/* istanbul ignore if should not happen */
		if (!token) yield {
			type: "error",
			offset: this.offset,
			source: "",
			message: "Tried to pop an empty stack"
		};
		else if (this.stack.length === 0) yield token;
		else {
			const top = this.peek(1);
			if (token.type === "block-scalar") token.indent = "indent" in top ? top.indent : 0;
			else if (token.type === "flow-collection" && top.type === "document") token.indent = 0;
			if (token.type === "flow-collection") fixFlowSeqItems(token);
			switch (top.type) {
				case "document":
					top.value = token;
					break;
				case "block-scalar":
					top.props.push(token);
					break;
				case "block-map": {
					const it = top.items[top.items.length - 1];
					if (it.value) {
						top.items.push({
							start: [],
							key: token,
							sep: []
						});
						this.onKeyLine = true;
						return;
					} else if (it.sep) it.value = token;
					else {
						Object.assign(it, {
							key: token,
							sep: []
						});
						this.onKeyLine = !it.explicitKey;
						return;
					}
					break;
				}
				case "block-seq": {
					const it = top.items[top.items.length - 1];
					if (it.value) top.items.push({
						start: [],
						value: token
					});
					else it.value = token;
					break;
				}
				case "flow-collection": {
					const it = top.items[top.items.length - 1];
					if (!it || it.value) top.items.push({
						start: [],
						key: token,
						sep: []
					});
					else if (it.sep) it.value = token;
					else Object.assign(it, {
						key: token,
						sep: []
					});
					return;
				}
				/* istanbul ignore next should not happen */
				default:
					yield* this.pop();
					yield* this.pop(token);
			}
			if ((top.type === "document" || top.type === "block-map" || top.type === "block-seq") && (token.type === "block-map" || token.type === "block-seq")) {
				const last = token.items[token.items.length - 1];
				if (last && !last.sep && !last.value && last.start.length > 0 && findNonEmptyIndex(last.start) === -1 && (token.indent === 0 || last.start.every((st) => st.type !== "comment" || st.indent < token.indent))) {
					if (top.type === "document") top.end = last.start;
					else top.items.push({ start: last.start });
					token.items.splice(-1, 1);
				}
			}
		}
	}
	*stream() {
		switch (this.type) {
			case "directive-line":
				yield {
					type: "directive",
					offset: this.offset,
					source: this.source
				};
				return;
			case "byte-order-mark":
			case "space":
			case "comment":
			case "newline":
				yield this.sourceToken;
				return;
			case "doc-mode":
			case "doc-start": {
				const doc = {
					type: "document",
					offset: this.offset,
					start: []
				};
				if (this.type === "doc-start") doc.start.push(this.sourceToken);
				this.stack.push(doc);
				return;
			}
		}
		yield {
			type: "error",
			offset: this.offset,
			message: `Unexpected ${this.type} token in YAML stream`,
			source: this.source
		};
	}
	*document(doc) {
		if (doc.value) return yield* this.lineEnd(doc);
		switch (this.type) {
			case "doc-start":
				if (findNonEmptyIndex(doc.start) !== -1) {
					yield* this.pop();
					yield* this.step();
				} else doc.start.push(this.sourceToken);
				return;
			case "anchor":
			case "tag":
			case "space":
			case "comment":
			case "newline":
				doc.start.push(this.sourceToken);
				return;
		}
		const bv = this.startBlockValue(doc);
		if (bv) this.stack.push(bv);
		else yield {
			type: "error",
			offset: this.offset,
			message: `Unexpected ${this.type} token in YAML document`,
			source: this.source
		};
	}
	*scalar(scalar) {
		if (this.type === "map-value-ind") {
			const start = getFirstKeyStartProps(getPrevProps(this.peek(2)));
			let sep;
			if (scalar.end) {
				sep = scalar.end;
				sep.push(this.sourceToken);
				delete scalar.end;
			} else sep = [this.sourceToken];
			const map = {
				type: "block-map",
				offset: scalar.offset,
				indent: scalar.indent,
				items: [{
					start,
					key: scalar,
					sep
				}]
			};
			this.onKeyLine = true;
			this.stack[this.stack.length - 1] = map;
		} else yield* this.lineEnd(scalar);
	}
	*blockScalar(scalar) {
		switch (this.type) {
			case "space":
			case "comment":
			case "newline":
				scalar.props.push(this.sourceToken);
				return;
			case "scalar":
				scalar.source = this.source;
				this.atNewLine = true;
				this.indent = 0;
				if (this.onNewLine) {
					let nl = this.source.indexOf("\n") + 1;
					while (nl !== 0) {
						this.onNewLine(this.offset + nl);
						nl = this.source.indexOf("\n", nl) + 1;
					}
				}
				yield* this.pop();
				break;
			/* istanbul ignore next should not happen */
			default:
				yield* this.pop();
				yield* this.step();
		}
	}
	*blockMap(map) {
		const it = map.items[map.items.length - 1];
		switch (this.type) {
			case "newline":
				this.onKeyLine = false;
				if (it.value) {
					const end = "end" in it.value ? it.value.end : void 0;
					if ((Array.isArray(end) ? end[end.length - 1] : void 0)?.type === "comment") end?.push(this.sourceToken);
					else map.items.push({ start: [this.sourceToken] });
				} else if (it.sep) it.sep.push(this.sourceToken);
				else it.start.push(this.sourceToken);
				return;
			case "space":
			case "comment":
				if (it.value) map.items.push({ start: [this.sourceToken] });
				else if (it.sep) it.sep.push(this.sourceToken);
				else {
					if (this.atIndentedComment(it.start, map.indent)) {
						const end = map.items[map.items.length - 2]?.value?.end;
						if (Array.isArray(end)) {
							arrayPushArray(end, it.start);
							end.push(this.sourceToken);
							map.items.pop();
							return;
						}
					}
					it.start.push(this.sourceToken);
				}
				return;
		}
		if (this.indent >= map.indent) {
			const atMapIndent = !this.onKeyLine && this.indent === map.indent;
			const atNextItem = atMapIndent && (it.sep || it.explicitKey) && this.type !== "seq-item-ind";
			let start = [];
			if (atNextItem && it.sep && !it.value) {
				const nl = [];
				for (let i = 0; i < it.sep.length; ++i) {
					const st = it.sep[i];
					switch (st.type) {
						case "newline":
							nl.push(i);
							break;
						case "space": break;
						case "comment":
							if (st.indent > map.indent) nl.length = 0;
							break;
						default: nl.length = 0;
					}
				}
				if (nl.length >= 2) start = it.sep.splice(nl[1]);
			}
			switch (this.type) {
				case "anchor":
				case "tag":
					if (atNextItem || it.value) {
						start.push(this.sourceToken);
						map.items.push({ start });
						this.onKeyLine = true;
					} else if (it.sep) it.sep.push(this.sourceToken);
					else it.start.push(this.sourceToken);
					return;
				case "explicit-key-ind":
					if (!it.sep && !it.explicitKey) {
						it.start.push(this.sourceToken);
						it.explicitKey = true;
					} else if (atNextItem || it.value) {
						start.push(this.sourceToken);
						map.items.push({
							start,
							explicitKey: true
						});
					} else this.stack.push({
						type: "block-map",
						offset: this.offset,
						indent: this.indent,
						items: [{
							start: [this.sourceToken],
							explicitKey: true
						}]
					});
					this.onKeyLine = true;
					return;
				case "map-value-ind":
					if (it.explicitKey) {
						if (!it.sep) {
							if (includesToken(it.start, "newline")) Object.assign(it, {
								key: null,
								sep: [this.sourceToken]
							});
							else {
								const start = getFirstKeyStartProps(it.start);
								this.stack.push({
									type: "block-map",
									offset: this.offset,
									indent: this.indent,
									items: [{
										start,
										key: null,
										sep: [this.sourceToken]
									}]
								});
							}
						} else if (it.value) map.items.push({
							start: [],
							key: null,
							sep: [this.sourceToken]
						});
						else if (includesToken(it.sep, "map-value-ind")) this.stack.push({
							type: "block-map",
							offset: this.offset,
							indent: this.indent,
							items: [{
								start,
								key: null,
								sep: [this.sourceToken]
							}]
						});
						else if (isFlowToken(it.key) && !includesToken(it.sep, "newline")) {
							const start = getFirstKeyStartProps(it.start);
							const key = it.key;
							const sep = it.sep;
							sep.push(this.sourceToken);
							delete it.key;
							delete it.sep;
							this.stack.push({
								type: "block-map",
								offset: this.offset,
								indent: this.indent,
								items: [{
									start,
									key,
									sep
								}]
							});
						} else if (start.length > 0) it.sep = it.sep.concat(start, this.sourceToken);
						else it.sep.push(this.sourceToken);
					} else if (!it.sep) Object.assign(it, {
						key: null,
						sep: [this.sourceToken]
					});
					else if (it.value || atNextItem) map.items.push({
						start,
						key: null,
						sep: [this.sourceToken]
					});
					else if (includesToken(it.sep, "map-value-ind")) this.stack.push({
						type: "block-map",
						offset: this.offset,
						indent: this.indent,
						items: [{
							start: [],
							key: null,
							sep: [this.sourceToken]
						}]
					});
					else it.sep.push(this.sourceToken);
					this.onKeyLine = true;
					return;
				case "alias":
				case "scalar":
				case "single-quoted-scalar":
				case "double-quoted-scalar": {
					const fs = this.flowScalar(this.type);
					if (atNextItem || it.value) {
						map.items.push({
							start,
							key: fs,
							sep: []
						});
						this.onKeyLine = true;
					} else if (it.sep) this.stack.push(fs);
					else {
						Object.assign(it, {
							key: fs,
							sep: []
						});
						this.onKeyLine = true;
					}
					return;
				}
				default: {
					const bv = this.startBlockValue(map);
					if (bv) {
						if (bv.type === "block-seq") {
							if (!it.explicitKey && it.sep && !includesToken(it.sep, "newline")) {
								yield* this.pop({
									type: "error",
									offset: this.offset,
									message: "Unexpected block-seq-ind on same line with key",
									source: this.source
								});
								return;
							}
						} else if (atMapIndent) map.items.push({ start });
						this.stack.push(bv);
						return;
					}
				}
			}
		}
		yield* this.pop();
		yield* this.step();
	}
	*blockSequence(seq) {
		const it = seq.items[seq.items.length - 1];
		switch (this.type) {
			case "newline":
				if (it.value) {
					const end = "end" in it.value ? it.value.end : void 0;
					if ((Array.isArray(end) ? end[end.length - 1] : void 0)?.type === "comment") end?.push(this.sourceToken);
					else seq.items.push({ start: [this.sourceToken] });
				} else it.start.push(this.sourceToken);
				return;
			case "space":
			case "comment":
				if (it.value) seq.items.push({ start: [this.sourceToken] });
				else {
					if (this.atIndentedComment(it.start, seq.indent)) {
						const end = seq.items[seq.items.length - 2]?.value?.end;
						if (Array.isArray(end)) {
							arrayPushArray(end, it.start);
							end.push(this.sourceToken);
							seq.items.pop();
							return;
						}
					}
					it.start.push(this.sourceToken);
				}
				return;
			case "anchor":
			case "tag":
				if (it.value || this.indent <= seq.indent) break;
				it.start.push(this.sourceToken);
				return;
			case "seq-item-ind":
				if (this.indent !== seq.indent) break;
				if (it.value || includesToken(it.start, "seq-item-ind")) seq.items.push({ start: [this.sourceToken] });
				else it.start.push(this.sourceToken);
				return;
		}
		if (this.indent > seq.indent) {
			const bv = this.startBlockValue(seq);
			if (bv) {
				this.stack.push(bv);
				return;
			}
		}
		yield* this.pop();
		yield* this.step();
	}
	*flowCollection(fc) {
		const it = fc.items[fc.items.length - 1];
		if (this.type === "flow-error-end") {
			let top;
			do {
				yield* this.pop();
				top = this.peek(1);
			} while (top?.type === "flow-collection");
		} else if (fc.end.length === 0) {
			switch (this.type) {
				case "comma":
				case "explicit-key-ind":
					if (!it || it.sep) fc.items.push({ start: [this.sourceToken] });
					else it.start.push(this.sourceToken);
					return;
				case "map-value-ind":
					if (!it || it.value) fc.items.push({
						start: [],
						key: null,
						sep: [this.sourceToken]
					});
					else if (it.sep) it.sep.push(this.sourceToken);
					else Object.assign(it, {
						key: null,
						sep: [this.sourceToken]
					});
					return;
				case "space":
				case "comment":
				case "newline":
				case "anchor":
				case "tag":
					if (!it || it.value) fc.items.push({ start: [this.sourceToken] });
					else if (it.sep) it.sep.push(this.sourceToken);
					else it.start.push(this.sourceToken);
					return;
				case "alias":
				case "scalar":
				case "single-quoted-scalar":
				case "double-quoted-scalar": {
					const fs = this.flowScalar(this.type);
					if (!it || it.value) fc.items.push({
						start: [],
						key: fs,
						sep: []
					});
					else if (it.sep) this.stack.push(fs);
					else Object.assign(it, {
						key: fs,
						sep: []
					});
					return;
				}
				case "flow-map-end":
				case "flow-seq-end":
					fc.end.push(this.sourceToken);
					return;
			}
			const bv = this.startBlockValue(fc);
			/* istanbul ignore else should not happen */
			if (bv) this.stack.push(bv);
			else {
				yield* this.pop();
				yield* this.step();
			}
		} else {
			const parent = this.peek(2);
			if (parent.type === "block-map" && (this.type === "map-value-ind" && parent.indent === fc.indent || this.type === "newline" && !parent.items[parent.items.length - 1].sep)) {
				yield* this.pop();
				yield* this.step();
			} else if (this.type === "map-value-ind" && parent.type !== "flow-collection") {
				const start = getFirstKeyStartProps(getPrevProps(parent));
				fixFlowSeqItems(fc);
				const sep = fc.end.splice(1, fc.end.length);
				sep.push(this.sourceToken);
				const map = {
					type: "block-map",
					offset: fc.offset,
					indent: fc.indent,
					items: [{
						start,
						key: fc,
						sep
					}]
				};
				this.onKeyLine = true;
				this.stack[this.stack.length - 1] = map;
			} else yield* this.lineEnd(fc);
		}
	}
	flowScalar(type) {
		if (this.onNewLine) {
			let nl = this.source.indexOf("\n") + 1;
			while (nl !== 0) {
				this.onNewLine(this.offset + nl);
				nl = this.source.indexOf("\n", nl) + 1;
			}
		}
		return {
			type,
			offset: this.offset,
			indent: this.indent,
			source: this.source
		};
	}
	startBlockValue(parent) {
		switch (this.type) {
			case "alias":
			case "scalar":
			case "single-quoted-scalar":
			case "double-quoted-scalar": return this.flowScalar(this.type);
			case "block-scalar-header": return {
				type: "block-scalar",
				offset: this.offset,
				indent: this.indent,
				props: [this.sourceToken],
				source: ""
			};
			case "flow-map-start":
			case "flow-seq-start": return {
				type: "flow-collection",
				offset: this.offset,
				indent: this.indent,
				start: this.sourceToken,
				items: [],
				end: []
			};
			case "seq-item-ind": return {
				type: "block-seq",
				offset: this.offset,
				indent: this.indent,
				items: [{ start: [this.sourceToken] }]
			};
			case "explicit-key-ind": {
				this.onKeyLine = true;
				const start = getFirstKeyStartProps(getPrevProps(parent));
				start.push(this.sourceToken);
				return {
					type: "block-map",
					offset: this.offset,
					indent: this.indent,
					items: [{
						start,
						explicitKey: true
					}]
				};
			}
			case "map-value-ind": {
				this.onKeyLine = true;
				const start = getFirstKeyStartProps(getPrevProps(parent));
				return {
					type: "block-map",
					offset: this.offset,
					indent: this.indent,
					items: [{
						start,
						key: null,
						sep: [this.sourceToken]
					}]
				};
			}
		}
		return null;
	}
	atIndentedComment(start, indent) {
		if (this.type !== "comment") return false;
		if (this.indent <= indent) return false;
		return start.every((st) => st.type === "newline" || st.type === "space");
	}
	*documentEnd(docEnd) {
		if (this.type !== "doc-mode") {
			if (docEnd.end) docEnd.end.push(this.sourceToken);
			else docEnd.end = [this.sourceToken];
			if (this.type === "newline") yield* this.pop();
		}
	}
	*lineEnd(token) {
		switch (this.type) {
			case "comma":
			case "doc-start":
			case "doc-end":
			case "flow-seq-end":
			case "flow-map-end":
			case "map-value-ind":
				yield* this.pop();
				yield* this.step();
				break;
			case "newline": this.onKeyLine = false;
			default:
				if (token.end) token.end.push(this.sourceToken);
				else token.end = [this.sourceToken];
				if (this.type === "newline") yield* this.pop();
		}
	}
};
// node_modules/yaml/browser/dist/public-api.js
function parseOptions(options) {
	const prettyErrors = options.prettyErrors !== false;
	return {
		lineCounter: options.lineCounter || prettyErrors && new LineCounter() || null,
		prettyErrors
	};
}
/** Parse an input string into a single YAML.Document */
function parseDocument(source, options = {}) {
	const { lineCounter, prettyErrors } = parseOptions(options);
	const parser = new Parser(lineCounter?.addNewLine);
	const composer = new Composer(options);
	let doc = null;
	for (const _doc of composer.compose(parser.parse(source), true, source.length)) if (!doc) doc = _doc;
	else if (doc.options.logLevel !== "silent") {
		doc.errors.push(new YAMLParseError(_doc.range.slice(0, 2), "MULTIPLE_DOCS", "Source contains multiple documents; please use YAML.parseAllDocuments()"));
		break;
	}
	if (prettyErrors && lineCounter) {
		doc.errors.forEach(prettifyError(source, lineCounter));
		doc.warnings.forEach(prettifyError(source, lineCounter));
	}
	return doc;
}
function parse(src, reviver, options) {
	let _reviver = void 0;
	if (typeof reviver === "function") _reviver = reviver;
	else if (options === void 0 && reviver && typeof reviver === "object") options = reviver;
	const doc = parseDocument(src, options);
	if (!doc) return null;
	doc.warnings.forEach((warning) => warn(doc.options.logLevel, warning));
	if (doc.errors.length > 0) {
		if (doc.options.logLevel !== "silent") throw doc.errors[0];
		else doc.errors = [];
	}
	return doc.toJS(Object.assign({ reviver: _reviver }, options));
}
// src/lib/frontmatter.ts
/** Split the leading `---` block. Returns { fm, body } or { error } or null. */
function splitFrontmatter(text) {
	if (!/^---(\r?\n)/.test(text)) return null;
	const end = text.indexOf("\n---", 4);
	if (end === -1) return { error: "unterminated frontmatter (no closing ---)" };
	return {
		fm: text.slice(4, end),
		body: text.slice(end + 4)
	};
}
// src/tui/plan-file-model.ts
/**
* plan-file-model.ts — pure text models for the read-only plan-file modal.
*
* The modal never parses plans in its render path: these helpers build the
* Markdown body and the phase/sub-task tree once per file read, and the
* component only renders the strings.
*/
/** Plan body without the YAML frontmatter (rendered Markdown preview). */
function planFileMarkdown(contents) {
	const split = splitFrontmatter(contents);
	return split !== null && !("error" in split) ? split.body.replace(/^\r?\n+/, "") : contents;
}
/** Render a Mermaid flowchart to terminal ASCII; null when unsupported. */
function planMermaidAscii(source) {
	try {
		const rendered = (0, import_dist.mermaidToAscii)(source);
		return rendered.trim().length === 0 ? null : rendered;
	} catch {
		return null;
	}
}
// src/tui/plan-file-tree.ts
/**
* plan-file-tree.ts — read-only file tree for the plan modal's left panel.
*
* Files come from the selected plan's own directory (`docs/plans/<slug>/`):
* plan.md, sdd.md, tasks/*.md, diagrams/*.md, handoff.md and fast-mode
* sidecars. Symlinks and `*.tmp` atomic-write residue are ignored.
*/
const MAX_DEPTH = 4;
const MAX_NODES = 200;
function sortNodes(nodes) {
	return nodes.sort((left, right) => {
		if (left.directory !== right.directory) return left.directory ? -1 : 1;
		return left.name.localeCompare(right.name);
	});
}
/** Read one plan directory as a sorted tree; unreadable directories are skipped. */
function readPlanFileTree(planPath) {
	let budget = MAX_NODES;
	const walk = (directory, relative, depth) => {
		if (depth > MAX_DEPTH || budget <= 0) return [];
		let entries;
		try {
			entries = fs.readdirSync(directory, { withFileTypes: true });
		} catch {
			return [];
		}
		const nodes = [];
		for (const entry of entries) {
			if (budget <= 0) break;
			if (entry.isSymbolicLink() || entry.name.endsWith(".tmp")) continue;
			const childPath = path.join(directory, entry.name);
			const childRelative = relative.length === 0 ? entry.name : `${relative}/${entry.name}`;
			if (entry.isDirectory()) {
				budget -= 1;
				nodes.push({
					name: entry.name,
					path: childPath,
					relative: childRelative,
					directory: true,
					children: walk(childPath, childRelative, depth + 1)
				});
			} else if (entry.isFile()) {
				budget -= 1;
				nodes.push({
					name: entry.name,
					path: childPath,
					relative: childRelative,
					directory: false,
					children: []
				});
			}
		}
		return sortNodes(nodes);
	};
	return walk(path.dirname(planPath), "", 0);
}
/** Every directory path in the tree (used to start fully expanded). */
function directoryPaths(nodes) {
	const paths = [];
	for (const node of nodes) {
		if (!node.directory) continue;
		paths.push(node.relative);
		paths.push(...directoryPaths(node.children));
	}
	return paths;
}
/** Depth-first visible rows for the current expansion set. */
function visiblePlanFiles(nodes, expanded) {
	const rows = [];
	const walk = (items, depth) => {
		for (const node of items) {
			rows.push({
				node,
				depth
			});
			if (node.directory && expanded(node.relative)) walk(node.children, depth + 1);
		}
	};
	walk(nodes, 0);
	return rows;
}
/** First file matching `relative`, or the first file at all. */
function defaultPlanFile(nodes, preferred = "plan.md") {
	let first = null;
	const walk = (items) => {
		for (const node of items) {
			if (node.directory) {
				const found = walk(node.children);
				if (found?.relative === preferred) return found;
				continue;
			}
			first ??= node;
			if (node.relative === preferred) return node;
		}
		return null;
	};
	return walk(nodes) ?? first;
}
// src/tools/plan-paths.ts
/**
* plan-paths.ts — workspace-anchored plan path resolution + symlink ACL (R4).
*
* Extracted from plan-lifecycle.ts to keep files under the 300-line rule.
* Lexical + lstat checks only; no plan content is read here.
*/
/** `<workspaceRoot>/docs/plans` — the single source of the plan layout. */
function plansDir(workspaceRoot) {
	return path.resolve(workspaceRoot, "docs", "plans");
}
/** `<workspaceRoot>/docs/plans/index.md` — the plan index file. */
function planIndexFile(workspaceRoot) {
	return path.join(plansDir(workspaceRoot), "index.md");
}
/** The single producer of the ACL traversal message. */
function traversalError(target, cause) {
	return new Error(`path traverses a symlink: ${target}`, cause === void 0 ? void 0 : { cause });
}
/** Reject an empty workspace root (plan paths never fall back to the process CWD). */
function requireWorkspaceRoot(workspaceRoot) {
	if (!workspaceRoot) throw new Error("no workspace root available; pass an explicit `path` input");
}
/**
* Resolve a plan file path, anchored under <workspaceRoot>/docs/plans.
* Rejects `..` escapes, absolute paths outside the anchor, slugs containing
* path separators, and symlink traversal (anchor components included).
* Requires a non-empty workspaceRoot (never falls back to the process CWD).
*/
function resolvePlanPath(workspaceRoot, slug, explicitPath) {
	requireWorkspaceRoot(workspaceRoot);
	const base = plansDir(workspaceRoot);
	const baseWithSep = base + path.sep;
	let resolved;
	if (explicitPath !== void 0) resolved = path.resolve(base, explicitPath);
	else {
		if (!slug) throw new Error("either slug or path is required");
		if (slug.includes("..") || slug.includes("/") || slug.includes("\\")) throw new Error(`invalid slug: ${slug}`);
		resolved = path.resolve(base, slug, "plan.md");
	}
	if (!resolved.startsWith(baseWithSep)) throw new Error(`path escapes docs/plans: ${explicitPath ?? slug}`);
	assertNoSymlinks(workspaceRoot, resolved);
	return resolved;
}
/**
* Reject symlink components on the anchor chain (`docs`, `docs/plans`) and
* from the anchor down to `target`. Fail-closed for targets outside the
* anchor. The workspaceRoot itself is exempt (a symlinked cwd is acceptable;
* only plan-relative traversal is guarded). `lstat` does not follow links, so
* dangling symlinks are rejected too.
*/
function assertNoSymlinks(workspaceRoot, target) {
	const root = path.resolve(workspaceRoot);
	const base = plansDir(root);
	const resolved = path.resolve(target);
	if (resolved !== base && !resolved.startsWith(base + path.sep)) throw new Error(`path escapes docs/plans: ${target}`);
	const rel = path.relative(base, resolved);
	const segments = [...path.relative(root, base).split(path.sep), ...rel.split(path.sep)].filter((seg) => seg.length > 0);
	let current = root;
	for (const seg of segments) {
		current = path.join(current, seg);
		let stat;
		try {
			stat = fs.lstatSync(current, { throwIfNoEntry: false });
		} catch (err) {
			if (err.code === "ENOTDIR") return;
			throw err;
		}
		if (stat?.isSymbolicLink()) throw traversalError(current);
	}
}
// src/tools/plan-io.ts
/**
* plan-io.ts — plan-file I/O helpers (fd-based read + index append).
*
* Final-component symlinks are refused at open time (`O_NOFOLLOW`): the path
* ACL pre-checks entries, and these fd-based opens close the check-then-use
* race for the final component (parent-component swaps remain accepted
* residual). Synchronous on purpose: callers keep read-modify-write free of
* awaits.
*/
/**
* Read a plan file. A final-component symlink maps to the ACL error
* (`ELOOP`); every other failure keeps the descriptive legacy message.
*/
function readPlanFile(file) {
	try {
		return fs.readFileSync(file, {
			encoding: "utf8",
			flag: fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW
		});
	} catch (err) {
		if (err.code === "ELOOP") throw traversalError(file, err);
		throw new Error(`plan file not readable: ${file}`, { cause: err });
	}
}
// src/tui/plan-issue.ts
const ISSUE_MESSAGE_MAX = 200;
/** Build a sanitized issue: whitespace collapsed, capped at 200 chars. */
function planIssue(code, severity, file, message) {
	const single = message.replace(/\s+/g, " ").trim();
	return {
		code,
		severity,
		file,
		message: single.length > ISSUE_MESSAGE_MAX ? single.slice(0, ISSUE_MESSAGE_MAX) : single
	};
}
/** Collapse whitespace and cap text with an ellipsis (checklist/summary rule). */
function clampText(value, max) {
	const single = value.replace(/\s+/g, " ").trim();
	if (single.length <= max) return single;
	return `${single.slice(0, Math.max(0, max - 1))}…`;
}
/** Strip a trailing CR so callers can use one grammar for CRLF and LF files. */
function stripCr(line) {
	return line.endsWith("\r") ? line.slice(0, -1) : line;
}
/** Split a markdown table row on unescaped pipes; `\|` becomes a literal `|`. */
function splitTableRow(line) {
	const body = stripCr(line).trim().replace(/^\|/, "").replace(/\|$/, "");
	const cells = [];
	let current = "";
	for (let index = 0; index < body.length; index += 1) {
		const char = body[index];
		if (char === "\\" && body[index + 1] === "|") {
			current += "|";
			index += 1;
			continue;
		}
		if (char === "|") {
			cells.push(current.trim());
			current = "";
			continue;
		}
		current += char;
	}
	cells.push(current.trim());
	return cells;
}
/** Read-or-create a record entry without an assignment expression. */
function ensureValue(record, key, create) {
	const existing = record[key];
	if (existing !== void 0) return existing;
	const created = create();
	record[key] = created;
	return created;
}
// src/tui/plan-read-files.ts
/**
* plan-read-files.ts — size-capped, symlink-safe file reads for the TUI layer.
*
* Contract: progress-contract.md §9.3 budgets, §10.1 read-only guarantee.
* Every read goes through `readPlanFile` (`O_NOFOLLOW`) like the `dh` tools.
*/
const PLAN_MAX_BYTES = 1048576;
const SIDECAR_MAX_BYTES = 524288;
function messageOf(error) {
	return error instanceof Error ? error.message : String(error);
}
/**
* Read one regular file, or record an issue and return `null`. A missing file
* (`ENOENT`) is not an issue: sidecars are optional (contract §7).
*/
function readFileAt(absPath, relPath, options) {
	let stat;
	try {
		stat = fs.lstatSync(absPath, { throwIfNoEntry: false });
	} catch (error) {
		options.issues.push(planIssue("plan-unreadable", options.severity, relPath, messageOf(error)));
		return null;
	}
	if (!stat?.isFile()) return null;
	if (stat.size > options.maxBytes) {
		options.issues.push(planIssue("file-too-large", options.severity, relPath, `\`${relPath}\` is ${stat.size} bytes`));
		return null;
	}
	try {
		return {
			path: relPath,
			contents: readPlanFile(absPath),
			mtimeMs: stat.mtimeMs,
			size: stat.size
		};
	} catch (error) {
		options.issues.push(planIssue("plan-unreadable", options.severity, relPath, messageOf(error)));
		return null;
	}
}
// src/tui/components/reactive.ts
/**
* Wrap a string accessor as a JSX child.
*
* `@opentui/solid` re-runs function children inside a render effect
* (`insert()` → `createRenderEffect`, see tui-api-notes §16.4), which is what
* keeps text live without a compile-time Solid transform. `JSX.Element` does
* not include functions, so this helper centralizes the cast.
*/
function reactiveText(read) {
	return read;
}
/**
* `Show` with an accessor condition.
*
* This JSX transform does not wrap prop expressions on its own, so a literal
* `when={!something()}` is evaluated once. Passing getters here keeps the
* condition reactive.
*/
function reactiveShow(props) {
	return Show({
		get when() {
			return props.when();
		},
		get fallback() {
			return props.fallback;
		},
		children: props.children
	});
}
// src/tui/components/PlanFileModal.tsx
/** Markdown/code syntax colors from the host theme (plugin-safe subset). */
function createSyntaxStyle(theme, owner) {
	const rule = (scope, foreground, style = {}) => ({
		scope,
		style: {
			foreground,
			...style
		}
	});
	return SyntaxStyle.fromTheme([
		rule(["default"], theme.text.base),
		rule(["comment"], theme.syntax.comment, { italic: true }),
		rule(["string", "symbol"], theme.syntax.string),
		rule([
			"number",
			"boolean",
			"constant"
		], theme.syntax.number),
		rule([
			"keyword",
			"keyword.return",
			"keyword.conditional"
		], theme.syntax.keyword, { italic: true }),
		rule([
			"function",
			"function.method",
			"function.call"
		], theme.syntax.function),
		rule([
			"type",
			"module",
			"class",
			"namespace"
		], theme.syntax.type),
		rule([
			"variable",
			"variable.parameter",
			"property",
			"field"
		], theme.syntax.variable),
		rule([
			"operator",
			"punctuation",
			"punctuation.bracket"
		], theme.syntax.operator),
		rule([
			"markup.heading",
			"markup.heading.2",
			"markup.heading.3"
		], theme.markdown.heading, { bold: true }),
		rule([
			"markup.heading.4",
			"markup.heading.5",
			"markup.heading.6"
		], theme.markdown.heading, { bold: true }),
		rule(["markup.bold", "markup.strong"], theme.markdown.strong, { bold: true }),
		rule(["markup.italic"], theme.markdown.emphasis, { italic: true }),
		rule(["markup.list"], theme.markdown.listItem),
		rule(["markup.quote"], theme.markdown.blockQuote, { italic: true }),
		rule(["markup.raw", "markup.raw.block"], theme.markdown.code),
		rule(["markup.raw.inline"], theme.markdown.code),
		rule(["markup.link", "markup.link.url"], theme.markdown.link, { underline: true }),
		rule(["markup.link.label"], theme.markdown.linkText, { underline: true }),
		rule(["markup.strikethrough"], theme.text.muted)
	], owner);
}
/**
* Read-only plan-file modal opened from a sidebar `[open]` action.
*
* 80% × 80% of the terminal, centered: a 30% file tree (plan directory:
* plan.md, sdd.md, tasks/, diagrams/, sidecars) and a 70% preview. Arrow keys
* select/toggle nodes, clicks select; Markdown previews include Mermaid
* flowcharts rendered as terminal diagrams.
*/
function PlanFileModal(props) {
	const dimensions = useTerminalDimensions();
	const syntax = createSyntaxStyle(props.theme, props.renderer.nativeScene);
	const mermaid = createMarkdownCodeBlockRenderer({ mermaid: (block) => {
		const ascii = planMermaidAscii(block.text);
		if (ascii === null) return void 0;
		return new TextRenderable(props.renderer, {
			content: ascii,
			width: "100%",
			wrapMode: "none",
			selectable: false,
			fg: props.theme.text.base
		});
	} });
	const width = () => Math.min(116, Math.max(50, Math.floor(dimensions().width * .8)));
	const height = () => Math.max(16, Math.floor(dimensions().height * .8));
	const panelHeight = () => Math.max(8, height() - 6);
	const tree = createMemo(() => props.path === null ? [] : readPlanFileTree(props.path));
	const [expanded, setExpanded] = createSignal(new Set(directoryPaths(tree())));
	const initial = defaultPlanFile(tree());
	const [selected, setSelected] = createSignal(initial?.path ?? null);
	let treeScroll;
	let previewScroll;
	let markdownView;
	const rows = createMemo(() => visiblePlanFiles(tree(), (relative) => expanded().has(relative)));
	const selectedRow = createMemo(() => rows().find((row) => row.node.path === selected()) ?? null);
	const preview = createMemo(() => {
		const node = selectedRow()?.node;
		if (!node || node.directory) return {
			kind: "empty",
			text: "Select a file to preview."
		};
		const source = readFileAt(node.path, node.relative, {
			maxBytes: PLAN_MAX_BYTES,
			severity: "error",
			issues: []
		});
		if (source === null) return {
			kind: "empty",
			text: "File is unavailable or unreadable."
		};
		return node.name.endsWith(".md") ? {
			kind: "markdown",
			text: planFileMarkdown(source.contents)
		} : {
			kind: "text",
			text: source.contents
		};
	});
	onCleanup(() => {
		props.renderer.idle().then(() => syntax.destroy());
	});
	createEffect(() => {
		const value = preview();
		if (markdownView) markdownView.content = value.kind === "markdown" ? value.text : "";
	});
	const selectAt = (index) => {
		const list = rows();
		if (list.length === 0) return;
		const next = Math.min(list.length - 1, Math.max(0, index));
		setSelected(list[next].node.path);
		previewScroll?.scrollTo(0);
		treeScroll?.scrollTo(Math.max(0, next - 2));
	};
	const selectedIndex = () => rows().findIndex((row) => row.node.path === selected());
	const move = (delta) => {
		const current = selectedIndex();
		selectAt((current < 0 ? 0 : current) + delta);
	};
	const toggleDirectory = (relative) => {
		setExpanded((previous) => {
			const next = new Set(previous);
			if (next.has(relative)) next.delete(relative);
			else next.add(relative);
			return next;
		});
	};
	const activate = () => {
		const node = selectedRow()?.node;
		if (node?.directory) toggleDirectory(node.relative);
	};
	const collapseOrParent = () => {
		const node = selectedRow()?.node;
		if (!node) return;
		if (node.directory && expanded().has(node.relative)) {
			toggleDirectory(node.relative);
			return;
		}
		const parent = node.relative.includes("/") ? node.relative.slice(0, node.relative.lastIndexOf("/")) : null;
		const target = parent === null ? null : rows().find((row) => row.node.relative === parent);
		if (target) {
			setSelected(target.node.path);
			previewScroll?.scrollTo(0);
		}
	};
	const expandOrFile = () => {
		const node = selectedRow()?.node;
		if (node?.directory) toggleDirectory(node.relative);
	};
	const choose = (nodePath, directory, relative) => {
		setSelected(nodePath);
		previewScroll?.scrollTo(0);
		if (directory) toggleDirectory(relative);
	};
	props.keymap.layer(() => ({
		mode: "modal",
		commands: [
			{
				bind: "up",
				title: "Previous plan file",
				run: () => move(-1)
			},
			{
				bind: "down",
				title: "Next plan file",
				run: () => move(1)
			},
			{
				bind: "left",
				title: "Collapse folder",
				run: collapseOrParent
			},
			{
				bind: "right",
				title: "Expand folder",
				run: expandOrFile
			},
			{
				bind: "return",
				title: "Toggle folder",
				run: activate
			},
			{
				bind: "pageup",
				title: "Preview up one page",
				run: () => previewScroll?.scrollBy(-panelHeight())
			},
			{
				bind: "pagedown",
				title: "Preview down one page",
				run: () => previewScroll?.scrollBy(panelHeight())
			},
			{
				bind: "home",
				title: "Preview start",
				run: () => previewScroll?.scrollTo(0)
			},
			{
				bind: "end",
				title: "Preview end",
				run: () => previewScroll?.scrollTo(1e400)
			}
		]
	}));
	const treeRows = createComponent(For, {
		get each() {
			return rows();
		},
		children: (row) => /* @__PURE__ */ jsx("box", {
			onMouseUp: () => choose(row.node.path, row.node.directory, row.node.relative),
			children: /* @__PURE__ */ jsx("text", {
				fg: props.theme.text.muted,
				children: reactiveText(() => {
					const marker = selected() === row.node.path ? "›" : " ";
					const icon = row.node.directory ? expanded().has(row.node.relative) ? "▾" : "▸" : "·";
					return `${marker} ${"  ".repeat(row.depth)}${icon} ${row.node.name}`;
				})
			})
		})
	});
	return /* @__PURE__ */ jsxs("box", {
		flexDirection: "column",
		width: width(),
		height: height(),
		alignSelf: "center",
		paddingLeft: 1,
		paddingRight: 1,
		children: [
			/* @__PURE__ */ jsx("text", {
				fg: props.theme.text.base,
				children: reactiveText(() => props.title)
			}),
			/* @__PURE__ */ jsx("text", {
				fg: props.theme.text.faint,
				children: reactiveText(() => props.path ?? "no path")
			}),
			/* @__PURE__ */ jsxs("box", {
				flexDirection: "row",
				flexGrow: 1,
				children: [/* @__PURE__ */ jsxs("box", {
					flexDirection: "column",
					width: "30%",
					border: ["right"],
					borderColor: props.theme.border.base,
					children: [/* @__PURE__ */ jsx("text", {
						fg: props.theme.text.base,
						children: "Files"
					}), /* @__PURE__ */ jsx("scrollbox", {
						ref: (value) => {
							treeScroll = value;
							const index = selectedIndex();
							if (index >= 0) value.scrollTo(Math.max(0, index - 2));
						},
						height: panelHeight(),
						scrollbarOptions: { visible: true },
						children: treeRows
					})]
				}), /* @__PURE__ */ jsxs("box", {
					flexDirection: "column",
					width: "70%",
					paddingLeft: 1,
					children: [/* @__PURE__ */ jsx("text", {
						fg: props.theme.text.base,
						children: reactiveText(() => selectedRow()?.node.relative ?? "Preview")
					}), /* @__PURE__ */ jsxs("scrollbox", {
						ref: (value) => {
							previewScroll = value;
						},
						height: panelHeight(),
						scrollbarOptions: { visible: true },
						children: [/* @__PURE__ */ jsx("markdown", {
							ref: (value) => {
								markdownView = value;
								const current = preview();
								value.content = current.kind === "markdown" ? current.text : "";
							},
							content: "",
							syntaxStyle: syntax,
							renderBlock: mermaid,
							fg: props.theme.text.base,
							conceal: true
						}), reactiveShow({
							when: () => preview().kind !== "markdown",
							children: /* @__PURE__ */ jsx("text", {
								fg: props.theme.text.muted,
								children: reactiveText(() => preview().text)
							})
						})]
					})]
				})]
			}),
			/* @__PURE__ */ jsx("text", {
				fg: props.theme.text.faint,
				children: "↑/↓ files · ←/→ folders · Enter toggle · PgUp/PgDn preview · esc close"
			})
		]
	});
}
// src/tui/plugin-id.ts
/**
* Host-visible ids of the TUI part (`Plugin.define({ id })`).
*
* Prefixed with the package name so slot claims, keymap commands and panel
* names can never collide with the host's built-in `opencode.*` contributions.
*/
const TUI_PLUGIN_ID = "dev-harness-skills.tui";
/** `session.panel` selection name opened by `/plan-progress` (§6). */
const TUI_PLAN_PANEL = "dev-harness-skills.plan";
/** Slash/palette command that opens the plan progress panel. */
const TUI_PLAN_COMMAND = "dev-harness-skills.plan-progress";
// src/tui/components/format.ts
const BAR_FILLED = "█";
const BAR_EMPTY = "░";
const ASCII_FILLED = "#";
const ASCII_EMPTY = "-";
/** Narrowest useful card/panel line; below this everything truncates to `…`. */
const MIN_WIDTH$1 = 8;
/** Clamp a measured width to a positive, renderable integer. */
function clampWidth(width) {
	if (!Number.isFinite(width)) return MIN_WIDTH$1;
	return Math.max(MIN_WIDTH$1, Math.floor(width));
}
/** Collapse whitespace and cap to `width` columns with a trailing ellipsis. */
function truncate(text, width) {
	return clip(text.replace(/\s+/g, " ").trim(), width);
}
/**
* Clip an already-formatted line to `width` columns. Indentation is preserved
* (panel body lines are indented), and no whitespace is collapsed.
*/
function clip(text, width) {
	const limit = Math.floor(width);
	if (limit <= 0) return "";
	if (text.length <= limit) return text;
	if (limit === 1) return "…";
	return `${text.slice(0, limit - 1).trimEnd()}…`;
}
/**
* Text progress bar (§5.4): `filled = round(ratio * cells)`, `█`/`░` glyphs and
* ASCII `#`/`-` when `ascii` is set (snapshots, low-color terminals).
*/
function progressBar(ratio, cells, options = {}) {
	const total = Math.max(0, Math.floor(cells));
	const filled = Math.min(total, Math.round((Number.isFinite(ratio) ? Math.min(1, Math.max(0, ratio)) : 0) * total));
	const full = options.ascii ? ASCII_FILLED : BAR_FILLED;
	const empty = options.ascii ? ASCII_EMPTY : BAR_EMPTY;
	return `${full.repeat(filled)}${empty.repeat(total - filled)}`;
}
/** Symbol that always accompanies the status word (never color-only). */
function statusSymbol(status) {
	if (status === "Completed") return "✔";
	if (status === "In Progress") return "▸";
	return "·";
}
/** Symbol for the session activity line. */
function activitySymbol(activity) {
	if (activity.status === "running") return "▶";
	if (activity.status === "retrying") return "↻";
	if (activity.status === "idle") return "◦";
	return "·";
}
/** `[x]` / `[ ]`; `null` criteria are never presented as satisfied. */
function checkboxGlyph(checked) {
	return checked === true ? "[x]" : "[ ]";
}
// src/tui/components/panel-sections.ts
function subTaskLines(subTask, width) {
	const agent = subTask.delegatedTo ?? "unassigned";
	const lines = [clip(`  ${statusSymbol(subTask.status)} ${subTask.index} ${subTask.title} · ${subTask.status} · ${agent}`, width)];
	for (const criterion of subTask.criteria) lines.push(clip(`    ${checkboxGlyph(null)} (${criterion.kind}) ${criterion.text}`, width));
	for (const item of subTask.checkboxes) lines.push(clip(`    ${checkboxGlyph(item.checked)} ${item.text}`, width));
	return lines;
}
function phaseLines(phase, width) {
	const counts = `${phase.counts.completed}/${phase.counts.total}`;
	const lines = [clip(`${statusSymbol(phase.status)} Phase ${phase.index}: ${phase.title} · ${phase.status} (${counts})`, width)];
	for (const subTask of phase.subTasks) lines.push(...subTaskLines(subTask, width));
	return lines;
}
function checklistLines(label, checklist, width) {
	if (checklist.total === 0 && checklist.inlineText === null) return [];
	const lines = [clip(`${label} — ${checklist.checked}/${checklist.total} checked`, width)];
	for (const item of checklist.items) lines.push(clip(`  ${checkboxGlyph(item.checked)} ${item.text}`, width));
	if (checklist.inlineText !== null) lines.push(clip(`  ${checkboxGlyph(null)} ${checklist.inlineText}`, width));
	if (checklist.truncated) lines.push(clip(`  … ${label} list truncated`, width));
	return lines;
}
function reviewLines(review, plan, width) {
	const verdict = review.verdict ?? plan.fast.alignment.planEnd.verdict;
	if (verdict === null) return [clip(review.present ? "Review — no verdict found" : "Review — no review file", width)];
	const lines = [clip(`Review — ${verdict} · ${review.verdict ? `review (${review.scope})` : "plan-end alignment"}${review.risk ? ` · risk ${review.risk}` : ""}`, width)];
	if (review.verdictRaw) lines.push(clip(`  ${review.verdictRaw}`, width));
	if (review.reviewedAgainst) lines.push(clip(`  reviewed against: ${review.reviewedAgainst}`, width));
	return lines;
}
function fastLines(plan, width) {
	const fast = plan.fast;
	const lines = [];
	if (!fast.present) lines.push(clip("Fast mirror — none", width));
	else {
		const mirror = fast.stale === true ? "stale" : fast.stale === false ? "current" : "unknown";
		const aligned = fast.statusesAligned === null ? "statuses unknown" : fast.statusesAligned ? "statuses aligned" : "statuses mismatched";
		lines.push(clip(`Fast mirror — present · ${mirror} · ${aligned}`, width));
		if (fast.updatedAt) lines.push(clip(`  updated ${fast.updatedAt}`, width));
	}
	const ledger = fast.ledger;
	if (!ledger.present) {
		lines.push(clip("Ledger — no plan_fast_skip_checks.md", width));
		return lines;
	}
	lines.push(clip(`Ledger — ${ledger.rows} rows · ${ledger.unresolved.length} deferred`, width));
	if (ledger.unresolved.length > 0) lines.push(clip(`  deferred: ${ledger.unresolved.join(", ")}`, width));
	for (const entry of [fast.alignment.preExecution, fast.alignment.planEnd]) {
		if (!entry.present) continue;
		const label = entry === fast.alignment.planEnd ? "plan-end" : "pre-execution";
		lines.push(clip(`  ${label} alignment: ${entry.verdict ?? "no verdict"}`, width));
	}
	return lines;
}
function issueLines(label, issues, width) {
	if (issues.length === 0) return [];
	const lines = [clip(`${label} — ${issues.length}`, width)];
	for (const issue of issues) {
		const file = issue.file ? ` ${issue.file}` : "";
		lines.push(clip(`  ${issue.severity === "error" ? "✖" : "⚠"} ${issue.code}${file}: ${issue.message}`, width));
	}
	return lines;
}
/** Full phase/sub-task/checklist/review/ledger body for a ready plan (§6, §7). */
function planBody$1(plan, width) {
	const lines = [];
	for (const phase of plan.phases) lines.push(...phaseLines(phase, width));
	lines.push(...checklistLines("Plan checklists", plan.checklists.plan, width));
	lines.push(...checklistLines("Final verification", plan.checklists.finalVerification, width));
	lines.push("");
	lines.push(...reviewLines(plan.review, plan, width));
	lines.push(...fastLines(plan, width));
	lines.push("");
	lines.push(clip(`Updated ${plan.updatedAt} (${plan.updatedSource})`, width));
	lines.push(...issueLines("Warnings", plan.warnings, width));
	lines.push(...issueLines("Errors", plan.errors, width));
	return lines;
}
// src/tui/components/panel-model.ts
/** Base keyboard legend; scroll/pin hints are appended only when usable. */
const PANEL_FOOTER = "[r] refresh · [f] fullscreen · [esc] close";
const READY_BAR_CELLS = 10;
const MIN_VIEWPORT = 3;
const CHROME_LINES = 2;
function barFor(state, ascii) {
	const plan = state.plan;
	if (!plan) return progressBar(0, READY_BAR_CELLS, { ascii });
	return progressBar(plan.progress.ratio, READY_BAR_CELLS, { ascii });
}
function readyHeader(state, width, ascii) {
	const plan = state.plan;
	if (!plan) return [];
	const counts = plan.counts.subTasks;
	return [
		truncate(`${plan.path} · ${plan.status} · ${plan.progress.percent}%`, width),
		truncate(`[${barFor(state, ascii)}] ${counts.completed}/${counts.total} sub-tasks · ${plan.counts.phases.completed}/${plan.counts.phases.total} phases`, width),
		truncate(`Updated ${plan.updatedAt} · ${plan.updatedSource}`, width)
	];
}
function selectorRows(state, width) {
	const selection = state.selection;
	return selection.candidates.map((candidate, index) => {
		const suggested = candidate.slug === selection.suggestedSlug ? " (suggested)" : "";
		const invalid = candidate.valid ? "" : ` · invalid: ${candidate.issue?.code ?? "unknown"}`;
		return truncate(`${index + 1}. ${candidate.slug} · ${candidate.status} · ${candidate.updatedAt}${invalid}${suggested}`, width);
	});
}
function issueRows(issues, width) {
	return issues.map((issue) => {
		const file = issue.file ? ` ${issue.file}` : "";
		return clip(`  ${issue.severity === "error" ? "✖" : "⚠"} ${issue.code}${file}: ${issue.message}`, width);
	});
}
function emptyCopy(state, displayPath, width) {
	if (state.reason === "no-plans-dir") return {
		heading: "Plan progress",
		header: [truncate(`No docs/plans at ${displayPath}`, width)],
		body: [truncate("Start opencode at the workspace root so plan files resolve.", width)]
	};
	if (state.reason === "no-workspace") return {
		heading: "Plan progress",
		header: [truncate("No local workspace", width)],
		body: [truncate("Remote workspaces are not supported in v1.", width)]
	};
	return {
		heading: "Plan progress",
		header: [truncate("No active plan", width)],
		body: [truncate(`A plan in ${displayPath} must declare \`active: true\` (or the index row \`Active = Yes\`).`, width), truncate("The TUI is read-only: set the status with the harness skills.", width)]
	};
}
function errorCopy(state, width) {
	if (state.reason === "scan-error") return {
		heading: "Plan progress",
		header: [truncate("⚠ Plans unavailable", width)],
		body: issueRows(state.errors, width)
	};
	const slug = state.selection.pinnedSlug ?? state.selection.selectedSlug ?? "plan";
	const others = state.selection.candidates.filter((candidate) => candidate.slug !== slug);
	const body = [...issueRows(state.errors, width)];
	if (others.length > 0) {
		body.push(clip("Other selectable plans:", width));
		for (const candidate of others) body.push(clip(`  ${candidate.slug} · ${candidate.status}`, width));
	}
	return {
		heading: "Plan progress",
		header: [truncate(`⚠ Plan unreadable: ${slug}`, width)],
		body
	};
}
function footerFor(scrollable, selectable) {
	return `${PANEL_FOOTER}${scrollable ? " · [↑↓] scroll" : ""}${selectable ? " · [1-9] pin" : ""}`;
}
/**
* Build the panel snapshot (§11). `cursor` is clamped so a shrinking document
* never leaves the viewport past the end.
*/
function panelModel(input) {
	const width = clampWidth(input.width);
	const height = Math.max(MIN_VIEWPORT, Math.floor(input.height));
	const displayPath = input.displayPath ?? "docs/plans";
	const ascii = input.ascii ?? false;
	const state = input.state;
	let heading = "Plan progress";
	let header = [];
	let all = [];
	let selectable = false;
	if (state.status === "ready" && state.plan) {
		heading = truncate(state.plan.title, width);
		header = readyHeader(state, width, ascii);
		all = planBody$1(state.plan, width);
	} else if (state.status === "loading") header = [truncate("Loading plan progress…", width)];
	else if (state.status === "selector") {
		selectable = true;
		header = [truncate(`${state.selection.candidates.length} active plans — choose one`, width)];
		all = selectorRows(state, width);
		all.push(truncate("Press 1-9 to pin a plan; the sidebar follows the selection.", width));
	} else if (state.status === "error") {
		const copy = errorCopy(state, width);
		heading = copy.heading;
		header = copy.header;
		all = copy.body;
	} else {
		const copy = emptyCopy(state, displayPath, width);
		heading = copy.heading;
		header = copy.header;
		all = copy.body;
	}
	const viewport = Math.max(MIN_VIEWPORT, height - header.length - CHROME_LINES);
	const maxCursor = Math.max(0, all.length - viewport);
	const offset = Math.min(Math.max(0, Math.floor(input.cursor ?? 0)), maxCursor);
	const scrollable = maxCursor > 0;
	return {
		heading,
		header,
		body: all.slice(offset, offset + viewport),
		footer: footerFor(scrollable, selectable),
		total: all.length,
		offset,
		maxCursor,
		scrollable,
		selectable
	};
}
// src/tui/components/PlanPanel.tsx
const PIN_LIMIT = 9;
const SCROLL_STEP = 10;
/**
* Full `session.panel` view for `/plan-progress` (R3, 3.2).
*
* Read-only: phases, sub-tasks, criteria, checklists, review, fast ledger and
* the last update. The keyboard layer (`r`/`f`/`escape`, scrolling and 1-9
* pinning) is owned by this component and inert unless the panel is both
* focused and showing this contribution (notes §7).
*/
function PlanPanel(props) {
	createEffect(() => props.onSession(props.panel.sessionID));
	const active = () => props.panel.focused && props.panel.name === "dev-harness-skills.plan";
	const model = () => panelModel({
		state: props.state(),
		width: props.panel.width,
		height: props.height(),
		cursor: props.cursor(),
		displayPath: props.displayPath()
	});
	const move = (delta) => {
		const current = model();
		const page = Math.max(1, current.body.length - 1);
		const step = Math.abs(delta) > 1 ? page : 1;
		const next = current.offset + Math.sign(delta) * step;
		props.setCursor(Math.min(current.maxCursor, Math.max(0, next)));
	};
	props.keymap.layer(() => ({
		enabled: active,
		commands: [
			{
				id: `${TUI_PLUGIN_ID}.plan.refresh`,
				title: "Refresh plan progress",
				group: "Plan progress",
				bind: "r",
				run: () => props.refresh()
			},
			{
				id: `${TUI_PLUGIN_ID}.plan.fullscreen`,
				title: "Toggle plan progress fullscreen",
				group: "Plan progress",
				bind: "f",
				run: () => props.panel.toggleFullscreen()
			},
			{
				id: `${TUI_PLUGIN_ID}.plan.close`,
				title: "Close plan progress",
				group: "Plan progress",
				bind: "escape",
				run: () => props.panel.close()
			},
			{
				id: `${TUI_PLUGIN_ID}.plan.scroll-up`,
				title: "Scroll plan progress up",
				group: "Plan progress",
				bind: "up",
				run: () => move(-1)
			},
			{
				id: `${TUI_PLUGIN_ID}.plan.scroll-down`,
				title: "Scroll plan progress down",
				group: "Plan progress",
				bind: "down",
				run: () => move(1)
			},
			{
				id: `${TUI_PLUGIN_ID}.plan.page-up`,
				title: "Page plan progress up",
				group: "Plan progress",
				bind: "pageup",
				run: () => move(-10)
			},
			{
				id: `${TUI_PLUGIN_ID}.plan.page-down`,
				title: "Page plan progress down",
				group: "Plan progress",
				bind: "pagedown",
				run: () => move(SCROLL_STEP)
			},
			...props.state().selection.candidates.slice(0, PIN_LIMIT).map((candidate, index) => ({
				id: `${TUI_PLUGIN_ID}.plan.pin-${index + 1}`,
				title: `Pin plan ${candidate.slug}`,
				group: "Plan progress",
				bind: String(index + 1),
				enabled: () => props.state().status === "selector",
				run: () => props.pin(candidate.slug)
			}))
		]
	}));
	if (props.panel.name !== "dev-harness-skills.plan") return /* @__PURE__ */ jsx("box", { height: 0 });
	return /* @__PURE__ */ jsxs("box", {
		flexDirection: "column",
		flexGrow: 1,
		children: [
			/* @__PURE__ */ jsx("text", {
				fg: props.theme.text.base,
				children: reactiveText(() => model().heading)
			}),
			/* @__PURE__ */ jsx("text", {
				fg: props.theme.text.muted,
				children: reactiveText(() => model().header.join("\n"))
			}),
			/* @__PURE__ */ jsx("text", {
				fg: props.theme.text.muted,
				children: reactiveText(() => model().body.join("\n"))
			}),
			/* @__PURE__ */ jsx("text", {
				fg: props.theme.text.muted,
				children: reactiveText(() => model().footer)
			})
		]
	});
}
// src/tui/components/sidebar-model.ts
const DEFAULT_WIDTH = 32;
const MAX_WIDTH = 38;
const MIN_WIDTH = 20;
const SLUG_MIN_WIDTH = 24;
const WIDE_MIN_WIDTH = 30;
const NARROW_BAR_CELLS = 4;
const WIDE_BAR_CELLS = 10;
/**
* Approximate the sidebar column from the terminal width. `sidebar.content`
* publishes no width (notes §5), so the card derives a bounded, compact width
* from `context.renderer.width` and clips its own text.
*/
function sidebarWidth(terminalWidth) {
	if (!Number.isFinite(terminalWidth)) return DEFAULT_WIDTH;
	const third = Math.round(Math.max(0, terminalWidth) / 3);
	return Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, third));
}
function phaseTotals(plan) {
	const ordinal = plan.current.ordinal;
	const phase = plan.current.phase?.index ?? ordinal?.phase ?? 0;
	const started = plan.phases.find((entry) => entry.index === phase);
	return {
		phase,
		phaseTotal: plan.counts.phases.total,
		subTask: ordinal?.subTask ?? null,
		subTaskTotal: started?.counts.total ?? 0
	};
}
function positionLine(plan, wide) {
	const totals = phaseTotals(plan);
	if (plan.current.phase === null) return "Completed";
	const reference = plan.current.position ?? totals.subTask;
	const suffix = plan.activeSubTasks.length > 1 ? ` +${plan.activeSubTasks.length - 1}` : "";
	if (reference === null || reference === void 0) return `Phase ${totals.phase}/${totals.phaseTotal}${suffix}`;
	const label = wide ? `Sub-Task ${reference}` : `${reference}`;
	return `Phase ${totals.phase}/${totals.phaseTotal} · ${label}/${totals.subTaskTotal}${suffix}`;
}
function statusLine(state, plan) {
	const suffix = hintFor(state.reason);
	if (plan.current.source === "done") return `✔ Completed${suffix}`;
	if (plan.current.source === "next-pending") return `Next · ${plan.status}${suffix}`;
	return `${statusSymbol(plan.status)} ${plan.status}${suffix}`;
}
/** Small provenance hint for S4 (index fallback) and pinned selection. */
function hintFor(reason) {
	if (reason === "index") return " · index";
	if (reason === "pinned") return " · pinned";
	return "";
}
function firstIssueCode(state) {
	const issue = state.errors[0];
	return issue ? issue.code : "plan-error";
}
function readyCard(state, plan, width, ascii) {
	const wide = width >= WIDE_MIN_WIDTH;
	const lines = [];
	if (width >= SLUG_MIN_WIDTH) lines.push(truncate(`docs/plans/${plan.slug}`, width));
	lines.push(truncate(positionLine(plan, wide), width));
	lines.push(truncate(statusLine(state, plan), width));
	const bar = progressBar(plan.progress.ratio, wide ? WIDE_BAR_CELLS : NARROW_BAR_CELLS, { ascii });
	const count = `${plan.counts.subTasks.completed}/${plan.counts.subTasks.total}`;
	lines.push(truncate(`[${bar}] ${count}${wide ? " sub-tasks" : ""}`, width));
	if (plan.activeSubTasks.length > 1) lines.push(truncate(`Active: ${plan.activeSubTasks.length} tasks`, width));
	lines.push(truncate(`Agent: ${plan.current.subTask?.delegatedTo ?? "—"}`, width));
	const stale = state.activity.stale ? " (stale)" : "";
	lines.push(truncate(`${activitySymbol(state.activity)} ${state.activity.summary}${stale}`, width));
	return {
		heading: truncate(plan.title, width),
		lines
	};
}
/** Compact lines for one plan (used by single- and multi-plan cards). */
function planCardLines(plan, width, ascii = false) {
	const clamped = clampWidth(width);
	const wide = clamped >= WIDE_MIN_WIDTH;
	const lines = [];
	if (clamped >= SLUG_MIN_WIDTH) lines.push(truncate(`docs/plans/${plan.slug}`, clamped));
	lines.push(truncate(positionLine(plan, wide), clamped));
	lines.push(truncate(`${statusSymbol(plan.status)} ${plan.status}`, clamped));
	const bar = progressBar(plan.progress.ratio, wide ? WIDE_BAR_CELLS : NARROW_BAR_CELLS, { ascii });
	const count = `${plan.counts.subTasks.completed}/${plan.counts.subTasks.total}`;
	lines.push(truncate(`[${bar}] ${count}${wide ? " sub-tasks" : ""}`, clamped));
	if (plan.activeSubTasks.length > 1) lines.push(truncate(`Active: ${plan.activeSubTasks.length} tasks`, clamped));
	lines.push(truncate(`Agent: ${plan.current.subTask?.delegatedTo ?? "—"}`, clamped));
	return lines;
}
function selectorCard(state, width) {
	const selection = state.selection;
	const suggestedLabel = selection.candidates.find((candidate) => candidate.slug === selection.suggestedSlug)?.title ?? selection.suggestedSlug ?? "—";
	return {
		heading: "Plan progress",
		lines: [
			truncate(`${selection.candidates.length} active plans`, width),
			truncate(`Suggested: ${suggestedLabel}`, width),
			truncate("open /plan-progress", width)
		]
	};
}
function emptyCard(state, width) {
	const lines = [];
	switch (state.reason) {
		case "no-plans-dir":
			lines.push("No docs/plans here", "start opencode at the workspace root");
			break;
		case "no-workspace":
			lines.push("No local workspace");
			break;
		default: lines.push("No active plan", "docs/plans");
	}
	return {
		heading: "Plan progress",
		lines: lines.map((line) => truncate(line, width))
	};
}
function errorCard(state, width) {
	if (state.reason === "scan-error") return {
		heading: "Plan progress",
		lines: [truncate("⚠ Plans unavailable", width), truncate(firstIssueCode(state), width)]
	};
	return {
		heading: "Plan progress",
		lines: [truncate(`⚠ Plan unreadable: ${state.selection.pinnedSlug ?? state.selection.selectedSlug ?? "plan"}`, width), truncate(firstIssueCode(state), width)]
	};
}
/** Build the compact card for any `PlanState` (§11 S1–S8). */
function sidebarCard(input) {
	const width = clampWidth(input.width ?? DEFAULT_WIDTH);
	const ascii = input.ascii ?? false;
	const state = input.state;
	if (state.status === "loading") return {
		heading: "Plan progress",
		lines: [truncate("Plans: loading…", width)]
	};
	if (state.status === "ready" && state.plan) return readyCard(state, state.plan, width, ascii);
	if (state.status === "selector") return selectorCard(state, width);
	if (state.status === "error") return errorCard(state, width);
	return emptyCard(state, width);
}
// src/tui/components/SidebarPlan.tsx
/**
* Compact `sidebar.content` card (R2, 3.1) with one collapsible section per
* executing plan and an `open` action per plan. Read-only.
*
* Conditions and list sources are passed as getters to `Show`/`For` so the
* card reacts to store changes; this transform does not wrap JSX prop
* expressions on its own.
*/
function SidebarPlan(props) {
	createEffect(() => props.onSession(props.sessionID));
	const fallback = () => sidebarCard({
		state: props.state(),
		width: props.width()
	});
	const rows = () => createComponent(For, {
		get each() {
			return props.plans();
		},
		children: (plan) => /* @__PURE__ */ jsxs("box", {
			flexDirection: "column",
			children: [/* @__PURE__ */ jsxs("box", {
				flexDirection: "row",
				children: [/* @__PURE__ */ jsx("box", {
					onMouseUp: () => props.onToggle(plan.slug),
					children: /* @__PURE__ */ jsx("text", {
						fg: props.theme.text.base,
						children: reactiveText(() => `${props.collapsed().includes(plan.slug) ? "▸" : "▾"} ${plan.title}`)
					})
				}), /* @__PURE__ */ jsx("box", {
					onMouseUp: () => props.onOpen(plan),
					children: /* @__PURE__ */ jsx("text", {
						fg: props.theme.text.muted,
						children: reactiveText(() => " [open]")
					})
				})]
			}), reactiveShow({
				when: () => !props.collapsed().includes(plan.slug),
				children: /* @__PURE__ */ jsx("text", {
					fg: props.theme.text.muted,
					children: reactiveText(() => planCardLines(plan, props.width()).join("\n"))
				})
			})]
		})
	});
	return /* @__PURE__ */ jsx("box", {
		flexDirection: "column",
		children: reactiveShow({
			when: () => props.plans().length > 0,
			fallback: /* @__PURE__ */ jsxs("box", {
				flexDirection: "column",
				children: [/* @__PURE__ */ jsx("text", {
					fg: props.theme.text.base,
					children: reactiveText(() => fallback().heading)
				}), /* @__PURE__ */ jsx("text", {
					fg: props.theme.text.muted,
					children: reactiveText(() => fallback().lines.join("\n"))
				})]
			}),
			children: rows()
		})
	});
}
// src/tui/session-activity.ts
/**
* session-activity.ts — privacy-safe "what is happening" model (§8).
*
* The 3.3 adapter field-picks allowlisted event payloads into `ActivityEvent`;
* this module never sees raw events, message bodies, tool input/output or retry
* provider strings. Only validated ids and fixed summary templates are emitted.
*/
/** Agent ids are short slugs; anything else is dropped, never escaped. */
const AGENT_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/i;
/** Tool names are short slugs (<= 40 chars). */
const TOOL_PATTERN = /^[a-z0-9][a-z0-9._-]{0,39}$/i;
const SUMMARY_MAX = 120;
const STALE_MS = 3e5;
function idleSignal(signal, at) {
	return {
		...signal,
		status: "idle",
		retryAttempt: null,
		toolName: null,
		toolID: null,
		updatedAt: at
	};
}
/** Seed the normalized signal for a session (§8.3). */
function emptySignal(sessionID, now) {
	return {
		sessionID,
		status: "idle",
		retryAttempt: null,
		agent: null,
		toolName: null,
		toolID: null,
		updatedAt: now
	};
}
/**
* Fold one allowlisted event into the signal (§8.2). Events from another
* session are ignored; tool events never change the status.
*/
function foldActivityEvent(signal, event) {
	if (signal.sessionID !== null && event.sessionID !== signal.sessionID) return signal;
	const at = event.at ?? signal.updatedAt;
	switch (event.type) {
		case "session.status":
			if (event.status === "idle") return idleSignal(signal, at);
			if (event.status === "busy") return {
				...signal,
				status: "running",
				retryAttempt: null,
				updatedAt: at
			};
			return {
				...signal,
				status: "running",
				retryAttempt: typeof event.attempt === "number" ? event.attempt : signal.retryAttempt,
				updatedAt: at
			};
		case "session.idle":
		case "session.execution.succeeded":
		case "session.execution.failed":
		case "session.execution.interrupted": return idleSignal(signal, at);
		case "session.retry.scheduled": return {
			...signal,
			status: "running",
			retryAttempt: event.attempt,
			updatedAt: at
		};
		case "session.execution.started": return {
			...signal,
			status: "running",
			updatedAt: at
		};
		case "session.agent.selected": return {
			...signal,
			agent: event.agent,
			updatedAt: at
		};
		case "session.tool.input.started": return {
			...signal,
			toolName: event.name,
			toolID: event.id,
			updatedAt: at
		};
		case "session.tool.success":
		case "session.tool.failed": return event.id === signal.toolID ? {
			...signal,
			toolName: null,
			toolID: null,
			updatedAt: at
		} : {
			...signal,
			updatedAt: at
		};
		default: return signal;
	}
}
function isStale(updatedAt, now) {
	const then = new Date(updatedAt).getTime();
	const current = new Date(now).getTime();
	if (Number.isNaN(then) || Number.isNaN(current)) return false;
	return current - then > STALE_MS;
}
function statusOf$1(signal) {
	if (signal === null) return "unknown";
	if (signal.retryAttempt !== null) return "retrying";
	return signal.status;
}
/** Build the one-line summary from fixed templates only (§8.4). */
function summaryOf(input) {
	if (input.status === "retrying") return clampText(`Retry ${input.retryAttempt ?? 1} — running`, SUMMARY_MAX);
	if (input.status === "running") {
		if (input.tool) return clampText(`Running ${input.tool}`, SUMMARY_MAX);
		if (input.agent) return clampText(`Running — ${input.agent}`, SUMMARY_MAX);
		return "Running";
	}
	const plan = input.plan;
	if (plan) {
		const subTask = plan.current.subTask;
		if (subTask) return clampText(`${plan.current.position ?? plan.current.label} ${subTask.title} — ${input.agent ?? "unassigned"}`, SUMMARY_MAX);
		if (plan.current.source === "done") return "Completed";
		if (plan.current.phase) return clampText(`Phase ${plan.current.phase.index} — ${plan.current.phase.title}`, SUMMARY_MAX);
		return "Completed";
	}
	if (input.selection?.mode === "multiple") return clampText(`${input.selection.candidates.length} active plans — choose one`, SUMMARY_MAX);
	return "No active plan";
}
/**
* Derive the renderable activity line (§8.4). Falls back to the plan's current
* sub-task/agent when the session signal is missing or idle.
*/
function deriveActivity(input) {
	const { signal, plan, sessionID, now } = input;
	const status = statusOf$1(signal);
	const sessionAgent = signal?.agent && AGENT_PATTERN.test(signal.agent) ? signal.agent : null;
	const delegated = plan?.current.subTask?.delegatedTo ?? null;
	const planAgent = delegated !== null && AGENT_PATTERN.test(delegated) ? delegated : null;
	const agent = sessionAgent ?? planAgent;
	const agentSource = sessionAgent !== null ? "session" : planAgent !== null ? "plan" : null;
	const tool = signal?.toolName && TOOL_PATTERN.test(signal.toolName) ? signal.toolName : null;
	const summary = summaryOf({
		status,
		agent,
		tool,
		retryAttempt: signal?.retryAttempt ?? null,
		plan,
		selection: input.selection ?? null
	});
	const source = signal !== null && status !== "unknown" ? "session" : "plan-fallback";
	const updatedAt = signal?.updatedAt ?? now;
	return {
		status,
		agent,
		agentSource,
		tool,
		summary,
		source,
		sessionID,
		stale: (status === "running" || status === "retrying") && isStale(updatedAt, now),
		updatedAt
	};
}
// src/tui/activity-feed.ts
/**
* activity-feed.ts — session activity subscription with a 100 ms throttle
* (progress-contract §8, §9.3).
*
* It owns the normalized `ActivitySignal`, folds only allowlisted events from
* the current session/location, and emits a derived `Activity` at most ten
* times per second. `dispose` unsubscribes everything and is idempotent.
*/
const DEFAULT_THROTTLE_MS = 100;
function isoNow(now) {
	return now ? now() : (/* @__PURE__ */ new Date()).toISOString();
}
function seedSignal(sessionID, seed, at) {
	const base = emptySignal(sessionID, at);
	if (!seed) return base;
	try {
		const status = seed.status(sessionID);
		return {
			...base,
			status: status === "running" ? "running" : "idle",
			agent: seed.agent(sessionID)
		};
	} catch {
		return base;
	}
}
/** Create the throttled activity feed for the current TUI session. */
function createActivityFeed(options) {
	const throttleMs = options.throttleMs ?? DEFAULT_THROTTLE_MS;
	let signal = null;
	let sessionID = null;
	let timer = null;
	let disposed = false;
	function activity(plan, selection) {
		const current = options.current();
		return deriveActivity({
			signal,
			plan: plan === void 0 ? current.plan : plan,
			selection: selection ?? current.selection,
			sessionID,
			now: isoNow(options.now)
		});
	}
	function emit() {
		timer = null;
		if (disposed) return;
		options.onChange(activity());
	}
	function schedule() {
		if (disposed || timer !== null) return;
		timer = setTimeout(emit, throttleMs);
	}
	function onPayload(payload) {
		if (disposed || signal === null || payload.event.sessionID !== sessionID) return;
		if (payload.directory !== null && options.root) {
			if (path.resolve(payload.directory) !== path.resolve(options.root)) return;
		}
		signal = foldActivityEvent(signal, payload.event);
		schedule();
	}
	const disposers = [];
	if (options.subscribe) for (const type of ACTIVITY_EVENT_TYPES) disposers.push(options.subscribe(type, onPayload));
	return {
		activity,
		setSession(nextSessionID) {
			sessionID = nextSessionID;
			const at = isoNow(options.now);
			signal = nextSessionID === null ? null : seedSignal(nextSessionID, options.session, at);
			return activity();
		},
		dispose() {
			if (disposed) return;
			disposed = true;
			if (timer !== null) {
				clearTimeout(timer);
				timer = null;
			}
			for (const dispose of disposers.splice(0)) dispose();
		}
	};
}
// src/tools/plan-metadata.ts
const ISOLATIONS = ["shared", "worktree"];
const PARALLEL = /^-\s+\*\*Parallelizable:\*\*\s*(.*?)\r?$/;
const DEPENDS = /^-\s+\*\*Depends on:\*\*\s*(.*?)\r?$/;
const SCOPE = /^-\s+\*\*Files\/Scope:\*\*\s*(.*?)\r?$/;
const ISOLATION = /^-\s+\*\*Isolation:\*\*\s*(.*?)\r?$/;
function readParallelizable(raw, where) {
	const value = raw.trim().toLowerCase();
	if (value === "") throw new Error(`${where}: empty Parallelizable marker`);
	if (value === "yes") return true;
	if (value === "no") return false;
	throw new Error(`${where}: invalid Parallelizable '${raw.trim()}' (expected yes | no)`);
}
function readIsolation(raw, where) {
	const value = raw.trim().toLowerCase();
	if (value === "") throw new Error(`${where}: empty Isolation marker`);
	if (ISOLATIONS.includes(value)) return value;
	throw new Error(`${where}: invalid Isolation '${raw.trim()}' (expected ${ISOLATIONS.join(" | ")})`);
}
/** Comma-separated list; `None` means empty, empty entries are format errors. */
function readList(raw, where, field) {
	const value = raw.trim();
	if (value === "") throw new Error(`${where}: empty ${field} marker`);
	if (value.toLowerCase() === "none") return [];
	const entries = splitEntries(value, where, field).map((entry) => entry.trim().replace(/^`+|`+$/g, "").trim());
	if (entries.some((entry) => entry === "")) throw new Error(`${where}: empty entry in ${field}`);
	return entries;
}
/**
* Split on commas outside `{...}` so brace globs such as `*.{ts,tsx}` stay one
* entry. Unmatched braces are a format error: silently treating half a glob as
* a path would weaken scope conflict checks.
*/
function splitEntries(value, where, field) {
	const entries = [];
	let depth = 0;
	let start = 0;
	for (let i = 0; i < value.length; i++) {
		const char = value[i];
		if (char === "{") depth += 1;
		else if (char === "}") {
			if (depth === 0) throw new Error(`${where}: unmatched '}' in ${field} '${value}'`);
			depth -= 1;
		} else if (char === "," && depth === 0) {
			entries.push(value.slice(start, i));
			start = i + 1;
		}
	}
	if (depth !== 0) throw new Error(`${where}: unmatched '{' in ${field} '${value}'`);
	entries.push(value.slice(start));
	return entries;
}
/** Value of the first matching bullet, ignoring fenced code lines. */
function firstValue(lines, from, to, fenced, re) {
	for (let i = from; i <= to; i++) {
		if (fenced[i]) continue;
		const match = (lines[i] ?? "").match(re);
		if (match) return match[1] ?? "";
	}
}
/** Phase metadata; absent fields keep the sequential defaults. */
function readPhaseMetadata(lines, from, to, where, fenced) {
	const parallel = firstValue(lines, from, to, fenced, PARALLEL);
	const depends = firstValue(lines, from, to, fenced, DEPENDS);
	return {
		parallelizable: parallel === void 0 ? false : readParallelizable(parallel, where),
		dependsOn: depends === void 0 ? [] : readList(depends, where, "Depends on")
	};
}
/** Sub-task metadata; absent fields keep the shared-worktree defaults. */
function readSubTaskMetadata(lines, from, to, where, fenced) {
	const scope = firstValue(lines, from, to, fenced, SCOPE);
	const isolation = firstValue(lines, from, to, fenced, ISOLATION);
	return {
		...readPhaseMetadata(lines, from, to, where, fenced),
		filesScope: scope === void 0 ? [] : readList(scope, where, "Files/Scope"),
		isolation: isolation === void 0 ? "shared" : readIsolation(isolation, where)
	};
}
// src/tools/plan-sections.ts
const PHASE = /^###\s+Phase\s+(\d+):\s+(.+?)\r?$/;
const SUBTASK$1 = /^####\s+Sub-Task\s+(\d+)\.(\d+):\s+(.+?)\r?$/;
const STATUS = /^-\s+\*\*Status:\*\*\s+(.+?)\r?$/;
const H2$1 = /^##\s+/;
const FENCE = /^\s*(`{3,}|~{3,})(.*)$/;
/**
* Mark every line that belongs to a fenced block: the opening/closing
* delimiters must use the same character, and a closing fence must be at
* least as long as the opener with nothing but whitespace after it.
* Also reports the 0-based opener line of a fence that never closes.
*/
function scanFences(lines) {
	const fenced = new Array(lines.length).fill(false);
	let open = null;
	for (let i = 0; i < lines.length; i++) {
		const match = (lines[i] ?? "").match(FENCE);
		if (open === null) {
			if (!match) continue;
			const marker = match[1];
			if (marker[0] === "`" && match[2].includes("`")) continue;
			open = {
				char: marker[0],
				length: marker.length,
				line: i
			};
			fenced[i] = true;
		} else {
			fenced[i] = true;
			if (match && match[1][0] === open.char && match[1].length >= open.length && match[2].trim() === "") open = null;
		}
	}
	return {
		fenced,
		opener: open?.line ?? null
	};
}
/** Fenced-line map for callers that only need the boolean view. */
function fencedLines(lines) {
	return scanFences(lines).fenced;
}
/** `## Phases` heading → next top-level `##` (exclusive) or EOF. */
function phasesRegion(lines, fenced) {
	let start = -1;
	for (let i = 0; i < lines.length; i++) if (!fenced[i] && /^##\s+Phases\s*\r?$/.test(lines[i])) {
		start = i;
		break;
	}
	if (start === -1) return null;
	for (let i = start + 1; i < lines.length; i++) if (!fenced[i] && H2$1.test(lines[i])) return {
		start,
		end: i
	};
	return {
		start,
		end: lines.length
	};
}
/** Scan a plan document into its fenced map, phases region, and sections. */
function planLayout(contents) {
	const lines = contents.split("\n");
	const scan = scanFences(lines);
	const fenced = scan.fenced;
	const region = phasesRegion(lines, fenced);
	const sections = [];
	if (!region) return {
		lines,
		fenced,
		unterminatedFence: scan.opener,
		region,
		sections
	};
	let current;
	const lastLine = region.end - 1;
	for (let i = region.start + 1; i < region.end; i++) {
		if (fenced[i]) continue;
		const line = lines[i] ?? "";
		const phase = line.match(PHASE);
		const sub = line.match(SUBTASK$1);
		if (phase) {
			if (current) current.endLine = i - 1;
			current = {
				kind: "phase",
				ref: phase[1],
				phase: Number(phase[1]),
				title: phase[2].trim(),
				headerLine: i,
				statusLine: void 0,
				endLine: lastLine
			};
			sections.push(current);
		} else if (sub) {
			if (current) current.endLine = i - 1;
			current = {
				kind: "subtask",
				ref: `${sub[1]}.${sub[2]}`,
				phase: Number(sub[1]),
				number: Number(sub[2]),
				title: sub[3].trim(),
				headerLine: i,
				statusLine: void 0,
				endLine: lastLine
			};
			sections.push(current);
		} else if (current && current.statusLine === void 0 && STATUS.test(line)) current.statusLine = i;
	}
	return {
		lines,
		fenced,
		unterminatedFence: scan.opener,
		region,
		sections
	};
}
// src/tools/plan-lifecycle.ts
/**
* plan-lifecycle.ts — pure helpers for the phased plan lifecycle (M2).
*
* Consumes the authoritative format contract from
* skills/dh-planning/references/phased-plan-template.md:
*   - `## Phases` → `### Phase N: <title>` (+ `- **Status:**`)
*     → `#### Sub-Task N.M: <title>` (+ fields + `- **Status:**`)
*   - status lines are the first `- **Status:**` bullet in their section
*     (metadata bullets may precede it; keep it near the header for
*     readability — a later duplicate is not authoritative).
*   - only the `## Phases` region is parsed and fenced examples are ignored
*     (plan-sections.ts); parallel metadata lives in plan-metadata.ts.
*
* Node built-ins only (no framework): string/line edits, so the helpers are
* unit-testable and the tools stay thin; plan-file I/O lives in plan-io.ts.
* CRLF-tolerant: all markers accept an optional trailing `\r` and edits
* preserve the original line ending.
*/
/** Canonical status/target domains shared by parser, editors, and adapters. */
const PHASE_STATUSES = [
	"Pending",
	"In Progress",
	"Completed"
];
/** Matches bullets with an optional trailing CR. */
const RELATED_RE = /^-\s+\*\*Related Requirements:\*\*\s+(.+?)\r?$/;
const DELEGATED_RE = /^-\s+\*\*Delegated to agent:\*\*\s+(.+?)\r?$/;
const DELEGATED_EMPTY_RE = /^-\s+\*\*Delegated to agent:\*\*\s*\r?$/;
/** Return (value, hadCr) for a status line; throws on unknown statuses. */
function readStatusRaw(lines, line) {
	const m = (lines[line] ?? "").match(/^-\s+\*\*Status:\*\*\s+(.+?)(\r?)$/);
	if (!m) throw new Error(`plan line ${line + 1}: no status marker`);
	return {
		raw: m[1].trim(),
		cr: m[2] === "\r"
	};
}
function statusOf(lines, line, file = "<plan>") {
	const { raw } = readStatusRaw(lines, line);
	if (!PHASE_STATUSES.includes(raw)) throw new Error(`${file}: invalid status '${raw}' at line ${line + 1} (expected ${PHASE_STATUSES.join(" | ")})`);
	return raw;
}
/** Plan frontmatter: missing header → {}; unterminated/malformed → throw. */
function parseMeta(contents) {
	const split = splitFrontmatter(contents);
	if (split === null) return {};
	if ("error" in split) throw new Error(`plan frontmatter: ${split.error}`);
	const data = parse(split.fm);
	if (data === null || data === void 0) return {};
	if (typeof data !== "object" || Array.isArray(data)) throw new Error("plan frontmatter must be a YAML mapping");
	return data;
}
/** Parse a phased plan document into structured phases + sub-tasks. */
function parsePlan(contents, file = "<plan>") {
	const meta = parseMeta(contents);
	const layout = planLayout(contents);
	const fenceNote = layout.unterminatedFence === null ? "" : ` (unterminated code fence at line ${layout.unterminatedFence + 1})`;
	if (!layout.region) throw new Error(`not a phased plan: missing \`## Phases\` section${fenceNote}`);
	if (!layout.sections.some((section) => section.kind === "phase")) throw new Error(`not a phased plan: no \`### Phase N:\` headers found${fenceNote}`);
	const phases = [];
	for (const section of layout.sections) {
		if (section.kind !== "phase") continue;
		phases.push({
			index: section.phase,
			title: section.title,
			status: statusOf(layout.lines, section.statusLine ?? section.headerLine, file),
			...readPhaseMetadata(layout.lines, section.headerLine + 1, section.endLine, phaseWhere(file, section.ref), layout.fenced),
			subTasks: []
		});
	}
	for (const section of layout.sections) {
		if (section.kind !== "subtask") continue;
		const related = [];
		let delegatedTo = null;
		let relatedFound = false;
		for (let i = section.headerLine + 1; i <= section.endLine; i++) {
			if (layout.fenced[i]) continue;
			const line = layout.lines[i] ?? "";
			if (delegatedTo === null) {
				const d = line.match(DELEGATED_RE);
				if (d) {
					delegatedTo = d[1].trim();
					continue;
				}
				if (DELEGATED_EMPTY_RE.test(line)) throw new Error(`${file}: sub-task ${section.ref} has an empty Delegated to agent marker`);
			}
			if (!relatedFound) {
				const r = line.match(RELATED_RE);
				if (r) {
					related.push(...r[1].split(",").map((s) => s.trim()).filter(Boolean));
					relatedFound = true;
				}
			}
		}
		const phase = phases.find((candidate) => candidate.index === section.phase);
		if (!phase) throw new Error(`${file}: orphan sub-task ${section.ref} (no phase ${section.phase})`);
		phase.subTasks.push({
			index: section.ref,
			phase: section.phase,
			number: section.number,
			title: section.title,
			status: statusOf(layout.lines, section.statusLine ?? section.headerLine, file),
			relatedRequirements: related,
			delegatedTo,
			...readSubTaskMetadata(layout.lines, section.headerLine + 1, section.endLine, subTaskWhere(file, section.ref), layout.fenced)
		});
	}
	return {
		meta,
		title: meta.title !== void 0 ? String(meta.title) : void 0,
		phases
	};
}
function phaseWhere(file, ref) {
	return `${file}: phase ${ref}`;
}
function subTaskWhere(file, ref) {
	return `${file}: sub-task ${ref}`;
}
// src/tui/plan-checklists.ts
/**
* plan-checklists.ts — pure checklist/criteria extraction (§6).
*
* Grammar mirrors the parser's heading grammar so an item's `section` and
* `subTaskIndex` always agree with the phase/sub-task it renders under. No new
* plan fields: checkboxes, `Done When`/`Acceptance Criteria` and the final
* verification checklist are read from existing markdown.
*/
const CHECKBOX = /^(\s*)- \[([ xX])\]\s+(.*)$/;
const HEADING = /^#{1,6}\s/;
const BULLET = /^\s*[*-] /;
const H2 = /^##\s+(.*)$/;
const SUBTASK = /^####\s+Sub-Task\s+(\d+\.\d+):/;
const COMPLETION = /^(\s*)- \*\*Completion Checklist:\*\*\s*(.*)$/;
const CRITERION = /^(\s*)- \*\*(Done When|Acceptance Criteria):\*\*\s*(.*)$/;
const FINAL_SECTION = "Final Integration & Verification";
const MAX_ITEMS = 50;
const MAX_TEXT = 200;
function indentOf(line) {
	const match = line.match(/^\s*/);
	return match ? match[0].length : 0;
}
/** Join the indented continuation lines of a bullet/checkbox (§6.1). */
function readContinuation(lines, start, indent, initial) {
	let text = initial.trim();
	let index = start;
	while (index < lines.length) {
		const line = stripCr(lines[index]);
		if (line.trim().length === 0) break;
		if (HEADING.test(line)) break;
		if (BULLET.test(line)) break;
		if (indentOf(line) <= indent) break;
		text = `${text} ${line.trim()}`;
		index += 1;
	}
	return text;
}
function checklistOf(items, inlineText = null) {
	const limited = items.slice(0, MAX_ITEMS);
	return {
		items: limited,
		total: limited.length,
		checked: limited.filter((item) => item.checked === true).length,
		truncated: items.length > MAX_ITEMS,
		inlineText
	};
}
function normalizedSection(section) {
	return section.replace(/\s+/g, " ").trim();
}
/** End line of the `Completion Checklist` bullet's child block (0-based). */
function completionBlockEnd(lines, start, indent) {
	for (let index = start + 1; index < lines.length; index += 1) {
		const line = stripCr(lines[index]);
		if (HEADING.test(line)) return index;
		if (line.trim().length === 0) continue;
		if (indentOf(line) <= indent) return index;
	}
	return lines.length;
}
/**
* Extract every checklist, per-sub-task checkbox group and the criteria fields.
* `relPath` only feeds stable item ids (`<relPath>#L<line>`).
*/
function extractChecklists(contents, relPath) {
	const lines = contents.split("\n");
	const items = [];
	let section = "";
	let subTaskIndex = null;
	let completionLine = -1;
	let completionIndent = 0;
	let completionInline = "";
	for (let index = 0; index < lines.length; index += 1) {
		const line = stripCr(lines[index]);
		const h2 = line.match(H2);
		if (h2) {
			section = h2[1].trim();
			subTaskIndex = null;
			continue;
		}
		const subTask = line.match(SUBTASK);
		if (subTask) {
			subTaskIndex = subTask[1];
			continue;
		}
		if (normalizedSection(section) === FINAL_SECTION) {
			const completion = line.match(COMPLETION);
			if (completion && completionLine === -1) {
				completionLine = index;
				completionIndent = completion[1].length;
				completionInline = completion[2].trim();
				continue;
			}
		}
		const checkbox = line.match(CHECKBOX);
		if (!checkbox) continue;
		const indent = checkbox[1].length;
		const text = readContinuation(lines, index + 1, indent, checkbox[3]);
		items.push({
			indent,
			item: {
				id: `${relPath}#L${index + 1}`,
				text: clampText(text, MAX_TEXT),
				checked: checkbox[2] !== " ",
				line: index + 1,
				section,
				subTaskIndex,
				kind: "checkbox"
			}
		});
	}
	const blockEnd = completionLine === -1 ? -1 : completionBlockEnd(lines, completionLine, completionIndent);
	const completionItems = completionLine === -1 ? [] : items.filter(({ item }) => item.line > completionLine + 1 && item.line < blockEnd);
	const inlineText = completionInline.length > 0 && completionItems.length === 0 ? clampText(completionInline, MAX_TEXT) : null;
	const finalItems = items.filter(({ item, indent }) => {
		if (normalizedSection(item.section) !== FINAL_SECTION) return false;
		if (item.subTaskIndex !== null) return false;
		if (indent === 0) return true;
		return completionLine !== -1 && item.line > completionLine + 1 && item.line < blockEnd;
	});
	const criteria = {};
	let current = null;
	for (let index = 0; index < lines.length; index += 1) {
		const line = stripCr(lines[index]);
		if (HEADING.test(line)) {
			const subTask = line.match(SUBTASK);
			current = subTask ? subTask[1] : null;
			continue;
		}
		if (current === null) continue;
		const field = line.match(CRITERION);
		if (!field) continue;
		const list = ensureValue(criteria, current, () => []);
		if (list.length >= 2) continue;
		const text = readContinuation(lines, index + 1, field[1].length, field[3]);
		list.push({
			kind: field[2] === "Done When" ? "done-when" : "acceptance",
			text: clampText(text, MAX_TEXT)
		});
	}
	const bySubTask = {};
	for (const { item } of items) {
		if (item.subTaskIndex === null) continue;
		const list = ensureValue(bySubTask, item.subTaskIndex, () => []);
		if (list.length < MAX_ITEMS) list.push(item);
	}
	return {
		plan: checklistOf(items.map(({ item }) => item)),
		finalVerification: checklistOf(finalItems.map(({ item }) => item), inlineText),
		bySubTask,
		criteria
	};
}
// src/tui/plan-model.ts
/** Canonical plan status domain (type source only). */
const PLAN_STATUSES = [
	"Pending",
	"In Progress",
	"Completed"
];
function isPlanStatus(value) {
	return typeof value === "string" && PLAN_STATUSES.includes(value);
}
function countStatuses(statuses) {
	const counts = {
		total: statuses.length,
		completed: 0,
		inProgress: 0,
		pending: 0
	};
	for (const status of statuses) if (status === "Completed") counts.completed += 1;
	else if (status === "In Progress") counts.inProgress += 1;
	else counts.pending += 1;
	return counts;
}
// src/tools/plan-fast-template.ts
/**
* plan-fast-template.ts — pure rendering/hash/ledger helpers for the fast-plan
* tool family. No filesystem I/O: callers (plan-fast.ts) own reads/writes.
*
* The fast mirror is a derived view of plan.md: the full `## Phases` region is
* copied verbatim, while scope/requirements stay in plan.md. `source_sha256`
* hashes the plan body with status lines removed, so status-only progress never
* makes the mirror stale.
*/
const STATUS_LINE = /^-\s+\*\*Status:\*\*/;
/** plan.md body: everything after the closing frontmatter delimiter. */
function planBody(contents) {
	const split = splitFrontmatter(contents);
	if (!split || "error" in split) return contents;
	if (split.body.startsWith("\r\n")) return split.body.slice(2);
	return split.body.startsWith("\n") ? split.body.slice(1) : split.body;
}
/** SHA-256 of the plan body with every authoritative `- **Status:**` line removed. */
function computeSourceSha256(contents) {
	const lines = planBody(contents).split("\n");
	const fenced = fencedLines(lines);
	const filtered = lines.filter((line, index) => fenced[index] || !STATUS_LINE.test(line)).join("\n");
	return crypto.createHash("sha256").update(filtered, "utf8").digest("hex");
}
// src/tui/plan-sidecars.ts
function emptyReview() {
	return {
		present: false,
		path: null,
		verdict: null,
		verdictRaw: null,
		scope: "unknown",
		reviewedAgainst: null,
		risk: null,
		updatedAt: null,
		issues: []
	};
}
function emptyLedger() {
	return {
		present: false,
		path: null,
		rows: 0,
		perCheck: {},
		unresolved: [],
		rowsShown: [],
		truncated: false,
		issues: []
	};
}
function emptyAlignment() {
	return {
		present: false,
		path: null,
		verdict: null,
		date: null
	};
}
function emptyFast() {
	return {
		present: false,
		path: null,
		stale: null,
		statusesAligned: null,
		updatedAt: null,
		ledger: emptyLedger(),
		alignment: {
			preExecution: emptyAlignment(),
			planEnd: emptyAlignment()
		}
	};
}
// src/tui/plan-review.ts
/**
* plan-review.ts — pure derivation of the review verdict, the fast-mirror
* state and the skipped-check ledger (§7, §3.4 `fast`/`review`).
*
* Sidecars are optional: a missing file is `present: false`, never an error.
* Only read-only analysis lives here; nothing writes to `docs/plans`.
*/
const VERDICT_LINE = /^\s*(?:[-*]\s+)?(?:\*\*|__)?Verdict(?:\*\*|__)?\s*:\s*(?:\*\*|__)?\s*(.+?)\s*$/i;
const REVIEWED_LINE = /^\s*(?:[-*]\s+)?(?:\*\*|__)?Reviewed against(?:\*\*|__)?\s*:\s*(.+)$/i;
const RISK_LINE = /^\s*(?:[-*]\s+)?(?:\*\*|__)?Overall risk(?:\*\*|__)?\s*:\s*(.+)$/i;
const H1 = /^#\s+(.+?)\s*$/;
const SIGN_OFF = /^##\s+Sign-off Verdict\s*$/i;
const MAX_VERDICT = 120;
const MAX_LEDGER_ROWS = 20;
function stripEmphasis(value) {
	return value.replace(/\*\*|__/g, "").trim();
}
/** Normalize a tolerant verdict match; anything else yields `null` (§7.1). */
function normalizeVerdict(raw) {
	const value = stripEmphasis(raw).replace(/\.+$/, "").trim().toLowerCase();
	if (value.startsWith("approve with comments")) return "Approve with comments";
	if (value.startsWith("request changes")) return "Request changes";
	if (value.startsWith("approve")) return "Approve";
	return null;
}
function normalizeRisk(raw) {
	const value = stripEmphasis(raw).toLowerCase();
	if (value.startsWith("high")) return "High";
	if (value.startsWith("medium")) return "Medium";
	if (value.startsWith("low")) return "Low";
	return null;
}
/** Frontmatter date for `key`, falling back to the file mtime (ISO-8601). */
function fileDate(file, key) {
	const split = splitFrontmatter(file.contents);
	if (split && !("error" in split)) {
		const match = split.fm.match(new RegExp(`^${key}:\\s*(\\S+)`, "m"));
		if (match) {
			const parsed = new Date(match[1]);
			if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
		}
	}
	return new Date(file.mtimeMs).toISOString();
}
function frontmatterValue(file, key) {
	const split = splitFrontmatter(file.contents);
	if (!split || "error" in split) return null;
	const match = split.fm.match(new RegExp(`^${key}:\\s*(\\S+)`, "m"));
	return match ? match[1].trim() : null;
}
function readVerdicts(lines) {
	const verdicts = [];
	for (const line of lines) {
		const match = stripCr(line).match(VERDICT_LINE);
		if (match) verdicts.push(match[1].trim());
	}
	return verdicts;
}
function reviewScope(lines, verdicts) {
	const firstHeading = lines.map((line) => stripCr(line).match(H1)).find((match) => match !== null)?.[1]?.trim() ?? "";
	if (lines.some((line) => SIGN_OFF.test(stripCr(line))) || firstHeading.includes("Final Plan Review")) return "final";
	if (firstHeading.includes("Sub-Task Review")) return "subtask";
	if (verdicts.length > 1) return "mixed";
	return "unknown";
}
/** Parse `tasks/review.md`: last tolerant verdict wins, tolerant scope/risk. */
function parseReview(file) {
	if (!file) return emptyReview();
	const lines = file.contents.split("\n");
	const verdicts = readVerdicts(lines);
	const lastRaw = verdicts.at(-1) ?? null;
	const verdict = lastRaw === null ? null : normalizeVerdict(lastRaw);
	const state = {
		present: true,
		path: file.path,
		verdict,
		verdictRaw: lastRaw === null ? null : clampText(stripEmphasis(lastRaw), MAX_VERDICT),
		scope: reviewScope(lines, verdicts),
		reviewedAgainst: null,
		risk: null,
		updatedAt: fileDate(file, "updated"),
		issues: []
	};
	for (const line of lines) {
		const clean = stripCr(line);
		if (state.reviewedAgainst === null) {
			const match = clean.match(REVIEWED_LINE);
			if (match) state.reviewedAgainst = clampText(stripEmphasis(match[1]), MAX_VERDICT);
		}
		if (state.risk === null) {
			const match = clean.match(RISK_LINE);
			if (match) state.risk = normalizeRisk(match[1]);
		}
	}
	if (lastRaw !== null && verdict === null) state.issues.push(planIssue("review-malformed", "warning", file.path, "unrecognized review verdict; see verdict raw text"));
	return state;
}
/** Parse a fast-alignment review file (`tasks/review-fast*.md`). */
function parseAlignment(file) {
	if (!file) return emptyAlignment();
	const state = parseReview(file);
	return {
		present: true,
		path: file.path,
		verdict: state.verdict,
		date: fileDate(file, "created")
	};
}
function emptyPerCheck() {
	return {
		deferred: 0,
		conditional: 0,
		runPass: 0,
		runFail: 0,
		notApplicable: 0
	};
}
function countDisposition(target, disposition) {
	const value = disposition.trim().toLowerCase();
	if (value.startsWith("deferred to end-of-plan")) target.deferred += 1;
	else if (value.startsWith("conditional at plan end")) target.conditional += 1;
	else if (/^run:\s*pass/.test(value)) target.runPass += 1;
	else if (/^run:\s*fail/.test(value)) target.runFail += 1;
	else if (value.startsWith("not applicable")) target.notApplicable += 1;
}
/** Parse the append-only skipped-check ledger (§7.3). */
function parseLedger(file) {
	if (!file) return emptyLedger();
	const state = emptyLedger();
	state.path = file.path;
	const lines = file.contents.split("\n").map(stripCr);
	const headerAt = lines.findIndex((line) => /^\|.*\bTimestamp\b.*\|/.test(line));
	if (headerAt === -1) {
		state.issues.push(planIssue("ledger-malformed", "warning", file.path, "no skipped-check table found"));
		return state;
	}
	const columns = new Map(splitTableRow(lines[headerAt]).map((name, index) => [name.toLowerCase(), index]));
	if ([
		"timestamp",
		"check",
		"scope",
		"reason",
		"disposition"
	].some((name) => !columns.has(name))) {
		state.issues.push(planIssue("ledger-malformed", "warning", file.path, "skipped-check table is malformed"));
		return state;
	}
	let cursor = headerAt + 1;
	if (cursor < lines.length && /^\|[\s:|-]+\|?$/.test(lines[cursor].trim())) cursor += 1;
	const rows = [];
	for (; cursor < lines.length; cursor += 1) {
		const line = lines[cursor];
		if (!/^\|/.test(line.trim())) break;
		const cells = splitTableRow(line);
		const check = (cells[columns.get("check")] ?? "").trim();
		if (check.length === 0) continue;
		rows.push({
			timestamp: (cells[columns.get("timestamp")] ?? "").trim(),
			check,
			scope: (cells[columns.get("scope")] ?? "").trim(),
			reason: (cells[columns.get("reason")] ?? "").trim(),
			disposition: (cells[columns.get("disposition")] ?? "").trim()
		});
	}
	state.present = true;
	state.rows = rows.length;
	for (const row of rows) countDisposition(ensureValue(state.perCheck, row.check, emptyPerCheck), row.disposition);
	state.unresolved = Object.entries(state.perCheck).filter(([, counts]) => counts.deferred + counts.conditional > 0).filter(([, counts]) => counts.runPass + counts.runFail + counts.notApplicable === 0).map(([check]) => check).sort();
	state.rowsShown = rows.slice(-20);
	state.truncated = rows.length > MAX_LEDGER_ROWS;
	return state;
}
function statusPairs(plan) {
	const pairs = /* @__PURE__ */ new Map();
	for (const phase of plan.phases) {
		pairs.set(String(phase.index), phase.status);
		for (const subTask of phase.subTasks) pairs.set(subTask.index, subTask.status);
	}
	return pairs;
}
function alignedWith(source, mirror) {
	const left = statusPairs(source);
	const right = statusPairs(mirror);
	if (left.size !== right.size) return false;
	for (const [ref, status] of left) if (right.get(ref) !== status) return false;
	return true;
}
/** Derive the fast mirror state, ledger and alignment verdicts (§7.2–7.4). */
function deriveFastState(input) {
	const fast = emptyFast();
	const warnings = [];
	fast.ledger = parseLedger(input.details.ledger);
	if (input.details.fast) {
		fast.present = true;
		fast.path = input.details.fast.path;
		fast.updatedAt = fileDate(input.details.fast, "updated");
		const stored = frontmatterValue(input.details.fast, "source_sha256");
		if (stored === null) {
			fast.stale = null;
			warnings.push(planIssue("frontmatter-malformed", "warning", input.details.fast.path, "fast mirror has no source_sha256"));
		} else fast.stale = stored !== computeSourceSha256(input.planContents);
		try {
			const mirror = parsePlan(input.details.fast.contents, input.details.fast.path);
			fast.statusesAligned = alignedWith(input.source, mirror);
			if (!fast.statusesAligned) warnings.push(planIssue("mirror-status-mismatch", "warning", input.details.fast.path, "plan_fast.md statuses differ"));
		} catch (error) {
			fast.statusesAligned = null;
			const message = error instanceof Error ? error.message : String(error);
			warnings.push(planIssue("not-a-phased-plan", "warning", input.details.fast.path, message));
		}
	}
	fast.alignment = {
		preExecution: parseAlignment(input.details.alignment.preExecution),
		planEnd: parseAlignment(input.details.alignment.planEnd)
	};
	warnings.push(...fast.ledger.issues);
	return {
		fast,
		warnings
	};
}
// src/tui/plan-progress.ts
/**
* plan-progress.ts — pure `PlanProgress` derivation (§3.4, §5, §6, §7).
*
* Receives file contents (never the filesystem), the selected candidate and the
* sidecar reads for that slug. `parsePlan` stays authoritative for phases,
* sub-tasks and statuses; this module only derives counts, position,
* checklists, review, fast state and issues.
*/
const MAX_SUBTASK_CHECKBOXES = 50;
function headingLines(contents) {
	const phases = /* @__PURE__ */ new Map();
	const subTasks = /* @__PURE__ */ new Map();
	for (const section of planLayout(contents).sections) if (section.kind === "phase") phases.set(section.phase, section.headerLine + 1);
	else subTasks.set(section.ref, section.headerLine + 1);
	return {
		phases,
		subTasks
	};
}
function titleOf$1(document, contents, slug) {
	const declared = document.title?.trim();
	if (declared) return declared;
	return contents.match(/^#\s+Plan:\s+(.+?)\s*$/m)?.[1]?.trim() || slug;
}
/** Lifecycle-aligned position (§5.3): first In Progress phase, else next Pending. */
function deriveCurrent(phases) {
	const warnings = [];
	const started = phases.find((phase) => phase.status === "In Progress");
	const next = started === void 0 ? phases.find((phase) => phase.status === "Pending") : void 0;
	const phase = started ?? next ?? null;
	const activeSubTasks = phases.flatMap((entry) => entry.subTasks.filter((subTask) => subTask.status === "In Progress").map((subTask) => ({
		index: subTask.index,
		title: subTask.title,
		delegatedTo: subTask.delegatedTo,
		phase: {
			index: entry.index,
			title: entry.title
		}
	})));
	if (phase === null) return {
		current: {
			phase: null,
			subTask: null,
			label: "Completed",
			position: null,
			ordinal: null,
			source: "done"
		},
		activeSubTasks,
		warnings
	};
	if (started === void 0 && phase.subTasks.some((subTask) => subTask.status === "In Progress")) warnings.push(planIssue("phase-status-mismatch", "warning", null, `phase ${phase.index} is Pending but has started sub-tasks`));
	const subTask = phase.subTasks.find((entry) => entry.status === "In Progress") ?? phase.subTasks.find((entry) => entry.status === "Pending") ?? null;
	const source = started === void 0 ? "next-pending" : "in-progress";
	const subTaskOrdinal = subTask === null ? null : Number(subTask.index.split(".")[1]);
	const suffix = activeSubTasks.length > 1 ? ` +${activeSubTasks.length - 1}` : "";
	return {
		current: {
			phase: {
				index: phase.index,
				title: phase.title
			},
			subTask: subTask === null ? null : {
				index: subTask.index,
				title: subTask.title,
				delegatedTo: subTask.delegatedTo
			},
			label: subTask === null ? `Phase ${phase.index}` : `Phase ${phase.index} · ${subTask.index}${suffix}`,
			position: subTask?.index ?? null,
			ordinal: {
				phase: phase.index,
				subTask: subTaskOrdinal
			},
			source
		},
		activeSubTasks,
		warnings
	};
}
function buildPhases(document, lines, extraction) {
	return document.phases.map((phase) => {
		const subTasks = phase.subTasks.map((subTask) => ({
			index: subTask.index,
			title: subTask.title,
			status: subTask.status,
			delegatedTo: subTask.delegatedTo,
			relatedRequirements: subTask.relatedRequirements,
			criteria: extraction.criteria[subTask.index] ?? [],
			checkboxes: (extraction.bySubTask[subTask.index] ?? []).slice(0, MAX_SUBTASK_CHECKBOXES),
			line: lines.subTasks.get(subTask.index) ?? 0
		}));
		return {
			index: phase.index,
			title: phase.title,
			status: phase.status,
			subTasks,
			counts: countStatuses(subTasks.map((subTask) => subTask.status)),
			line: lines.phases.get(phase.index) ?? 0
		};
	});
}
function progressOf(counts) {
	const ratio = counts.total === 0 ? 0 : Math.round(counts.completed / counts.total * 1e4) / 1e4;
	return {
		ratio,
		percent: Math.round(ratio * 100)
	};
}
/**
* Build the selected plan's progress model. Throws the parser/derivation errors
* the caller maps to `PlanIssue` values (contract §3.3, §5.1).
*/
function derivePlanProgress(input) {
	const { candidate, planContents, details } = input;
	const document = parsePlan(planContents, candidate.path);
	const extraction = extractChecklists(planContents, candidate.path);
	const phases = buildPhases(document, headingLines(planContents), extraction);
	const subTasks = phases.flatMap((phase) => phase.subTasks);
	const counts = {
		phases: countStatuses(phases.map((phase) => phase.status)),
		subTasks: countStatuses(subTasks.map((subTask) => subTask.status))
	};
	const warnings = [...details.warnings];
	const status = candidate.status === "Unknown" ? "Pending" : candidate.status;
	if (candidate.status === "Unknown") warnings.push(planIssue("invalid-status", "warning", candidate.path, "plan status unknown; using Pending"));
	const position = deriveCurrent(phases);
	warnings.push(...position.warnings);
	const review = parseReview(details.review);
	warnings.push(...review.issues);
	const fast = deriveFastState({
		planContents,
		source: document,
		details
	});
	warnings.push(...fast.warnings);
	return {
		slug: candidate.slug,
		title: titleOf$1(document, planContents, candidate.slug),
		path: candidate.path,
		absPath: details.absPath,
		status,
		active: candidate.active === true,
		updatedAt: candidate.updatedAt,
		updatedSource: candidate.updatedSource,
		phases,
		counts,
		progress: progressOf(counts.subTasks),
		current: position.current,
		activeSubTasks: position.activeSubTasks,
		checklists: {
			plan: extraction.plan,
			finalVerification: extraction.finalVerification
		},
		review,
		fast: fast.fast,
		errors: [...details.errors],
		warnings
	};
}
// src/tui/plan-candidate.ts
/**
* plan-candidate.ts — selection-pass candidate reading for one plan directory.
*
* Frontmatter only (the full parse happens for the selected plan, §14 D1):
* status/active/updated/slug/title with the index row as fallback, plus the
* cheap `## Phases` structural gate that sets `valid`.
*/
function relPlanPath(slug) {
	return `docs/plans/${slug}/plan.md`;
}
/** Cheap structural gate for the selection pass (full parse happens on select). */
function isPhasedPlan(contents) {
	const lines = contents.split("\n");
	return lines.some((line) => /^##\s+Phases\s*\r?$/.test(line)) && lines.some((line) => /^###\s+Phase\s+\d+/.test(line));
}
function readMeta(contents, file) {
	const split = splitFrontmatter(contents);
	if (split === null) return {
		meta: {},
		issue: null
	};
	if ("error" in split) return {
		meta: {},
		issue: planIssue("frontmatter-malformed", "error", file, split.error)
	};
	try {
		const data = parse(split.fm);
		if (data === null || data === void 0) return {
			meta: {},
			issue: null
		};
		if (typeof data !== "object" || Array.isArray(data)) return {
			meta: {},
			issue: planIssue("frontmatter-malformed", "error", file, "frontmatter is not a mapping")
		};
		return {
			meta: data,
			issue: null
		};
	} catch (error) {
		return {
			meta: {},
			issue: planIssue("frontmatter-malformed", "error", file, messageOf(error))
		};
	}
}
function readActive(meta, file) {
	const raw = meta.active;
	if (raw === void 0 || raw === null) return {
		active: null,
		issue: null
	};
	if (typeof raw === "boolean") return {
		active: raw,
		issue: null
	};
	if (typeof raw === "string") {
		const value = raw.trim().toLowerCase();
		if (value === "true") return {
			active: true,
			issue: null
		};
		if (value === "false") return {
			active: false,
			issue: null
		};
	}
	return {
		active: null,
		issue: planIssue("frontmatter-malformed", "warning", file, "invalid `active` value")
	};
}
function readStatus(meta, indexRow, file) {
	const raw = meta.status;
	if (typeof raw === "string" && raw.trim().length > 0) {
		const value = raw.trim();
		if (isPlanStatus(value)) return {
			status: value,
			issues: []
		};
		return {
			status: "Unknown",
			issues: [planIssue("frontmatter-malformed", "warning", file, `invalid \`status\` value '${value.slice(0, 40)}'`)]
		};
	}
	if (raw !== void 0 && raw !== null) return {
		status: "Unknown",
		issues: [planIssue("frontmatter-malformed", "warning", file, "`status` must be a string")]
	};
	return {
		status: indexRow && isPlanStatus(indexRow.status) ? indexRow.status : "Unknown",
		issues: []
	};
}
function normalizeDate$1(raw) {
	if (typeof raw !== "string") return null;
	const value = raw.trim();
	return /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : null;
}
function readUpdated(meta, indexRow, mtimeMs) {
	const declared = normalizeDate$1(meta.updated);
	if (declared) return {
		updatedAt: declared,
		updatedSource: "frontmatter"
	};
	if (meta.updated === void 0 || meta.updated === null) {
		if (indexRow?.updatedAt) return {
			updatedAt: indexRow.updatedAt,
			updatedSource: "index"
		};
	}
	return {
		updatedAt: new Date(mtimeMs).toISOString().slice(0, 10),
		updatedSource: "mtime"
	};
}
function titleOf(meta, contents, slug) {
	if (typeof meta.title === "string" && meta.title.trim().length > 0) return meta.title.trim();
	return contents.match(/^#\s+Plan:\s+(.+?)\s*$/m)?.[1]?.trim() || slug;
}
function invalidCandidate(slug, issue, indexRow, mtimeMs) {
	return {
		slug,
		title: slug,
		path: relPlanPath(slug),
		status: indexRow && isPlanStatus(indexRow.status) ? indexRow.status : "Unknown",
		active: null,
		updatedAt: indexRow?.updatedAt ?? new Date(mtimeMs).toISOString().slice(0, 10),
		updatedSource: indexRow?.updatedAt ? "index" : "mtime",
		valid: false,
		issue
	};
}
/** Read one candidate directory; `null` means "no plan.md here". */
function buildCandidate(root, slug, indexRow) {
	const relPath = relPlanPath(slug);
	let absPath;
	try {
		absPath = resolvePlanPath(root, slug);
	} catch (error) {
		return {
			candidate: invalidCandidate(slug, planIssue("plan-unreadable", "error", relPath, messageOf(error)), indexRow, 0),
			warnings: []
		};
	}
	let stat;
	try {
		stat = fs.lstatSync(absPath, { throwIfNoEntry: false });
	} catch (error) {
		return {
			candidate: invalidCandidate(slug, planIssue("plan-unreadable", "error", relPath, messageOf(error)), indexRow, 0),
			warnings: []
		};
	}
	if (!stat?.isFile()) return null;
	if (stat.size > 1048576) return {
		candidate: invalidCandidate(slug, planIssue("file-too-large", "error", relPath, `\`${relPath}\` is ${stat.size} bytes`), indexRow, stat.mtimeMs),
		warnings: []
	};
	let contents;
	try {
		contents = readPlanFile(absPath);
	} catch (error) {
		return {
			candidate: invalidCandidate(slug, planIssue("plan-unreadable", "error", relPath, messageOf(error)), indexRow, stat.mtimeMs),
			warnings: []
		};
	}
	const { meta, issue: frontmatterIssue } = readMeta(contents, relPath);
	const active = readActive(meta, relPath);
	const status = readStatus(meta, indexRow, relPath);
	const updated = readUpdated(meta, indexRow, stat.mtimeMs);
	const issue = frontmatterIssue ?? (isPhasedPlan(contents) ? null : planIssue("not-a-phased-plan", "error", relPath, "missing `## Phases` section"));
	const warnings = [...status.issues];
	if (active.issue) warnings.push(active.issue);
	const declaredSlug = typeof meta.slug === "string" ? meta.slug.trim() : "";
	if (declaredSlug.length > 0 && declaredSlug !== slug) warnings.push(planIssue("slug-mismatch", "warning", relPath, `frontmatter slug '${declaredSlug}' differs from '${slug}'`));
	if (active.active === true && status.status === "Completed") warnings.push(planIssue("completed-plan-active", "warning", relPath, "completed plan is still marked active"));
	return {
		candidate: {
			slug,
			title: titleOf(meta, contents, slug),
			path: relPath,
			status: status.status,
			active: active.active,
			updatedAt: updated.updatedAt,
			updatedSource: updated.updatedSource,
			valid: issue === null,
			issue
		},
		warnings
	};
}
// src/tui/plan-select.ts
/**
* plan-select.ts — pure active-plan selection and `docs/plans/index.md` parsing.
*
* Contract: progress-contract.md §4.3–§4.5, §14 D2/D3/D6. Selection is
* deterministic and side-effect free: pin > single active > multiple >
* index fallback > none. The index only contributes `active` (and status /
* updated fallbacks computed by the read layer) — never structure or counts.
*/
const PLANS_HEADING = /^##\s+Plans\s*$/;
const ANY_H2 = /^##\s+/;
const TABLE_ROW = /^\|/;
const TABLE_SEPARATOR = /^\|[\s:|-]+\|?$/;
function normalizeActive(raw) {
	const value = raw.trim().toLowerCase();
	if (value === "yes" || value === "true") return true;
	if (value === "no" || value === "false") return false;
	return null;
}
function normalizeDate(raw) {
	const value = (raw ?? "").trim();
	return /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : null;
}
/** Parse the `## Plans` table; columns are mapped by header name (§4.5). */
function parsePlanIndex(contents, file = "docs/plans/index.md") {
	const lines = contents.split("\n");
	const headingAt = lines.findIndex((line) => PLANS_HEADING.test(stripCr(line)));
	if (headingAt === -1) return {
		rows: [],
		issues: []
	};
	let cursor = headingAt + 1;
	while (cursor < lines.length && !TABLE_ROW.test(stripCr(lines[cursor]))) {
		if (ANY_H2.test(stripCr(lines[cursor]))) return {
			rows: [],
			issues: []
		};
		cursor += 1;
	}
	if (cursor >= lines.length) return {
		rows: [],
		issues: []
	};
	const header = splitTableRow(lines[cursor]);
	const columns = new Map(header.map((name, index) => [name.toLowerCase(), index]));
	const slugColumn = columns.get("slug");
	const issues = [];
	if (slugColumn === void 0) {
		issues.push(planIssue("index-malformed", "warning", file, "## Plans table has no Slug column"));
		return {
			rows: [],
			issues
		};
	}
	const activeColumn = columns.get("active");
	if (activeColumn === void 0) {
		issues.push(planIssue("index-malformed", "warning", file, "## Plans table has no Active column"));
		return {
			rows: [],
			issues
		};
	}
	cursor += 1;
	if (cursor < lines.length && TABLE_SEPARATOR.test(stripCr(lines[cursor]).trim())) cursor += 1;
	const rows = [];
	for (; cursor < lines.length; cursor += 1) {
		const line = stripCr(lines[cursor]);
		if (!TABLE_ROW.test(line)) break;
		const cells = splitTableRow(line);
		const slug = (cells[slugColumn] ?? "").trim();
		if (slug.length === 0) continue;
		const active = normalizeActive(cells[activeColumn] ?? "");
		if (active === null) {
			issues.push(planIssue("index-malformed", "warning", file, `row '${slug}' has an invalid Active value`));
			continue;
		}
		const statusRaw = (cells[columns.get("status") ?? -1] ?? "").trim();
		const status = isPlanStatus(statusRaw) ? statusRaw : "Unknown";
		rows.push({
			slug,
			title: (cells[columns.get("title") ?? -1] ?? "").trim(),
			status,
			active,
			updatedAt: normalizeDate(cells[columns.get("updated") ?? -1]),
			line: cursor + 1
		});
	}
	return {
		rows,
		issues
	};
}
/** Stable, contract-ordered sort: updatedAt desc, then slug asc. */
function sortCandidates(candidates) {
	return [...candidates].sort((a, b) => {
		if (a.updatedAt !== b.updatedAt) return a.updatedAt < b.updatedAt ? 1 : -1;
		return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
	});
}
function selection(mode, source, selectedSlug, suggestedSlug, pinnedSlug, candidates, scan) {
	return {
		mode,
		source,
		selectedSlug,
		suggestedSlug,
		pinnedSlug,
		candidates: sortCandidates(candidates),
		scanned: scan.scanned,
		truncated: scan.truncated
	};
}
/**
* Resolve the active plan (§4.4). `candidates` is the full scan; the returned
* `selection.candidates` is the qualifying active set the selector renders.
*/
function selectPlan(candidates, index, pinnedSlug, scan = {
	scanned: candidates.length,
	truncated: false
}) {
	const sorted = sortCandidates(candidates);
	const declared = sorted.filter((candidate) => candidate.active === true && candidate.status !== "Completed");
	const usable = declared.filter((candidate) => candidate.valid);
	if (pinnedSlug !== null) {
		const pinned = sorted.find((candidate) => candidate.slug === pinnedSlug);
		if (pinned && pinned.status !== "Completed") {
			const list = declared.some((candidate) => candidate.slug === pinned.slug) ? declared : [pinned, ...declared];
			return selection("pinned", "pin", pinned.slug, null, pinnedSlug, list, scan);
		}
	}
	if (usable.length === 1) return selection("single-active", "frontmatter", usable[0].slug, null, null, declared, scan);
	if (usable.length > 1) return selection("multiple", "frontmatter", null, usable[0].slug, null, declared, scan);
	const resolved = index.filter((row) => row.active).map((row) => sorted.find((candidate) => candidate.slug === row.slug)).filter((candidate) => candidate !== void 0).filter((candidate) => candidate.valid && candidate.status !== "Completed");
	const unique = [...new Map(resolved.map((candidate) => [candidate.slug, candidate])).values()];
	if (unique.length === 1) return selection("index", "index", unique[0].slug, null, null, unique, scan);
	if (unique.length > 1) {
		const ordered = sortCandidates(unique);
		return selection("multiple", "index", null, ordered[0].slug, null, ordered, scan);
	}
	return selection("none", "none", null, null, null, declared, scan);
}
// src/tui/plan-details.ts
/**
* plan-details.ts — sidecar reads for the selected plan (§7, §9.3).
*
* One pass per refresh, only for the selected slug. Missing files are normal
* (`null`), oversized/unreadable sidecars become warnings, and nothing writes.
*/
function optionalFile(root, relPath, issues) {
	let absPath;
	try {
		absPath = resolvePlanPath(root, void 0, relPath);
	} catch (error) {
		issues.push(planIssue("plan-unreadable", "warning", `docs/plans/${relPath}`, messageOf(error)));
		return null;
	}
	return readFileAt(absPath, `docs/plans/${relPath}`, {
		maxBytes: SIDECAR_MAX_BYTES,
		severity: "warning",
		issues
	});
}
/** Read the selected plan plus its read-only sidecars (§7). */
function readPlanDetails(root, slug) {
	const details = {
		slug,
		absPath: "",
		plan: null,
		review: null,
		fast: null,
		ledger: null,
		alignment: {
			preExecution: null,
			planEnd: null
		},
		errors: [],
		warnings: []
	};
	try {
		details.absPath = resolvePlanPath(root, slug);
	} catch (error) {
		details.errors.push(planIssue("plan-unreadable", "error", relPlanPath(slug), messageOf(error)));
		return details;
	}
	details.plan = readFileAt(details.absPath, relPlanPath(slug), {
		maxBytes: PLAN_MAX_BYTES,
		severity: "error",
		issues: details.errors
	});
	if (!details.plan) details.errors.push(planIssue("plan-missing", "error", relPlanPath(slug), "plan.md is missing"));
	details.review = optionalFile(root, `${slug}/tasks/review.md`, details.warnings);
	details.fast = optionalFile(root, `${slug}/plan_fast.md`, details.warnings);
	details.ledger = optionalFile(root, `${slug}/plan_fast_skip_checks.md`, details.warnings);
	details.alignment.preExecution = optionalFile(root, `${slug}/tasks/review-fast.md`, details.warnings);
	details.alignment.planEnd = optionalFile(root, `${slug}/tasks/review-fast-final.md`, details.warnings);
	return details;
}
// src/tui/plan-read.ts
/**
* plan-read.ts — read-only filesystem layer: root resolution + plan scan.
*
* Contract: progress-contract.md §2, §4, §9.3, §10. Reads the workspace plan
* tree exactly like the `dh` tools (plan ACL + `readPlanFile`, `O_NOFOLLOW`),
* performs one frontmatter pass over the candidates, and delegates the selected
* plan's sidecar pass to `readPlanDetails`. No write API is imported or called.
*/
const SCAN_CAP = 200;
/**
* Resolve the plan root from the injected TUI location only (§4.1). No upward
* probing: a session started in a package reports the empty state instead of
* silently showing a different plan tree. `env` only feeds the override warning.
*/
function resolvePlanRoot(locationDirectory, env) {
	const directory = locationDirectory?.trim() ?? "";
	if (directory.length === 0) return {
		root: null,
		issues: []
	};
	const root = path.resolve(directory);
	const issues = [];
	const override = env?.DH_WORKSPACE_ROOT;
	if (typeof override === "string" && override.length > 0 && path.isAbsolute(override)) try {
		if (fs.realpathSync(root) !== fs.realpathSync(override)) issues.push(planIssue("workspace-root-override", "warning", null, `DH_WORKSPACE_ROOT (${override}) differs from the TUI location (${root}); reading the TUI location`));
	} catch {}
	return {
		root,
		issues
	};
}
function emptyScan() {
	return {
		plansDir: null,
		hasPlansDir: false,
		candidates: [],
		index: [],
		indexFile: null,
		scanned: 0,
		truncated: false,
		errors: [],
		warnings: []
	};
}
/** Read the candidate list and the `## Plans` index. Read-only, tolerant (§4.2). */
function readPlanScan(root) {
	if (!root) return emptyScan();
	const plansDir = path.join(root, "docs", "plans");
	const scan = {
		...emptyScan(),
		plansDir
	};
	try {
		assertNoSymlinks(root, plansDir);
		if (!fs.lstatSync(plansDir, { throwIfNoEntry: false })?.isDirectory()) {
			scan.warnings.push(planIssue("no-plans-dir", "warning", "docs/plans", "no `docs/plans` directory at the workspace root"));
			return scan;
		}
		scan.hasPlansDir = true;
	} catch (error) {
		scan.errors.push(planIssue("plans-dir-unreadable", "error", "docs/plans", messageOf(error)));
		return scan;
	}
	let indexRows = [];
	try {
		const indexFile = readFileAt(planIndexFile(root), "docs/plans/index.md", {
			maxBytes: SIDECAR_MAX_BYTES,
			severity: "warning",
			issues: scan.warnings
		});
		scan.indexFile = indexFile;
		if (indexFile) {
			const parsed = parsePlanIndex(indexFile.contents);
			indexRows = parsed.rows;
			scan.warnings.push(...parsed.issues);
		}
		scan.index = indexRows;
	} catch (error) {
		scan.warnings.push(planIssue("index-malformed", "warning", "docs/plans/index.md", messageOf(error)));
	}
	let entries = [];
	try {
		entries = fs.readdirSync(plansDir, { withFileTypes: true });
	} catch (error) {
		scan.errors.push(planIssue("plans-dir-unreadable", "error", "docs/plans", messageOf(error)));
		return scan;
	}
	const dirs = entries.filter((entry) => entry.isDirectory() && !entry.name.startsWith(".")).map((entry) => entry.name).sort();
	if (dirs.length > SCAN_CAP) {
		scan.truncated = true;
		scan.warnings.push(planIssue("scan-truncated", "warning", "docs/plans", `scan capped at ${SCAN_CAP} plan directories`));
	}
	const examined = dirs.slice(0, SCAN_CAP);
	scan.scanned = examined.length;
	const mtimes = /* @__PURE__ */ new Map();
	const indexBySlug = new Map(indexRows.map((row) => [row.slug, row]));
	for (const slug of examined) {
		const built = buildCandidate(root, slug, indexBySlug.get(slug));
		if (!built) continue;
		scan.candidates.push(built.candidate);
		for (const warning of built.warnings) scan.warnings.push(warning);
		if (built.candidate.issue) scan.warnings.push({
			...built.candidate.issue,
			severity: "warning"
		});
		try {
			mtimes.set(slug, fs.lstatSync(resolvePlanPath(root, slug)).mtimeMs);
		} catch {
			mtimes.set(slug, 0);
		}
	}
	const known = new Set(scan.candidates.map((candidate) => candidate.slug));
	for (const row of indexRows) if (!known.has(row.slug)) scan.errors.push(planIssue("index-orphan", "error", "docs/plans/index.md", `index row '${row.slug}' has no plan.md`));
	scan.candidates = sortCandidates(scan.candidates).sort((a, b) => {
		if (a.updatedAt !== b.updatedAt) return a.updatedAt < b.updatedAt ? 1 : -1;
		const delta = (mtimes.get(b.slug) ?? 0) - (mtimes.get(a.slug) ?? 0);
		return delta !== 0 ? delta : a.slug < b.slug ? -1 : 1;
	});
	return scan;
}
// src/tui/plan-render-model.ts
const NO_SELECTION = {
	mode: "none",
	source: "none",
	selectedSlug: null,
	suggestedSlug: null,
	pinnedSlug: null,
	candidates: [],
	scanned: 0,
	truncated: false
};
/** Loading snapshot (§11 S1) used before the first refresh completes. */
function loadingPlanState(activity, sessionID, now) {
	return {
		status: "loading",
		reason: "loading",
		workspaceRoot: null,
		plansDir: null,
		selection: NO_SELECTION,
		plan: null,
		activity,
		sessionID,
		errors: [],
		warnings: [],
		revision: 0,
		refreshedAt: now,
		refresh: {
			mode: "none",
			pending: false,
			durationMs: 0
		}
	};
}
// src/tui/plan-watch.ts
/**
* plan-watch.ts — debounced plan-tree watching with a poll fallback (§9, §9.4).
*
* Trailing debounce 300 ms, max wait 1,000 ms, poll 2,000 ms. Every trigger
* compares a `(mtimeMs, size)` fingerprint so an unchanged tree skips the parse;
* `unsubscribe` closes every watcher and timer and is idempotent.
*/
const DEFAULT_DEBOUNCE_MS = 300;
const DEFAULT_MAX_WAIT_MS = 1e3;
const DEFAULT_POLL_MS = 2e3;
const WATCH_DIR_CAP = 200;
/**
* `(mtimeMs, size)` fingerprint of every markdown file under the plan tree.
* Missing/unreadable paths contribute nothing (the tree may not exist yet).
*/
function fingerprintPlanTree(plansDir) {
	const parts = [];
	let visited = 0;
	const visit = (directory) => {
		if (visited >= WATCH_DIR_CAP) return;
		visited += 1;
		let entries;
		try {
			entries = fs.readdirSync(directory, { withFileTypes: true });
		} catch {
			return;
		}
		entries.sort((left, right) => left.name < right.name ? -1 : left.name > right.name ? 1 : 0);
		for (const entry of entries) {
			const full = path.join(directory, entry.name);
			if (entry.isDirectory()) {
				if (!entry.name.startsWith(".")) visit(full);
				continue;
			}
			if (!entry.isFile() || !entry.name.endsWith(".md")) continue;
			try {
				const stat = fs.lstatSync(full);
				parts.push(`${path.relative(plansDir, full)}:${stat.mtimeMs}:${stat.size}`);
			} catch {}
		}
	};
	visit(plansDir);
	return parts.join("|");
}
/** Directories watched when recursive `fs.watch` is unavailable (bounded). */
function watchedDirectories(plansDir) {
	const dirs = [plansDir];
	let entries = [];
	try {
		entries = fs.readdirSync(plansDir, { withFileTypes: true });
	} catch {
		return dirs;
	}
	for (const entry of entries) {
		if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
		if (dirs.length >= WATCH_DIR_CAP) break;
		const directory = path.join(plansDir, entry.name);
		dirs.push(directory);
		const tasks = path.join(directory, "tasks");
		try {
			if (fs.lstatSync(tasks).isDirectory()) dirs.push(tasks);
		} catch {}
	}
	return dirs;
}
/**
* Create the watcher. `onRefresh` runs synchronously in the timer callback;
* re-entrant triggers coalesce into a single follow-up run (single-flight).
*/
function createPlanWatcher(options) {
	const debounceMs = options.debounceMs ?? DEFAULT_DEBOUNCE_MS;
	const maxWaitMs = options.maxWaitMs ?? DEFAULT_MAX_WAIT_MS;
	const pollMs = options.pollMs ?? DEFAULT_POLL_MS;
	const readFingerprint = options.fingerprint ?? (() => fingerprintPlanTree(options.plansDir));
	const safeFingerprint = () => {
		try {
			return readFingerprint();
		} catch {
			return "";
		}
	};
	const watchers = [];
	let lastFingerprint = safeFingerprint();
	let debounceTimer = null;
	let maxTimer = null;
	let pollTimer = null;
	let pendingKind = "watch";
	let inFlight = false;
	let queued = false;
	let disposed = false;
	function clearTimers() {
		if (debounceTimer !== null) clearTimeout(debounceTimer);
		if (maxTimer !== null) clearTimeout(maxTimer);
		debounceTimer = null;
		maxTimer = null;
	}
	function run(kind) {
		if (disposed) return;
		if (inFlight) {
			queued = true;
			return;
		}
		inFlight = true;
		try {
			const next = safeFingerprint();
			if (kind !== "manual" && next === lastFingerprint) return;
			lastFingerprint = next;
			options.onRefresh(kind);
		} finally {
			inFlight = false;
			if (queued && !disposed) {
				queued = false;
				schedule(pendingKind);
			}
		}
	}
	function fire() {
		if (disposed) return;
		const kind = pendingKind;
		clearTimers();
		run(kind);
	}
	function schedule(kind) {
		if (disposed) return;
		pendingKind = kind;
		if (maxTimer === null) maxTimer = setTimeout(fire, maxWaitMs);
		if (debounceTimer !== null) clearTimeout(debounceTimer);
		debounceTimer = setTimeout(fire, debounceMs);
	}
	function pollTick() {
		if (disposed) return;
		if (safeFingerprint() !== lastFingerprint) schedule("poll");
	}
	function attachWatch() {
		if (options.watch === false) return false;
		try {
			watchers.push(fs.watch(options.plansDir, { recursive: true }, () => schedule("watch")));
			return true;
		} catch {}
		for (const directory of watchedDirectories(options.plansDir)) try {
			watchers.push(fs.watch(directory, () => schedule("watch")));
		} catch {}
		return watchers.length > 0;
	}
	const watching = attachWatch();
	pollTimer = setInterval(pollTick, pollMs);
	return {
		notify() {
			schedule("watch");
		},
		refresh() {
			if (disposed) return;
			clearTimers();
			run("manual");
		},
		mode() {
			return watching ? "watch" : "poll";
		},
		unsubscribe() {
			if (disposed) return;
			disposed = true;
			clearTimers();
			if (pollTimer !== null) {
				clearInterval(pollTimer);
				pollTimer = null;
			}
			for (const watcher of watchers.splice(0)) try {
				watcher.close();
			} catch {}
		}
	};
}
// src/tui/plan-state.ts
/**
* plan-state.ts — public, pure entry of the TUI plan progress data layer.
*
* Contract: progress-contract.md §3, §4.4, §5, §11, §13. `derivePlanState`
* receives the read-layer scan/details and an injected clock; it performs no
* filesystem, process or renderer access, and every thrown parser error is
* converted into a `PlanIssue` so a slot renderer never sees an exception.
*/
function stripRoot(message, root) {
	let value = message;
	for (const prefix of [
		`${root}/`,
		`${root}\\`,
		root
	]) value = value.split(prefix).join("");
	return value;
}
/** Map a thrown parser/derivation error to a scoped issue (§3.3, §5.1). */
function issueFromError(error, file, root) {
	const raw = error instanceof Error ? error.message : String(error);
	const message = root ? stripRoot(raw, root) : raw;
	let code = "plan-unreadable";
	if (message.includes("not a phased plan")) code = "not-a-phased-plan";
	else if (message.includes("invalid status")) code = "invalid-status";
	else if (message.includes("orphan sub-task")) code = "orphan-subtask";
	else if (message.includes("empty Delegated to agent")) code = "empty-delegated-agent";
	else if (message.startsWith("plan frontmatter")) code = "frontmatter-malformed";
	return planIssue(code, "error", file, message);
}
/** Derive one immutable store snapshot from a scan/details pair. */
function derivePlanState(input) {
	const { root, scan, details, pinnedSlug, sessionID, activity, now, previousRevision } = input;
	const selection = selectPlan(scan.candidates, scan.index, pinnedSlug, {
		scanned: scan.scanned,
		truncated: scan.truncated
	});
	const base = {
		status: "empty",
		reason: "empty",
		workspaceRoot: root,
		plansDir: scan.plansDir,
		selection,
		plan: null,
		activity,
		sessionID,
		errors: [...scan.errors],
		warnings: [...input.rootIssues ?? [], ...scan.warnings],
		revision: previousRevision + 1,
		refreshedAt: now,
		refresh: input.refresh ?? {
			mode: "none",
			pending: false,
			durationMs: 0
		}
	};
	if (pinnedSlug !== null && selection.pinnedSlug === null) base.warnings.push(planIssue("pin-stale", "warning", null, `pinned plan '${pinnedSlug}' is no longer selectable`));
	const fail = (status, reason, issues) => ({
		...base,
		status,
		reason,
		plan: null,
		errors: [...base.errors, ...issues]
	});
	if (root === null) {
		const warnings = [...base.warnings, planIssue("no-workspace", "warning", null, "no local workspace directory; plan progress is unavailable")];
		return {
			...fail("empty", "no-workspace", []),
			warnings
		};
	}
	if (scan.errors.some((error) => error.code === "plans-dir-unreadable")) return fail("error", "scan-error", []);
	if (!scan.hasPlansDir) return fail("empty", "no-plans-dir", []);
	if (selection.mode === "none") return {
		...base,
		status: "empty",
		reason: "empty"
	};
	if (selection.mode === "multiple") return {
		...base,
		status: "selector",
		reason: "multiple"
	};
	const selected = scan.candidates.find((candidate) => candidate.slug === selection.selectedSlug) ?? null;
	if (!selected) return fail("error", "plan-error", [planIssue("plan-missing", "error", null, "selected plan is gone")]);
	if (!selected.valid) return fail("error", "plan-error", [selected.issue ?? planIssue("plan-missing", "error", selected.path, "selected plan is invalid")]);
	if (!details || details.slug !== selected.slug || details.plan === null) return fail("error", "plan-error", [...details && details.errors.length > 0 ? details.errors : [], planIssue("plan-missing", "error", selected.path, "plan details could not be read")]);
	try {
		const plan = derivePlanProgress({
			candidate: selected,
			planContents: details.plan.contents,
			details,
			now
		});
		const reason = selection.mode === "pinned" ? "pinned" : selection.source === "index" ? "index" : "ready";
		return {
			...base,
			status: "ready",
			reason,
			plan
		};
	} catch (error) {
		return fail("error", "plan-error", [issueFromError(error, selected.path, root)]);
	}
}
// src/tui/plan-store.ts
/**
* plan-store.ts — the TUI wiring layer: one `PlanState` snapshot in
* `storage.memory`, a debounced plan watcher, and the throttled activity feed
* (progress-contract §3.1, §3.6, §9, §9.4, §10).
*
* Reads plan files in timer callbacks only, never during a slot render.
* Everything it creates (watcher, timers, event subscriptions) is released by
* the idempotent `dispose()`.
*/
const PLAN_STATE_KEY = "dev-harness-skills.plan-progress.state";
const PLAN_UI_KEY = "dev-harness-skills.plan-progress.ui";
function initialActivity(now) {
	return deriveActivity({
		signal: null,
		plan: null,
		sessionID: null,
		now: now()
	});
}
/** Build the TUI store and perform the first (synchronous) refresh. */
function createPlanStore(options) {
	const now = options.now ?? (() => (/* @__PURE__ */ new Date()).toISOString());
	const resolved = resolvePlanRoot(options.locationDirectory, options.env);
	const root = resolved.root;
	const [store, update] = options.storage.memory(PLAN_STATE_KEY, { initial: { state: loadingPlanState(initialActivity(now), null, now()) } });
	const [uiStore, updateUi] = options.storage.memory(PLAN_UI_KEY, { initial: {
		pinnedSlug: null,
		panelCursor: 0,
		collapsedSlugs: []
	} });
	const state = () => store.state;
	const ui = () => uiStore;
	const feed = createActivityFeed({
		current: () => ({
			plan: state().plan,
			selection: state().selection
		}),
		onChange: (activity) => {
			update((draft) => {
				draft.state.activity = activity;
			});
		},
		session: options.session,
		subscribe: options.subscribe,
		now,
		throttleMs: options.throttleMs,
		root
	});
	let watcher = null;
	let disposed = false;
	function refresh(mode = "manual") {
		if (disposed) return;
		const started = Date.now();
		const previous = state();
		const scan = readPlanScan(root);
		const selection = selectPlan(scan.candidates, scan.index, ui().pinnedSlug, {
			scanned: scan.scanned,
			truncated: scan.truncated
		});
		const details = root !== null && selection.selectedSlug ? readPlanDetails(root, selection.selectedSlug) : null;
		const plans = root === null ? [] : scan.candidates.filter((candidate) => candidate.status !== "Completed" && (candidate.status === "In Progress" || candidate.active === true)).map((candidate) => {
			const candidateDetails = readPlanDetails(root, candidate.slug);
			if (!candidateDetails.plan) return null;
			try {
				return derivePlanProgress({
					candidate,
					planContents: candidateDetails.plan.contents,
					details: candidateDetails,
					now: now()
				});
			} catch {
				return null;
			}
		}).filter((plan) => plan !== null).sort((a, b) => a.slug === selection.selectedSlug ? -1 : b.slug === selection.selectedSlug ? 1 : 0);
		const derived = derivePlanState({
			root,
			scan,
			details,
			pinnedSlug: ui().pinnedSlug,
			sessionID: previous.sessionID,
			activity: previous.activity,
			now: now(),
			previousRevision: previous.revision,
			rootIssues: resolved.issues,
			refresh: {
				mode: mode === "manual" ? "none" : mode,
				pending: false,
				durationMs: 0
			}
		});
		const next = {
			...derived,
			plans,
			activity: feed.activity(derived.plan, derived.selection),
			refresh: {
				...derived.refresh,
				durationMs: Date.now() - started
			}
		};
		update((draft) => {
			draft.state = next;
		});
	}
	refresh();
	if (root !== null) watcher = createPlanWatcher({
		plansDir: path.join(root, "docs", "plans"),
		onRefresh: (mode) => refresh(mode),
		watch: options.watch,
		debounceMs: options.debounceMs,
		pollMs: options.pollMs
	});
	return {
		state,
		ui,
		refresh,
		trackSession(sessionID) {
			if (disposed || sessionID === state().sessionID) return;
			const activity = feed.setSession(sessionID);
			update((draft) => {
				draft.state.sessionID = sessionID;
				draft.state.activity = activity;
			});
		},
		pin(slug) {
			if (disposed) return;
			updateUi((draft) => {
				draft.pinnedSlug = slug;
				draft.panelCursor = 0;
			});
			refresh("manual");
		},
		setCursor(cursor) {
			if (disposed) return;
			updateUi((draft) => {
				draft.panelCursor = Math.max(0, Math.floor(cursor));
			});
		},
		toggleCollapsed(slug) {
			if (disposed) return;
			updateUi((draft) => {
				draft.collapsedSlugs = draft.collapsedSlugs.includes(slug) ? draft.collapsedSlugs.filter((candidate) => candidate !== slug) : [...draft.collapsedSlugs, slug];
			});
		},
		dispose() {
			if (disposed) return;
			disposed = true;
			watcher?.unsubscribe();
			watcher = null;
			feed.dispose();
		}
	};
}
// src/tui/index.tsx
/**
* TUI part of dev-harness-skills (`package.json` `exports["./tui"]`).
*
* Read-only plan progress for the OpenCode V2 TUI:
* - `sidebar.content`: compact card (3.1) fed by one `PlanState` snapshot;
* - `session.panel` (`dev-harness-skills.plan`): full panel (3.2), opened by
*   the `/plan-progress` slash/palette command (3.3);
* - a debounced watcher on the workspace `docs/plans` and a throttled,
*   allowlisted activity subscription, both released by the returned cleanup.
*
* No server part, tool, or write path is touched (progress-contract §10).
*/
var tui_default = Plugin.define({
	id: TUI_PLUGIN_ID,
	setup(context) {
		const store = createPlanStore({
			storage: context.storage,
			locationDirectory: context.location?.directory,
			env: typeof process === "undefined" ? void 0 : process.env,
			session: {
				status: (sessionID) => context.data.session.status(sessionID),
				agent: (sessionID) => context.data.session.get(sessionID)?.agent ?? null
			},
			subscribe: (type, handler) => context.data.on(type, (event) => {
				const payload = toActivityPayload(event);
				if (payload) handler(payload);
			})
		});
		const plans = () => {
			const state = store.state();
			if (state.plans !== void 0 && state.plans.length > 0) return state.plans;
			return state.plan === null ? [] : [state.plan];
		};
		const removeSidebar = context.ui.slot({
			append: "sidebar.content",
			render: ({ sessionID }) => /* @__PURE__ */ jsx(SidebarPlan, {
				state: store.state,
				plans,
				theme: context.theme,
				width: () => sidebarWidth(context.renderer.width),
				sessionID,
				onSession: store.trackSession,
				collapsed: () => store.ui().collapsedSlugs,
				onToggle: store.toggleCollapsed,
				onOpen: (plan) => {
					queueMicrotask(() => {
						context.ui.dialog.show(() => /* @__PURE__ */ jsx(PlanFileModal, {
							path: plan.absPath,
							title: plan.title,
							theme: context.theme,
							renderer: context.renderer,
							keymap: context.keymap
						}), () => {});
						context.ui.dialog.set({
							size: "xlarge",
							centered: true
						});
					});
				}
			})
		});
		const removePanel = context.ui.slot({
			append: "session.panel",
			render: (panel) => /* @__PURE__ */ jsx(PlanPanel, {
				panel,
				theme: context.theme,
				state: store.state,
				height: () => {
					const screen = context.renderer.height;
					return panel.presentation === "fullscreen" ? screen : Math.max(10, Math.floor(screen * .7));
				},
				cursor: () => store.ui().panelCursor,
				displayPath: () => {
					const plansDir = store.state().plansDir;
					return plansDir === null ? null : context.ui.format.path(plansDir);
				},
				keymap: context.keymap,
				refresh: () => store.refresh("manual"),
				setCursor: store.setCursor,
				pin: store.pin,
				onSession: store.trackSession
			})
		});
		context.keymap.layer(() => ({ commands: [{
			id: TUI_PLAN_COMMAND,
			title: "Plan progress",
			description: "Open the dev-harness plan progress panel",
			group: "Plan progress",
			palette: true,
			slash: { name: "plan-progress" },
			run: () => {
				context.ui.panel.open(TUI_PLAN_PANEL);
			}
		}] }));
		return () => {
			removeSidebar();
			removePanel();
			store.dispose();
		};
	}
});
export { tui_default as default };
