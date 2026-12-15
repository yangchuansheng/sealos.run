import type { RegionId } from '../pricing/payg-prices.ts';
import type { VerifiedBlogTemplateName } from '../utils/console-links.ts';

export type CompareKind = 'vs' | 'versus' | 'roundup';

export type CompareSectionGroup =
	| 'overseas-paas'
	| 'china-cloud-and-cloudbase'
	| 'self-hosted-and-open-paas'
	| 'third-party-roundup';

export type CompareBrandId =
	| 'sealos'
	| 'zeabur'
	| 'vercel'
	| 'railway'
	| 'lightweight-server'
	| 'cloudbase'
	| 'self-hosted-paas';

export type CompareWinner = 'left' | 'right' | 'tie' | 'third';

export interface CompareBrandVisual {
	id: CompareBrandId;
	name: string;
	shortName: string;
	accentHex: string;
	gradientFrom: string;
	gradientTo: string;
}

export interface CompareVerdictBadge {
	label: string;
	tone: 'positive' | 'neutral';
}

export interface CompareDecisionColumn {
	brandId: CompareBrandId;
	title: string;
	badge?: string;
	recommended?: boolean;
	summary: string;
	points: readonly string[];
}

export interface CompareThirdOptionCallout {
	eyebrow: string;
	title: string;
	summary: string;
	points: readonly string[];
	primaryLink: {
		label: string;
		href: string;
	};
	secondaryLink: {
		label: string;
		href: string;
	};
}

export interface CompareMatrixRow {
	dimension: string;
	leftValue: string;
	rightValue: string;
	thirdValue?: string;
	winner: CompareWinner;
	winnerLabel?: string;
}

export interface CompareBillingRow {
	scenario: string;
	spec: string;
	leftCost: string;
	leftDetail: string;
	rightCost: string;
	rightDetail: string;
	thirdCost?: string;
	thirdDetail?: string;
	winner?: CompareWinner;
	winnerLabel?: string;
}

export interface CompareDeepDiveItem {
	id: string;
	dimension: string;
	headline: string;
	summary: string;
	leftTitle: string;
	leftBody: string;
	rightTitle: string;
	rightBody: string;
	sealosNote?: string;
	roundupNotes?: readonly {
		name: string;
		summary: string;
		href: string;
	}[];
}

export interface CompareMigrationStep {
	title: string;
	detail: string;
}

export interface ComparePriceHook {
	label: string;
	value: string;
	detail: string;
	href: string;
}

export interface CompareRoundupTool {
	id: string;
	name: string;
	positioning: string;
	strength: string;
	constraint: string;
	href: string;
}

export interface CompareFaqItem {
	question: string;
	answer: string;
}

export interface CompareSourceItem {
	label: string;
	publisher: string;
	url: string;
	note: string;
}

export interface CompareContextualLink {
	label: string;
	description: string;
	ctaLabel: string;
	href: string;
}

export interface CompareRelatedRead {
	label: string;
	href: string;
	note: string;
}

export interface ComparePageEntry {
	slug: string;
	kind: CompareKind;
	group: CompareSectionGroup;
	brands: readonly CompareBrandId[];
	columnLabels: {
		left: string;
		right: string;
		third?: string;
	};
	highlightColumn: 'left' | 'none';
	seo: {
		title: string;
		description: string;
		keywords: readonly string[];
	};
	card: {
		title: string;
		summary: string;
		verdict: CompareVerdictBadge;
		priceHook?: ComparePriceHook;
	};
	hero: {
		eyebrow: string;
		h1: string;
		lead: string;
	};
	verifiedDate: string;
	verifiedDateZh: string;
	lastModified: string;
	disclaimer: string;
	conclusions: {
		heading: string;
		subtitle: string;
		left: CompareDecisionColumn;
		right: CompareDecisionColumn;
		thirdOption?: CompareThirdOptionCallout;
	};
	matrix: {
		heading: string;
		subtitle: string;
		rows: readonly CompareMatrixRow[];
	};
	billing: {
		heading: string;
		subtitle: string;
		regionNote: string;
		footnote: string;
		sealosRegionIds: readonly RegionId[];
		rows: readonly CompareBillingRow[];
	};
	deepDives: {
		heading: string;
		subtitle: string;
		items: readonly CompareDeepDiveItem[];
	};
	contextualLink?: CompareContextualLink;
	migration: {
		heading: string;
		subtitle: string;
		steps: readonly CompareMigrationStep[];
		resourceLinks: readonly CompareRelatedRead[];
	};
	templateSlugs: readonly VerifiedBlogTemplateName[];
	roundupTools?: readonly CompareRoundupTool[];
	faqs: readonly CompareFaqItem[];
	sources: readonly CompareSourceItem[];
	relatedReads?: readonly CompareRelatedRead[];
	relatedSlugs: readonly string[];
}
