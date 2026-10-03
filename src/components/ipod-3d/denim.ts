import {
	CanvasTexture,
	MathUtils,
	NoColorSpace,
	RepeatWrapping,
	SRGBColorSpace,
} from "three";

const TILE_PX = 1024;
const WARP_PX = 8;
const WEFT_PX = 11;
const COLUMNS = TILE_PX / WARP_PX;
const ROWS = Math.round(TILE_PX / WEFT_PX / 4) * 4;
const ROW_PX = TILE_PX / ROWS;
const FLOAT_ROWS = 3;
const GROOVE = [22, 26, 34];
const INDIGO = [58, 68, 84];
const FUZZ = [168, 174, 182];

const makeNoise = (columns: number, rows: number) => {
	const grid = Array.from({ length: columns * rows }, () => Math.random());
	const at = (column: number, row: number) =>
		grid[(row % rows) * columns + (column % columns)];
	return (x: number, y: number) => {
		const gx = (x / TILE_PX) * columns;
		const gy = (y / TILE_PX) * rows;
		const column = Math.floor(gx);
		const row = Math.floor(gy);
		const sx = MathUtils.smoothstep(gx - column, 0, 1);
		const sy = MathUtils.smoothstep(gy - row, 0, 1);
		const top = MathUtils.lerp(at(column, row), at(column + 1, row), sx);
		const bottom = MathUtils.lerp(
			at(column, row + 1),
			at(column + 1, row + 1),
			sx,
		);
		return MathUtils.lerp(top, bottom, sy);
	};
};

const bulge = (along: number, sharpness: number) =>
	Math.sin(along * Math.PI) ** sharpness;

const mix = (from: number[], to: number[], amount: number) =>
	from.map((channel, index) => MathUtils.lerp(channel, to[index], amount));

const weave = () => {
	const floatTones = Array.from({ length: COLUMNS * ROWS }, () =>
		Math.random(),
	);
	const fade = makeNoise(5, 5);
	const slubs = makeNoise(COLUMNS, 48);
	const fibers = makeNoise(340, 340);
	const colors = new ImageData(TILE_PX, TILE_PX);
	const heights = new ImageData(TILE_PX, TILE_PX);

	for (let y = 0; y < TILE_PX; y++) {
		for (let x = 0; x < TILE_PX; x++) {
			const column = Math.floor(x / WARP_PX);
			const row = Math.floor(y / ROW_PX);
			const across = (x % WARP_PX) / WARP_PX;
			const step = (((row - column) % 4) + 4) % 4;
			const index = (y * TILE_PX + x) * 4;

			let color = GROOVE;
			let height = 0;
			if (step < FLOAT_ROWS) {
				const along = (step + (y % ROW_PX) / ROW_PX) / FLOAT_ROWS;
				const start = (row - step + ROWS) % ROWS;
				const lift = bulge(across, 0.6) * bulge(along, 1);
				const twist = bulge((across * 2 + along * 3) % 1, 3);
				const fuzz =
					floatTones[start * COLUMNS + column] ** 2 * 0.75 +
					slubs(x, y) ** 3 * 0.3 +
					(fibers(x, y) - 0.5) * 0.7 +
					twist * 0.15 +
					MathUtils.randFloat(-0.2, 0.2);
				const thread = mix(INDIGO, FUZZ, MathUtils.clamp(fuzz, 0, 1));
				color = mix(GROOVE, thread, 0.35 + 0.65 * lift);
				height = lift;
			}

			const shade = 0.96 + 0.12 * fade(x, y);
			color.forEach((channel, offset) => {
				colors.data[index + offset] = MathUtils.clamp(channel * shade, 0, 255);
				heights.data[index + offset] = height * 255;
			});
			colors.data[index + 3] = 255;
			heights.data[index + 3] = 255;
		}
	}
	return { colors, heights };
};

const toTexture = (image: ImageData, repeat: number) => {
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = TILE_PX;
	canvas.getContext("2d")!.putImageData(image, 0, 0);
	const texture = new CanvasTexture(canvas);
	texture.wrapS = texture.wrapT = RepeatWrapping;
	texture.repeat.set(repeat, repeat);
	texture.anisotropy = 8;
	return texture;
};

export const makeDenim = (repeat: number) => {
	const { colors, heights } = weave();
	const map = toTexture(colors, repeat);
	map.colorSpace = SRGBColorSpace;
	const bumpMap = toTexture(heights, repeat);
	bumpMap.colorSpace = NoColorSpace;
	return { map, bumpMap };
};
