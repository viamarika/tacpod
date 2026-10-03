import {
	type Box3,
	CatmullRomCurve3,
	CubicBezierCurve3,
	CurvePath,
	MathUtils,
	Vector3,
} from "three";

export const THICKNESS = 0.0011;
export const FIRST_LOOSE_LINK = 6;

const TABLE_Z = -0.0105;
const LINKS = 90;
const LEAD_LINKS = 8;
const TRAIL = 0.15;
const SPREAD = 0.05;
const HOLD = 0.03;
const REACH = 0.06;
const DRIFT = 0.09;
const RISE = 0.035;
const ARC_WIDTH = 0.045;
const ARC_HEIGHT = 0.03;

export type Surroundings = {
	heading: Vector3;
	body: Box3;
};

const layOnTable = (point: Vector3) => point.setZ(TABLE_Z + THICKNESS);

export const liftOf = (start: Vector3, heading: Vector3) => {
	const lift = start.clone().addScaledVector(heading, 0.006);
	return lift.setZ(Math.max(lift.z, TABLE_Z + THICKNESS));
};

export const landingOf = (start: Vector3, heading: Vector3) =>
	layOnTable(start.clone().addScaledVector(heading, 0.016));

export const layCord = (landing: Vector3, { heading, body }: Surroundings) => {
	const flat = heading.clone().setZ(0).normalize();
	const { min, max } = body;
	const side = layOnTable(
		new Vector3(max.x + ARC_WIDTH, landing.y + ARC_HEIGHT - RISE, 0),
	);
	const path = new CurvePath<Vector3>();
	path.add(
		new CubicBezierCurve3(
			landing.clone(),
			landing.clone().addScaledVector(flat, RISE),
			side.clone().setY(side.y + RISE),
			side,
		),
	);
	path.add(
		new CatmullRomCurve3(
			[
				side,
				new Vector3(max.x + ARC_WIDTH + 0.005, (min.y + max.y) / 2, 0),
				new Vector3(max.x + ARC_WIDTH - 0.01, min.y - 0.03, 0),
				new Vector3(max.x + ARC_WIDTH + 0.03, min.y - 0.25, 0),
			].map(layOnTable),
			false,
			"centripetal",
		),
	);
	return path.getSpacedPoints(LINKS);
};

export const restingOffsets = () =>
	Array.from({ length: LINKS + 1 }, () => new Vector3());

const distancesAlong = (links: Vector3[]) => {
	let travelled = 0;
	return links.map((link, index) => {
		if (index > 0) travelled += link.distanceTo(links[index - 1]);
		return travelled;
	});
};

export const easePull = (from: Vector3, to: Vector3) => {
	const pull = to.clone().sub(from).setZ(0);
	const length = pull.length();
	if (length === 0) return pull;
	return pull.setLength(REACH * Math.tanh(length / REACH));
};

export const bendCord = (
	base: Vector3[],
	offsets: Vector3[],
	held: number,
	pull: Vector3,
) => {
	const along = distancesAlong(base);
	const total = along[along.length - 1];
	return offsets.map((offset, index) => {
		const gap = (along[index] - along[held]) / SPREAD;
		const hold =
			MathUtils.smoothstep(along[index], 0, HOLD) *
			MathUtils.smoothstep(total - along[index], 0, HOLD);
		const weight = Math.exp(-(gap * gap) / 2) * hold;
		return offset.clone().addScaledVector(pull, weight).clampLength(0, DRIFT);
	});
};

const stiffen = (links: Vector3[], heading: Vector3) => {
	const flat = heading.clone().setZ(0).normalize();
	let reach = 0;
	for (let index = 1; index <= LEAD_LINKS; index++) {
		reach += links[index].distanceTo(links[index - 1]);
		const straight = links[0].clone().addScaledVector(flat, reach);
		links[index].lerp(straight, (1 - index / (LEAD_LINKS + 1)) ** 2);
	}
};

const trailWeights = (base: Vector3[]) => {
	const along = distancesAlong(base);
	const total = along[along.length - 1];
	return along.map(
		(travelled) =>
			Math.exp(-((travelled / TRAIL) ** 2) / 2) *
			MathUtils.smoothstep(total - travelled, 0, HOLD),
	);
};

export const shapeCord = (
	base: Vector3[],
	offsets: Vector3[],
	landing: Vector3,
	heading: Vector3,
) => {
	const shift = landing.clone().sub(base[0]);
	const weights = trailWeights(base);
	const links = base.map((point, index) =>
		point.clone().add(offsets[index]).addScaledVector(shift, weights[index]),
	);
	stiffen(links, heading);
	return links;
};
