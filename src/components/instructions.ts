export type Page = {
	title: string;
	lines: string[];
	isTest?: boolean;
};

export const basslet = [
	"Basslet is a wristband that pulses to music.",
	"Plug it in like headphones and rest a fingertip on it.",
];

export const instructions: Page[] = [
	{
		title: "How To",
		lines: [
			"Guess songs by touch.",
			"No sound, only buzz.",
			"6 rounds.",
		],
	},
	{
		title: "Basslet",
		lines: basslet,
	},
	{
		title: "Setup",
		lines: [
			"1. Connect the Basslet",
			"2. Set volume to max",
			"3. Test it next",
		],
	},
	{
		title: "Test",
		lines: ["Press ▶︎ on the wheel.", "Feel a buzz?", "You're ready."],
		isTest: true,
	},
	{
		title: "Rules",
		lines: [
			"▶︎ plays the pattern.",
			"Pausing rewinds it.",
			"Answers are final.",
			"Correct = 1 point.",
		],
	},
];
