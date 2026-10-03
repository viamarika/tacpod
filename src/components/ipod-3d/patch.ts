import {
	CanvasTexture,
	MathUtils,
	NoColorSpace,
	SRGBColorSpace,
	type Texture,
} from "three";

type Outline = number[][];

type Glyph = {
	width: number;
	outlines: Outline[];
};

const CAP = 100;
const RIM = 16;
const BAND = 12;
const PAD = 10;
const EDGE = RIM + PAD;
const SATIN = 3;
const PX_PER_UNIT = 4;
const TILE_PX = 64;
const WEAVE_SCALE = 0.5;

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

const twill = (
	light: number[],
	dark: number[],
	rising: boolean,
	pitch: number,
) => {
	const image = new ImageData(TILE_PX, TILE_PX);
	for (let y = 0; y < TILE_PX; y++) {
		for (let x = 0; x < TILE_PX; x++) {
			const diagonal = (((rising ? x + y : x - y) % pitch) + pitch) % pitch;
			const ridge = Math.sin((diagonal / pitch) * Math.PI) ** 2;
			const amount = MathUtils.clamp(
				ridge * 0.8 + MathUtils.randFloat(-0.25, 0.25),
				0,
				1,
			);
			const index = (y * TILE_PX + x) * 4;
			dark.forEach((channel, offset) => {
				image.data[index + offset] = MathUtils.lerp(
					channel,
					light[offset],
					amount,
				);
			});
			image.data[index + 3] = 255;
		}
	}
	return image;
};

const patternOf = (context: CanvasRenderingContext2D, image: ImageData) => {
	const tile = document.createElement("canvas");
	tile.width = tile.height = TILE_PX;
	tile.getContext("2d")!.putImageData(image, 0, 0);
	const pattern = context.createPattern(tile, "repeat")!;
	pattern.setTransform(new DOMMatrix().scale(WEAVE_SCALE));
	return pattern;
};

const traceGlyph = (context: CanvasRenderingContext2D, { outlines }: Glyph) => {
	context.beginPath();
	for (const outline of outlines) {
		outline.forEach(([x, y], index) =>
			index ? context.lineTo(x, y) : context.moveTo(x, y),
		);
		context.closePath();
	}
};

const paintLayers = (
	context: CanvasRenderingContext2D,
	glyph: Glyph,
	paints: {
		rim: string | CanvasPattern;
		band: string | CanvasPattern;
		fill: string | CanvasPattern;
		satin: string | CanvasPattern;
	},
) => {
	traceGlyph(context, glyph);
	context.lineJoin = "round";
	context.lineWidth = RIM * 2;
	context.strokeStyle = paints.rim;
	context.stroke();
	context.lineJoin = "miter";
	context.lineWidth = BAND * 2;
	context.strokeStyle = paints.band;
	context.stroke();
	context.fillStyle = paints.fill;
	context.fill("evenodd");
	context.lineWidth = SATIN * 2;
	context.strokeStyle = paints.satin;
	context.stroke();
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

const castShadow = (context: CanvasRenderingContext2D, glyph: Glyph) => {
	context.save();
	context.translate(2, 3);
	context.filter = `blur(${PX_PER_UNIT * 3}px)`;
	const shade = "rgba(0, 0, 0, 0.6)";
	paintLayers(context, glyph, {
		rim: shade,
		band: shade,
		fill: shade,
		satin: shade,
	});
	context.restore();
};

const paintColors = (glyph: Glyph) => {
	const { canvas, context } = makeCanvas(glyph);
	castShadow(context, glyph);
	paintLayers(context, glyph, {
		rim: patternOf(context, twill([150, 22, 82], [84, 8, 44], false, 3)),
		band: patternOf(context, twill([232, 44, 132], [176, 14, 88], true, 6)),
		fill: patternOf(context, twill([244, 245, 247], [206, 212, 220], false, 5)),
		satin: patternOf(context, twill([255, 255, 255], [222, 226, 232], true, 3)),
	});
	return canvas;
};

const paintHeights = (glyph: Glyph) => {
	const { canvas, context } = makeCanvas(glyph);
	context.fillStyle = "black";
	context.fillRect(-EDGE, -EDGE, glyph.width + EDGE * 2, CAP + EDGE * 2);
	context.filter = `blur(${PX_PER_UNIT}px)`;
	paintLayers(context, glyph, {
		rim: "#909090",
		band: "#707070",
		fill: "#a0a0a0",
		satin: "#ffffff",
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
	return {
		width: glyph.width + EDGE * 2,
		map: toTexture(paintColors(glyph), SRGBColorSpace),
		bumpMap: toTexture(paintHeights(glyph), NoColorSpace),
	};
};
