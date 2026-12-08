export interface TopicActionLink {
	label: string;
	href: string;
	external?: boolean;
	trackEvent?: 'cta_click' | 'template_click';
	trackLabel?: string;
	templateSlug?: string;
}

export interface TopicArchitectureNode {
	step: '01' | '02' | '03';
	title: string;
	detail: string;
}

export interface TopicArchitectureConfig {
	sourceLabel: string;
	sourceHint?: string;
	workspaceTitle: string;
	workspaceBadge?: string;
	nodes: readonly [TopicArchitectureNode, TopicArchitectureNode, TopicArchitectureNode];
}

export interface TopicHeroConfig {
	breadcrumbLabel: string;
	eyebrow: string;
	h1Lead: string;
	h1Accent: string;
	subtitle: string;
	primaryCta: TopicActionLink;
	secondaryCta: TopicActionLink;
	rewardBadge: string;
	highlights: readonly [string, string, string];
	architecture: TopicArchitectureConfig;
}

export interface TopicHighlightItem {
	number: '01' | '02' | '03';
	title: string;
	description: string;
}

export interface TopicHighlightsConfig {
	heading: string;
	subtitle: string;
	items: readonly [TopicHighlightItem, TopicHighlightItem, TopicHighlightItem];
}

export interface TopicComparisonCard {
	id: string;
	title: string;
	badge: string;
	architecture: string;
	summary: string;
	primaryCta: TopicActionLink;
	secondaryCta: TopicActionLink;
	highlighted?: boolean;
}

export interface TopicComparisonColumn {
	label: string;
	badge?: string;
	highlighted?: boolean;
}

export type TopicComparisonCell =
	| string
	| {
			text: string;
			tone?: 'positive' | 'neutral';
	  };

export interface TopicComparisonRow {
	dimension: string;
	cells: readonly TopicComparisonCell[];
}

export interface TopicComparisonTable {
	dimensionHeader: string;
	caption: string;
	columns: readonly TopicComparisonColumn[];
	rows: readonly TopicComparisonRow[];
}

export interface TopicComparisonConfig {
	id?: string;
	heading: string;
	subtitle: string;
	cards?: readonly TopicComparisonCard[];
	table: TopicComparisonTable;
}

export interface TopicStepItem {
	stepNumber: '01' | '02' | '03';
	title: string;
	summary: string;
	duration?: string;
}

export interface TopicStepsConfig {
	id?: string;
	heading: string;
	subtitle: string;
	ariaLabel: string;
	steps: readonly [TopicStepItem, TopicStepItem, TopicStepItem];
}

export interface TopicChecklistConfig {
	title: string;
	subtitle: string;
	items: readonly string[];
}

export interface TopicPricingBreakdownLine {
	label: string;
	value: string;
}

export interface TopicPricingCard {
	id: string;
	badge: string;
	title: string;
	specSummary: string;
	monthlyAmountCny: number;
	dailyAmountCny: number;
	creditCoverageText: string;
	breakdown: readonly TopicPricingBreakdownLine[];
	note?: string;
	highlighted?: boolean;
}

export interface TopicPricingConfig {
	id?: string;
	heading: string;
	subtitle: string;
	creditBanner: string;
	cards: readonly TopicPricingCard[];
	trafficNote?: string;
	footnote: string;
	links: readonly TopicActionLink[];
}

export interface TopicFaqItem {
	question: string;
	answer: string;
}

export interface TopicFaqConfig {
	heading: string;
	subtitle: string;
	items: readonly TopicFaqItem[];
}

export interface TopicBottomCtaConfig {
	headingPrefix: string;
	headingHighlight: string;
	headingSuffix?: string;
	disclaimer: string;
	primaryCta: TopicActionLink;
	secondaryCta: TopicActionLink;
}

export interface TopicPageConfig {
	hero: TopicHeroConfig;
	highlights: TopicHighlightsConfig;
	comparison?: TopicComparisonConfig;
	steps: TopicStepsConfig;
	checklist: TopicChecklistConfig;
	pricing: TopicPricingConfig;
	faq: TopicFaqConfig;
	bottomCta: TopicBottomCtaConfig;
}
