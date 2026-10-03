export type Page = {
	title: string;
	lines: string[];
	isTest?: boolean;
};

export const instructions: Page[] = [
	{
		title: "How To",
		lines: [
			"Feel a song through the Basslet.",
			"Pick the right title.",
			"6 rounds.",
		],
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
