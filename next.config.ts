import NextBundleAnalyzer from '@next/bundle-analyzer';
import { createMDX } from 'fumadocs-mdx/next';
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const config: NextConfig = {
	reactStrictMode: true,
	pageExtensions: ['ts', 'tsx', 'md', 'mdx'],
	experimental: {
		// app/global-not-found.tsx 需要：站点没有根 layout，未匹配路由只有它能兜住。
		globalNotFound: true,
	},
	async headers() {
		return [
			{
				source: '/:path*',
				headers: [
					{
						key: 'Permissions-Policy',
						value: 'unload=(self)',
					},
				],
			},
		];
	},
	async redirects() {
		return [
			{
				source: '/downloads',
				destination: '/',
				statusCode: 301,
			},
			{
				source: '/zh/downloads',
				destination: '/',
				statusCode: 301,
			},
			{
				source: '/docs/overview/intro',
				destination: '/docs/guides/devbox',
				statusCode: 301,
			},
			{
				source: '/docs/guides/app-launchpad',
				destination: '/docs/guides/app-management',
				statusCode: 301,
			},
			{
				source: '/docs/guides/fundamentals/entrypoint-sh',
				destination: '/docs/guides/devbox/entrypoint-sh',
				statusCode: 301,
			},
			{
				source: '/products/appstore',
				destination: '/products/app-store',
				statusCode: 301,
			},
			{
				source: '/products/appstore/:path*',
				destination: '/products/app-store/:path*',
				statusCode: 301,
			},
			{
				source: '/zh/products/appstore',
				destination: '/products/app-store',
				statusCode: 301,
			},
			{
				source: '/zh/products/appstore/:path*',
				destination: '/products/app-store/:path*',
				statusCode: 301,
			},
			{
				source: '/products/app-store/lobe-chat',
				destination: '/products/app-store/lobehub',
				statusCode: 301,
			},
			{
				source: '/products/app-store/postgresql',
				destination: '/products/database',
				statusCode: 301,
			},
			{
				source: '/zh/products/app-store/postgresql',
				destination: '/products/database',
				statusCode: 301,
			},
			{
				source: '/en/products/app-store/postgresql',
				destination: '/products/database',
				statusCode: 301,
			},
			{
				source: '/blog/page/1',
				destination: '/blog',
				statusCode: 301,
			},
			{
				source: '/zh/blog/page/1',
				destination: '/blog',
				statusCode: 301,
			},
			{
				source: '/en/blog/page/1',
				destination: '/blog',
				statusCode: 301,
			},
			{
				source: '/rss.xml',
				destination: '/blog/rss.xml',
				statusCode: 301,
			},
			{
				source: '/zh/rss.xml',
				destination: '/blog/rss.xml',
				statusCode: 301,
			},
			{
				source: '/pricing',
				destination: '/pricing/payg',
				statusCode: 301,
			},
			{
				source: '/zh/pricing',
				destination: '/pricing/payg',
				statusCode: 301,
			},
			{
				source: '/templates',
				destination: '/products/app-store',
				statusCode: 301,
			},
			{
				source: '/templates/:path*',
				destination: '/products/app-store/:path*',
				statusCode: 301,
			},
			{
				source: '/app-store',
				destination: '/products/app-store',
				statusCode: 301,
			},
			{
				source: '/app-store/:path*',
				destination: '/products/app-store/:path*',
				statusCode: 301,
			},
			{
				source: '/aiproxy',
				destination: '/products/aiproxy',
				statusCode: 301,
			},
			{
				source: '/devbox',
				destination: '/products/devbox',
				statusCode: 301,
			},
			{
				source: '/database',
				destination: '/products/database',
				statusCode: 301,
			},
			{
				source: '/oss',
				destination: '/products/oss',
				statusCode: 301,
			},
			{
				source: '/launchpad',
				destination: '/products/launchpad',
				statusCode: 301,
			},
			{
				source: '/docs/Intro',
				destination: '/docs',
				statusCode: 301,
			},
			{
				source: '/zh/docs/Intro',
				destination: '/docs',
				statusCode: 301,
			},
			{
				source: '/en/docs/Intro',
				destination: '/docs',
				statusCode: 301,
			},
			{
				source: '/docs/quick-start',
				destination: '/docs/getting-started/deploy-docker-image',
				statusCode: 301,
			},
			{
				source: '/en/docs/quick-start',
				destination: '/docs/getting-started/deploy-docker-image',
				statusCode: 301,
			},
			{
				source: '/zh/docs/quick-start',
				destination: '/docs/getting-started/deploy-docker-image',
				statusCode: 301,
			},
			{
				source: '/self-hosting',
				destination: '/private-cloud',
				statusCode: 301,
			},
			{
				source: '/zh/self-hosting',
				destination: '/private-cloud',
				statusCode: 301,
			},
			{
				source: '/en/self-hosting',
				destination: '/private-cloud',
				statusCode: 301,
			},
			{
				source: '/docs/database',
				destination: '/docs/guides/databases',
				statusCode: 301,
			},
			{
				source: '/zh/docs/database',
				destination: '/docs/guides/databases',
				statusCode: 301,
			},
			{
				source: '/en/docs/database',
				destination: '/docs/guides/databases',
				statusCode: 301,
			},
			{
				source: '/en/pricing',
				destination: '/pricing/payg',
				statusCode: 301,
			},
			{
				source: '/en/downloads',
				destination: '/',
				statusCode: 301,
			},
			{
				source: '/en',
				destination: '/',
				statusCode: 301,
			},
			{
				source: '/en/:path*',
				destination: '/:path*',
				statusCode: 301,
			},
		];
	},
	compiler: {
		removeConsole:
			process.env.NODE_ENV === 'production'
				? {
						exclude: ['error', 'warn'],
					}
				: false,
	},
	turbopack: {
		rules: {
			'*.svg': {
				loaders: ['./scripts/turbopack-inline-svg-loader.cjs'],
				condition: {
					// ~6KB or smaller
					content: /^[\s\S]{0,496}data-type="icon"[\s\S]{0,5648}$/,
				},
				as: '*.js',
			},
		},
	},
	reactCompiler: true,
	output: 'standalone',
};

const withNextIntl = createNextIntlPlugin('./libs/i18n/request.ts');

const withMDX = createMDX();

const withBundleAnalyzer = NextBundleAnalyzer({
	enabled: process.env['ANALYZE'] === 'true',
});

export default withBundleAnalyzer(withNextIntl(withMDX(config)));
