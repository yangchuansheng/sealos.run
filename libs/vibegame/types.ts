export const VIBEGAME_CATEGORIES = ['动作', '益智', '肉鸽', '策略', '模拟', '3D', '整活', '其他'] as const;

export type VibegameCategory = (typeof VIBEGAME_CATEGORIES)[number];

export type VibegameMediaSlide =
	| { type: 'video'; src: string; poster: string; caption: string; duration?: string }
	| { type: 'image'; src: string; caption: string };

export type VibegameControl = { keys: string; action: string };
export type VibegameHighlight = { title: string; detail: string };

export type VibegamePublicGame = {
	id: string;
	name: string;
	subtitle: string;
	summary: string;
	url: string;
	coverUrl: string;
	gallery: VibegameMediaSlide[];
	author: string;
	authorRole: string;
	category: VibegameCategory;
	tags: string[];
	aiTools: string[];
	controlsHint: string;
	controls: VibegameControl[];
	aboutParagraphs: string[];
	highlights: VibegameHighlight[];
	creatorNote: string;
	platforms: string[];
	awardBadge: string;
	socialLinks: string[];
	sortWeight: number;
	listedAt: string;
};

export type RankedVibegameGame = VibegamePublicGame & {
	votes: number;
	playtests: number;
	heatScore: number;
	popularityRank: number;
};

export type VibegameCatalog = { version: 1; games: VibegamePublicGame[] };

export type VibegameVoteResult = {
	gameId: string;
	voted: boolean;
	votes: number;
	playtests: number;
	heatScore: number;
	popularityRank: number;
	remainingVotes: number;
};

export type VibegamePlaytestResult = {
	gameId: string;
	counted: boolean;
	alreadyCounted: boolean;
	playtests: number;
	heatScore: number;
	popularityRank: number;
};
