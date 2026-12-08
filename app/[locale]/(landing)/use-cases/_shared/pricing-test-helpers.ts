import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { TopicPricingConfig } from './types.ts';

function escapeRegExp(value: string): string {
	return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function assertEstimatedTopicPricing(pricing: TopicPricingConfig, pageLabel: string) {
	assert.ok(pricing.cards.length > 0, `${pageLabel} pricing must define at least one card`);
	assert.ok(
		pricing.cards.every(
			(card) =>
				Number.isFinite(card.monthlyAmountCny) &&
				card.monthlyAmountCny > 0 &&
				Number.isFinite(card.dailyAmountCny) &&
				card.dailyAmountCny > 0,
		),
		`${pageLabel} pricing cards must provide positive numeric monthly and daily amounts`,
	);
	assert.ok(
		pricing.cards.every((card) =>
			card.breakdown.every((row) => !row.value.includes('/月') || row.value.includes('预估')),
		),
		`${pageLabel} monthly pricing breakdown items must explicitly mark estimated prices`,
	);
	assert.ok(pricing.footnote?.includes('预估'), `${pageLabel} pricing footnote must clarify estimated billing`);
}

export function assertCostEstimatorEstimatedLabels(
	CostEstimatorComponent: React.ComponentType,
	expectedMonthly: string,
	expectedDaily: string,
	pageLabel: string,
) {
	const html = renderToStaticMarkup(React.createElement(CostEstimatorComponent));
	const escapedMonthly = escapeRegExp(expectedMonthly);
	const escapedDaily = escapeRegExp(expectedDaily);
	assert.ok(
		new RegExp(
			`<span data-slot="badge"[^>]*>预估价<\\/span><span[^>]*data-cost-kpi-value="monthly"[^>]*>${escapedMonthly}<\\/span>`,
		).test(html),
		`${pageLabel} CostEstimatorClient must render EstimatePriceBadge immediately before exact monthly KPI ${expectedMonthly}`,
	);
	assert.ok(
		new RegExp(`预估 <span data-cost-kpi-value="daily">${escapedDaily}<\\/span>\\s*\\/\\s*天`).test(html),
		`${pageLabel} CostEstimatorClient must render exact daily KPI ${expectedDaily} prefixed with 预估`,
	);
}

export function assertHeroRewardHighlightMatches<P extends object>(
	HeroActionComponent: React.ComponentType<P>,
	props: P,
	expectedTokens: readonly string[],
	pageLabel: string,
) {
	const html = renderToStaticMarkup(React.createElement(HeroActionComponent, props));
	for (const expectedToken of expectedTokens) {
		const escapedToken = escapeRegExp(expectedToken);
		assert.ok(
			new RegExp(`<strong[^>]*>${escapedToken}</strong>`).test(html),
			`${pageLabel} HeroActionClient must render highlighted "${expectedToken}", got: ${html}`,
		);
	}
}
