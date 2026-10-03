import {
	DataTexture,
	LinearFilter,
	Mesh,
	type MeshPhysicalMaterial,
	type MeshStandardMaterial,
	type Object3D,
	RepeatWrapping,
} from "three";

const GRAIN_TEXELS = 256;
const GRAIN_REPEAT = 1.0;
const GRAIN_SHADES = [225, 255];
const ALUMINIUM_ROUGHNESS = 0.46;
const ALUMINIUM_BUMP = 0.03;
const BEZEL_SHINE = 0.2;

const paintGrain = () => {
	const [darkest, lightest] = GRAIN_SHADES;
	const shades = new Uint8Array(GRAIN_TEXELS * GRAIN_TEXELS * 4);

	for (let index = 0; index < shades.length; index += 4) {
		const shade = darkest + Math.random() * (lightest - darkest);
		shades.set([shade, shade, shade, 255], index);
	}

	const grain = new DataTexture(shades, GRAIN_TEXELS, GRAIN_TEXELS);
	grain.wrapS = grain.wrapT = RepeatWrapping;
	grain.magFilter = LinearFilter;
	grain.repeat.set(GRAIN_REPEAT, GRAIN_REPEAT * 1.67);
	grain.needsUpdate = true;
	return grain;
};

const anodize = (aluminium: MeshStandardMaterial) => {
	const grain = paintGrain();
	aluminium.roughness = ALUMINIUM_ROUGHNESS;
	aluminium.roughnessMap = grain;
	aluminium.bumpMap = grain;
	aluminium.bumpScale = ALUMINIUM_BUMP;
	aluminium.needsUpdate = true;
};

const dimBezel = (bezel: MeshPhysicalMaterial) => {
	bezel.clearcoat = BEZEL_SHINE;
	bezel.specularIntensity = BEZEL_SHINE;
};

export const refineFinishes = (scene: Object3D) => {
	scene.traverse((part) => {
		if (!(part instanceof Mesh)) return;
		if (part.material.name === "iPod Body") anodize(part.material);
		if (part.material.name === "Screen Bezel") dimBezel(part.material);
	});
};
