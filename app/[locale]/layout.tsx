import { RootProvider } from 'fumadocs-ui/provider/next';
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import type React from 'react';
import { AcquisitionObserver } from '@/libs/components/AcquisitionObserver';
import { BilibiliConversionTracker } from '@/libs/components/BilibiliConversionTracker';
import { ClarityAnalytics } from '@/libs/components/ClarityAnalytics';
import { RybbitAnalytics } from '@/libs/components/RybbitAnalytics';
import { TencentConversionTracker } from '@/libs/components/TencentConversionTracker';
import { WebConsoleInterceptModal } from '@/libs/components/WebConsoleInterceptModal';
import { i18nUIProvider } from '@/libs/i18n/fumadocs';
import { getPrimaryLocale } from '@/libs/i18n/routing';
import { readClarityProjectId, readVerificationEnv } from '@/libs/seo/runtime-config';
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_URL, SITE_NAME, SITE_URL } from '@/libs/seo/site';
import { cn } from '@/libs/utils/styling';

import './global.css';

// [TODO] Should add a chinese font.

export const revalidate = 3600;
export const dynamicParams = true;

export function generateStaticParams() {
	return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { locale } = await params;
	const actualLocale = getPrimaryLocale(locale);
	setRequestLocale(actualLocale);
	const verification = readVerificationEnv(process.env);
	return {
		metadataBase: new URL(SITE_URL),
		openGraph: {
			siteName: SITE_NAME,
			images: [DEFAULT_OG_IMAGE],
			locale: 'zh_CN',
		},
		twitter: {
			card: 'summary_large_image',
			site: '@Sealos_io',
			images: [DEFAULT_OG_IMAGE_URL],
		},
		...(verification ? { verification } : {}),
	};
}

function getRybbitOrigin(): string | undefined {
	const host = process.env['NEXT_PUBLIC_RYBBIT_HOST']?.trim();
	const siteId = process.env['NEXT_PUBLIC_RYBBIT_SITE_ID']?.trim();
	if (!host || !siteId) {
		return undefined;
	}
	return new URL(host).origin;
}

const inter = Inter({
	subsets: ['latin'],
	display: 'swap',
	preload: true,
	fallback: ['system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
});

type Props = {
	children: React.ReactNode;
	params: Promise<{ locale: string }>;
};

export default async function RootLayout({ children, params }: Props) {
	const { locale } = await params;
	const actualLocale = getPrimaryLocale(locale);
	setRequestLocale(actualLocale);
	const rybbitOrigin = getRybbitOrigin();
	const clarityProjectId = readClarityProjectId(process.env);

	return (
		<html
			lang={actualLocale}
			className={cn(inter.className, 'light')}
			style={{
				colorScheme: 'light',
			}}
			suppressHydrationWarning
		>
			<head>
				{/* Favicon and App Icons */}
				<link
					rel='icon'
					type='image/png'
					href='/favicon/favicon-96x96.png'
					sizes='96x96'
				/>
				<link
					rel='icon'
					type='image/svg+xml'
					href='/favicon/favicon.svg'
				/>
				<link
					rel='shortcut icon'
					href='/favicon/favicon.ico'
				/>
				<link
					rel='apple-touch-icon'
					sizes='180x180'
					href='/favicon/apple-touch-icon.png'
				/>
				<link
					rel='manifest'
					href='/favicon/site.webmanifest'
				/>

				{/* Viewport and Mobile Optimization */}
				<meta
					name='viewport'
					content='width=device-width, initial-scale=1, shrink-to-fit=no'
				/>
				<meta
					name='applicable-device'
					content='pc,mobile'
				/>
				<meta
					name='mobile-web-app-capable'
					content='yes'
				/>
				<meta
					name='apple-mobile-web-app-capable'
					content='yes'
				/>
				<meta
					name='apple-mobile-web-app-status-bar-style'
					content='default'
				/>
				<meta
					name='apple-mobile-web-app-title'
					content='Sealos'
				/>
				<meta
					name='application-name'
					content='Sealos'
				/>
				<meta
					name='msapplication-TileColor'
					content='#ffffff'
				/>
				<meta
					name='theme-color'
					content='#ffffff'
				/>

				<meta
					name='referrer'
					content='strict-origin-when-cross-origin'
				/>

				{/* Performance and Resource Hints */}
				{rybbitOrigin ? (
					<link
						rel='dns-prefetch'
						href={rybbitOrigin}
					/>
				) : null}
				{clarityProjectId ? (
					<link
						rel='dns-prefetch'
						href='https://www.clarity.ms'
					/>
				) : null}

				{/* Language and Locale */}
				<meta
					httpEquiv='Content-Language'
					content={actualLocale}
				/>
				<link
					rel='alternate'
					type='application/rss+xml'
					title='Sealos 技术博客 RSS'
					href={`${SITE_URL}/blog/rss.xml`}
				/>
			</head>
			<body className='bg-background flex min-h-screen flex-col overflow-x-hidden'>
				<NextIntlClientProvider>
					<ClarityAnalytics projectId={clarityProjectId} />
					<AcquisitionObserver clarityEnabled={Boolean(clarityProjectId)} />
					<BilibiliConversionTracker />
					<TencentConversionTracker />
					<WebConsoleInterceptModal />
					<RybbitAnalytics />
					<RootProvider
						i18n={i18nUIProvider(actualLocale)}
						theme={{
							forcedTheme: 'light',
							enableSystem: false,
						}}
					>
						{children}
					</RootProvider>
				</NextIntlClientProvider>
			</body>
		</html>
	);
}
