import type { Metadata } from 'next';
import { APPSTORE_CATEGORY_LABELS } from '@/libs/appstore/constants';
import { buildTemplateDeployUrl } from '@/libs/appstore/helpers';
import type { AppStoreTemplate } from '@/libs/appstore/types';
import { buildBaiduDateUpdateMeta } from '@/libs/seo/baidu';
import { SITE_NAME, SITE_URL } from '@/libs/seo/site';
import { isCircuitBrokenTemplateSlug } from '@/libs/utils/console-links';

const DEFAULT_TEMPLATE_DEPLOY_URL =
	'https://cloud.sealos.run/?openapp=system-template%3FtemplateName%3D<template_name>';

function trimMetaDescription(text: string, maxLength: number = 115): string {
	const normalized = text.replace(/\s+/gu, ' ').trim();
	if (normalized.length <= maxLength) {
		return normalized;
	}
	return `${normalized.slice(0, maxLength - 1).trimEnd()}…`;
}

function ensureSentenceEnding(text: string): string {
	if (!text) {
		return '';
	}
	return /[。！？.!?]$/u.test(text) ? text : `${text}。`;
}

export function buildAppDetailMetaDescription(template: AppStoreTemplate): string {
	const base = template.description.replace(/\s+/gu, ' ').trim();
	if (base.length >= 70) {
		return trimMetaDescription(base, 115);
	}

	const categoryLabel = APPSTORE_CATEGORY_LABELS[template.category];
	const prefix = ensureSentenceEnding(base);
	if (base.length >= 50) {
		return trimMetaDescription(
			`${prefix}在 Sealos 一键部署 ${template.title}，自动配置 HTTPS 与持久化存储，按量计费免运维。`,
			115,
		);
	}

	let enriched = `${prefix}在 Sealos 应用商店一键部署 ${template.title}（${categoryLabel}），免写 YAML 自动分配 HTTPS 域名与持久化存储，按量计费免运维。`;
	if (enriched.length < 70) {
		enriched = `${enriched}支持团队快速上线与弹性扩缩容。`;
	}
	return trimMetaDescription(enriched, 115);
}

export function buildAppDetailMetadata(template: AppStoreTemplate, locale: string): Metadata {
	const canonicalPath = `/products/app-store/${template.slug}`;
	const isCircuitBroken =
		isCircuitBrokenTemplateSlug(template.slug) || isCircuitBrokenTemplateSlug(template.templateName);
	const title = isCircuitBroken
		? `${template.title} 使用指南与维护说明 - Sealos 应用商店`
		: `${template.title} 一键部署与使用指南 - Sealos 应用商店`;
	const description = isCircuitBroken
		? trimMetaDescription(
				`${template.title} 当前模板维护中，暂不支持一键部署。本页保留项目介绍与参考说明，可前往 Sealos 应用商店浏览其他开源应用模板。`,
				115,
			)
		: buildAppDetailMetaDescription(template);
	const isIndexableLocale = locale.trim().toLowerCase().startsWith('zh');
	const ogImageUrl = template.screenshot ? `${SITE_URL}/appstore/og/${template.slug}.jpg` : undefined;
	const dateUpdateMeta = buildBaiduDateUpdateMeta(template.updatedAt);

	return {
		metadataBase: new URL(SITE_URL),
		title,
		description,
		alternates: {
			canonical: canonicalPath,
			languages: { 'zh-CN': canonicalPath, zh: canonicalPath },
		},
		openGraph: {
			type: 'website',
			siteName: SITE_NAME,
			url: `${SITE_URL}${canonicalPath}`,
			title,
			description,
			locale: 'zh_CN',
			...(ogImageUrl ? { images: [ogImageUrl] } : {}),
		},
		twitter: {
			card: ogImageUrl ? 'summary_large_image' : 'summary',
			site: '@Sealos_io',
			title,
			description,
			...(ogImageUrl ? { images: [ogImageUrl] } : {}),
		},
		robots: {
			index: isIndexableLocale,
			follow: true,
			googleBot: {
				index: isIndexableLocale,
				follow: true,
				'max-image-preview': 'large',
				'max-snippet': -1,
				'max-video-preview': -1,
			},
		},
		...(dateUpdateMeta ? { other: dateUpdateMeta } : {}),
	};
}

export function buildAppDetailJsonLd(
	template: AppStoreTemplate,
	templateDeployUrlTemplate: string = DEFAULT_TEMPLATE_DEPLOY_URL,
): Record<string, unknown> {
	const canonicalUrl = `${SITE_URL}/products/app-store/${template.slug}`;
	const categoryLabel = APPSTORE_CATEGORY_LABELS[template.category];
	const isCircuitBroken =
		isCircuitBrokenTemplateSlug(template.slug) || isCircuitBrokenTemplateSlug(template.templateName);
	const installUrl = isCircuitBroken
		? undefined
		: buildTemplateDeployUrl(templateDeployUrlTemplate, template.templateName);
	const sameAs = [
		...new Set(
			[template.website, template.github]
				.map((value) => value?.trim())
				.filter((value): value is string => Boolean(value)),
		),
	];
	const screenshotUrl = template.screenshot ? `${SITE_URL}${template.screenshot}` : undefined;
	const ogImageUrl = template.screenshot ? `${SITE_URL}/appstore/og/${template.slug}.jpg` : undefined;

	return {
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'SoftwareApplication',
				'@id': `${canonicalUrl}#software`,
				name: template.title,
				description: template.description,
				applicationCategory: categoryLabel,
				operatingSystem: 'Cloud, Linux, Docker, Kubernetes',
				url: canonicalUrl,
				...(installUrl ? { installUrl } : {}),
				...(ogImageUrl ? { image: ogImageUrl } : {}),
				...(screenshotUrl ? { screenshot: screenshotUrl } : {}),
				...(sameAs.length > 0 ? { sameAs } : {}),
				offers: {
					'@type': 'Offer',
					price: '0',
					priceCurrency: 'CNY',
					description: '在 Sealos Cloud 按实际资源用量计费部署',
				},
			},
			{
				'@type': 'BreadcrumbList',
				'@id': `${canonicalUrl}#breadcrumb`,
				itemListElement: [
					{
						'@type': 'ListItem',
						position: 1,
						name: '首页',
						item: SITE_URL,
					},
					{
						'@type': 'ListItem',
						position: 2,
						name: '应用商店',
						item: `${SITE_URL}/products/app-store`,
					},
					{
						'@type': 'ListItem',
						position: 3,
						name: template.title,
						item: canonicalUrl,
					},
				],
			},
		],
	};
}
