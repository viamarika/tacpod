import {
	CanvasTexture,
	MathUtils,
	NoColorSpace,
	SRGBColorSpace,
	type Texture,
} from "three";

type Point = [number, number];

type Outline = Point[];

type Glyph = {
	width: number;
	outlines: Outline[];
};

type Stitch = {
	from: Point;
	to: Point;
	tone: number;
};

type Seams = {
	border: Stitch[];
	fill: Stitch[];
};

type Thread = {
	light: number[];
	dark: number[];
};

type Layer = "rim" | "band" | "fill" | "satin";

const CAP = 100;
const RIM = 16;
const BAND = 12;
const PAD = 10;
const EDGE = RIM + PAD;
const SATIN = 3;
const PX_PER_UNIT = 4;
const STITCH_GAP = 2.6;
const STITCH_WOBBLE = 0.12;
const FILL_RUN: Point = [14, 30];
const FILL_TILT = 0.5;
const THREAD_RELIEF = 0.5;
const STRANDS = [
	{ shade: 0, spread: 0.3, width: 1.15 },
	{ shade: 0.45, spread: 0.35, width: 0.75 },
	{ shade: 0.8, spread: 0.2, width: 0.3 },
];

const glyphs: Record<string, Glyph> = {
	t: {
		width: 80,
		outlines: [
			[
				[0, 0],
				[80, 0],
				[80, 32],
				[70, 32],
				[66, 22],
				[52, 22],
				[52, 88],
				[60, 88],
				[60, 100],
				[20, 100],
				[20, 88],
				[28, 88],
				[28, 22],
				[14, 22],
				[10, 32],
				[0, 32],
			],
		],
	},
	a: {
		width: 92,
		outlines: [
			[
				[28, 0],
				[64, 0],
				[88, 88],
				[92, 88],
				[92, 100],
				[58, 100],
				[58, 88],
				[61, 88],
				[58, 76],
				[34, 76],
				[31, 88],
				[34, 88],
				[34, 100],
				[0, 100],
				[0, 88],
				[4, 88],
			],
			[
				[44, 24],
				[48, 24],
				[55, 56],
				[37, 56],
			],
		],
	},
	c: {
		width: 80,
		outlines: [
			[
				[16, 0],
				[64, 0],
				[80, 16],
				[80, 36],
				[56, 36],
				[56, 24],
				[24, 24],
				[24, 76],
				[56, 76],
				[56, 64],
				[80, 64],
				[80, 84],
				[64, 100],
				[16, 100],
				[0, 84],
				[0, 16],
			],
		],
	},
	p: {
		width: 80,
		outlines: [
			[
				[0, 0],
				[62, 0],
				[80, 18],
				[80, 48],
				[62, 66],
				[30, 66],
				[30, 88],
				[38, 88],
				[38, 100],
				[0, 100],
				[0, 88],
				[6, 88],
				[6, 12],
				[0, 12],
			],
			[
				[30, 20],
				[54, 20],
				[54, 46],
				[30, 46],
			],
		],
	},
	o: {
		width: 76,
		outlines: [
			[
				[16, 0],
				[60, 0],
				[76, 16],
				[76, 84],
				[60, 100],
				[16, 100],
				[0, 84],
				[0, 16],
			],
			[
				[22, 22],
				[54, 22],
				[54, 78],
				[22, 78],
			],
		],
	},
	d: {
		width: 80,
		outlines: [
			[
				[0, 0],
				[60, 0],
				[80, 20],
				[80, 80],
				[60, 100],
				[0, 100],
				[0, 88],
				[6, 88],
				[6, 12],
				[0, 12],
			],
			[
				[30, 22],
				[54, 22],
				[54, 78],
				[30, 78],
			],
		],
	},
};

const rgb = (color: number[]) => `rgb(${color.join(" ")})`;

const grey = (light: number, dark: number): Thread => ({
	light: [light, light, light],
	dark: [dark, dark, dark],
});

const along = ([x, y]: Point, [dx, dy]: Point, distance: number): Point => [
	x + dx * distance,
	y + dy * distance,
];

const normalAngle = ([ax, ay]: Point, [bx, by]: Point) =>
	Math.atan2(bx - ax, ay - by);

const stitchAcross = (center: Point, angle: number): Stitch => {
	const turn = angle + MathUtils.randFloatSpread(STITCH_WOBBLE);
	const normal: Point = [Math.cos(turn), Math.sin(turn)];
	return {
		from: along(center, normal, -RIM),
		to: along(center, normal, RIM),
		tone: Math.random(),
	};
};

const stitchCorner = (corner: Point, from: number, to: number) => {
	const turn = Math.atan2(Math.sin(to - from), Math.cos(to - from));
	const count = Math.ceil((Math.abs(turn) * RIM) / STITCH_GAP);
	return Array.from({ length: count }, (_, step) =>
		stitchAcross(corner, from + (turn * step) / count),
	);
};

const stitchEdge = (start: Point, end: Point) => {
	const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
	const direction: Point = [
		(end[0] - start[0]) / length,
		(end[1] - start[1]) / length,
	];
	const angle = normalAngle(start, end);
	const count = Math.max(1, Math.round(length / STITCH_GAP));
	return Array.from({ length: count }, (_, step) =>
		stitchAcross(along(start, direction, (length * step) / count), angle),
	);
};

const stitchBorder = ({ outlines }: Glyph) =>
	outlines.flatMap((outline) =>
		outline.flatMap((point, index) => {
			const previous = outline[(index || outline.length) - 1];
			const next = outline[(index + 1) % outline.length];
			return [
				...stitchCorner(
					point,
					normalAngle(previous, point),
					normalAngle(point, next),
				),
				...stitchEdge(point, next),
			];
		}),
	);

const stitchFill = (glyph: Glyph) => {
	const tilt = MathUtils.randFloatSpread(FILL_TILT);
	const across: Point = [Math.cos(tilt), Math.sin(tilt)];
	const down: Point = [-across[1], across[0]];
	const center: Point = [glyph.width / 2, CAP / 2];
	const reach = Math.hypot(glyph.width, CAP) / 2 + RIM;
	const stitches: Stitch[] = [];
	for (let row = -reach; row < reach; row += STITCH_GAP) {
		const rowStart = along(along(center, down, row), across, -reach);
		let distance = -MathUtils.randFloat(...FILL_RUN);
		while (distance < reach * 2) {
			const run = MathUtils.randFloat(...FILL_RUN);
			stitches.push({
				from: along(rowStart, across, distance),
				to: along(rowStart, across, distance + run),
				tone: Math.random(),
			});
			distance += run;
		}
	}
	return stitches;
};

const sew = (
	context: CanvasRenderingContext2D,
	stitches: Stitch[],
	{ light, dark }: Thread,
) => {
	context.lineCap = "round";
	for (const { from, to, tone } of stitches) {
		for (const { shade, spread, width } of STRANDS) {
			context.strokeStyle = rgb(
				dark.map((channel, index) =>
					MathUtils.lerp(channel, light[index], shade + spread * tone),
				),
			);
			context.lineWidth = STITCH_GAP * width;
			context.beginPath();
			context.moveTo(...from);
			context.lineTo(...to);
			context.stroke();
		}
	}
};

const traceGlyph = (context: CanvasRenderingContext2D, { outlines }: Glyph) => {
	context.beginPath();
	for (const outline of outlines) {
		const [first, ...rest] = outline;
		context.moveTo(...first);
		for (const point of rest) context.lineTo(...point);
		context.closePath();
	}
};

const shapes: Record<Layer, (context: CanvasRenderingContext2D) => void> = {
	rim: (context) => {
		context.lineJoin = "round";
		context.lineWidth = RIM * 2;
		context.stroke();
	},
	band: (context) => {
		context.lineJoin = "miter";
		context.lineWidth = BAND * 2;
		context.stroke();
	},
	fill: (context) => context.fill("evenodd"),
	satin: (context) => {
		context.lineWidth = SATIN * 2;
		context.stroke();
	},
};

const LAYERS = Object.keys(shapes) as Layer[];

const shapeLayer = (
	context: CanvasRenderingContext2D,
	glyph: Glyph,
	layer: Layer,
) => {
	traceGlyph(context, glyph);
	shapes[layer](context);
};

const paintLayers = (
	context: CanvasRenderingContext2D,
	glyph: Glyph,
	paint: string,
) => {
	context.fillStyle = context.strokeStyle = paint;
	for (const layer of LAYERS) shapeLayer(context, glyph, layer);
};

const makeCanvas = (glyph: Glyph) => {
	const canvas = document.createElement("canvas");
	canvas.width = (glyph.width + EDGE * 2) * PX_PER_UNIT;
	canvas.height = (CAP + EDGE * 2) * PX_PER_UNIT;
	const context = canvas.getContext("2d")!;
	context.scale(PX_PER_UNIT, PX_PER_UNIT);
	context.translate(EDGE, EDGE);
	return { canvas, context };
};

const sewLayer = (
	glyph: Glyph,
	layer: Layer,
	stitches: Stitch[],
	thread: Thread,
) => {
	const { canvas, context } = makeCanvas(glyph);
	context.fillStyle = rgb(thread.dark);
	context.fillRect(-EDGE, -EDGE, glyph.width + EDGE * 2, CAP + EDGE * 2);
	sew(context, stitches, thread);
	context.globalCompositeOperation = "destination-in";
	shapeLayer(context, glyph, layer);
	return canvas;
};

const sewLayers = (
	context: CanvasRenderingContext2D,
	glyph: Glyph,
	seams: Seams,
	threads: Record<Layer, Thread>,
) => {
	context.save();
	context.resetTransform();
	for (const layer of LAYERS) {
		const stitches = layer === "fill" ? seams.fill : seams.border;
		context.drawImage(sewLayer(glyph, layer, stitches, threads[layer]), 0, 0);
	}
	context.restore();
};

const castShadow = (context: CanvasRenderingContext2D, glyph: Glyph) => {
	context.save();
	context.translate(2, 3);
	context.filter = `blur(${PX_PER_UNIT * 3}px)`;
	paintLayers(context, glyph, "rgba(0, 0, 0, 0.6)");
	context.restore();
};

const paintColors = (glyph: Glyph, seams: Seams) => {
	const { canvas, context } = makeCanvas(glyph);
	castShadow(context, glyph);
	sewLayers(context, glyph, seams, {
		rim: { light: [150, 22, 82], dark: [84, 8, 44] },
		band: { light: [232, 44, 132], dark: [176, 14, 88] },
		fill: { light: [244, 245, 247], dark: [206, 212, 220] },
		satin: { light: [255, 255, 255], dark: [222, 226, 232] },
	});
	return canvas;
};

const paintHeights = (glyph: Glyph, seams: Seams) => {
	const { canvas, context } = makeCanvas(glyph);
	context.fillStyle = "black";
	context.fillRect(-EDGE, -EDGE, glyph.width + EDGE * 2, CAP + EDGE * 2);
	context.filter = `blur(${PX_PER_UNIT}px)`;
	sewLayers(context, glyph, seams, {
		rim: grey(144, 144),
		band: grey(112, 112),
		fill: grey(160, 160),
		satin: grey(255, 255),
	});
	context.filter = "none";
	context.globalAlpha = THREAD_RELIEF;
	sewLayers(context, glyph, seams, {
		rim: grey(176, 64),
		band: grey(160, 48),
		fill: grey(208, 80),
		satin: grey(255, 160),
	});
	return canvas;
};

const toTexture = (
	canvas: HTMLCanvasElement,
	colorSpace: Texture["colorSpace"],
) => {
	const texture = new CanvasTexture(canvas);
	texture.colorSpace = colorSpace;
	texture.anisotropy = 8;
	return texture;
};

export const PATCH_CAP = CAP + EDGE * 2;
export const PATCH_PAD = PAD;

export const makePatch = (letter: string) => {
	const glyph = glyphs[letter];
	const seams = { border: stitchBorder(glyph), fill: stitchFill(glyph) };
	return {
		width: glyph.width + EDGE * 2,
		map: toTexture(paintColors(glyph, seams), SRGBColorSpace),
		bumpMap: toTexture(paintHeights(glyph, seams), NoColorSpace),
	};
};
