import { MathUtils } from "three";

type Step = {
	start: number;
	seconds: number;
};

export const INTRO = {
	ipod: { start: 0.1, seconds: 0.7 },
	plug: { start: 0.9, seconds: 0.55 },
	screen: { start: 1.5, seconds: 0.4 },
	letters: { start: 1.6, seconds: 0.4 },
};

export const LETTER_STAGGER = 0.08;
export const INTRO_SECONDS = 2.5;

const MAX_STEP = 1 / 30;
const BACK = 1.7;

const prefersStill = matchMedia("(prefers-reduced-motion: reduce)").matches;

export const intro = $state({ elapsed: prefersStill ? INTRO_SECONDS : 0 });

export const isIntroOver = () => intro.elapsed >= INTRO_SECONDS;

export const advanceIntro = (delta: number) => {
	intro.elapsed = Math.min(INTRO_SECONDS, intro.elapsed + Math.min(delta, MAX_STEP));
};

export const progressOf = ({ start, seconds }: Step, delay = 0) =>
	MathUtils.clamp((intro.elapsed - start - delay) / seconds, 0, 1);

export const easeOut = (progress: number) => 1 - (1 - progress) ** 3;

export const easeOutBack = (progress: number) =>
	1 + (BACK + 1) * (progress - 1) ** 3 + BACK * (progress - 1) ** 2;
