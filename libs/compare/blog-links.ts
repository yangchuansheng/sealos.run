import { getComparePagePath } from './registry.ts';

interface CompareBlogLinkInput {
	slug: string;
	title?: string;
	categorySlug?: string;
	tags?: readonly string[];
}

export interface CompareBlogLink {
	title: string;
	url: string;
}

export const PUBLISHED_COMPARE_BLOG_SNAPSHOT = {
	verifiedDate: '2026-12-15',
	slugs: [
		'zeabur-shutdown-icp-filing-deadline-timeline',
		'migrate-postgresql-from-zeabur-to-sealos',
		'zeabur-shutdown-managed-platform-vs-zeabur-oss',
		'github-oss-deploy-account-billing-cost',
		'payg-cloud-vs-monthly-ecs-cost-comparison',
		'multi-module-stack-payg-cost-breakdown-region',
		'nextjs-standalone-sealos-https-deploy',
		'node-python-backend-https-deployment',
		'launchpad-visual-docker-deploy-https-payg',
	],
} as const;

const BLOG_COMPARE_LINKS: Readonly<Record<string, readonly string[]>> = {
	'zeabur-shutdown-icp-filing-deadline-timeline': ['zeabur'],
	'migrate-postgresql-from-zeabur-to-sealos': ['zeabur'],
	'zeabur-shutdown-managed-platform-vs-zeabur-oss': ['zeabur', 'self-hosted-paas'],
	'github-oss-deploy-account-billing-cost': ['railway', 'vercel-vs-railway'],
	'payg-cloud-vs-monthly-ecs-cost-comparison': ['lightweight-server'],
	'multi-module-stack-payg-cost-breakdown-region': ['railway', 'lightweight-server'],
	'nextjs-standalone-sealos-https-deploy': ['vercel'],
	'node-python-backend-https-deployment': ['cloudbase', 'railway'],
	'launchpad-visual-docker-deploy-https-payg': ['self-hosted-paas', 'railway'],
};

export function getCompareBlogLinks(post: CompareBlogLinkInput): readonly CompareBlogLink[] {
	const haystack = [post.slug, post.title ?? '', post.categorySlug ?? '', ...(post.tags ?? [])]
		.join(' ')
		.toLowerCase();
	const matched = new Set<string>();
	for (const [slug, relatedSlugs] of Object.entries(BLOG_COMPARE_LINKS)) {
		if (post.slug === slug || haystack.includes(slug)) {
			for (const relatedSlug of relatedSlugs) matched.add(relatedSlug);
		}
	}
	if (/zeabur/iu.test(haystack)) matched.add('zeabur');
	if (/railway/iu.test(haystack)) matched.add('railway');
	if (/cloudbase|微信云托管|小程序后端/iu.test(haystack)) matched.add('cloudbase');
	if (/payg-cloud-vs-monthly-ecs|轻量服务器|包年包月/iu.test(haystack)) matched.add('lightweight-server');

	return [...matched].slice(0, 2).map((slug) => ({
		title: slug === 'zeabur' ? 'Sealos vs Zeabur 选型裁决' : `查看 /compare/${slug} 对比`,
		url: getComparePagePath(slug),
	}));
}
