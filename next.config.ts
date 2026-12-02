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
