import type { Metadata } from 'next';
import { getPrimaryLocale } from '@/libs/i18n/routing';
import { buildStaticRouteBaiduDateUpdateMeta } from '@/libs/seo/baidu';
import { DEFAULT_OG_IMAGE, SITE_URL } from '@/libs/seo/site';
import { LegalPage } from '../components/LegalPage';
import { legalPages } from '../utils/legal-pages';

const PAGE_PATH = '/legal/terms-of-service';
const content = legalPages.termsOfService;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
	const { locale } = await params;
	const isIndexableLocale = getPrimaryLocale(locale) === 'zh';

	return {
		metadataBase: new URL(SITE_URL),
		title: `${content.title} - Sealos`,
		description: content.description,
		alternates: {
			canonical: PAGE_PATH,
			languages: { 'zh-CN': PAGE_PATH, zh: PAGE_PATH },
		},
		openGraph: {
			type: 'article',
			siteName: 'Sealos',
			url: `${SITE_URL}${PAGE_PATH}`,
			title: `${content.title} - Sealos`,
			description: content.description,
			images: [DEFAULT_OG_IMAGE],
			locale: 'zh_CN',
		},
		robots: {
			index: isIndexableLocale,
			follow: true,
		},
		other: buildStaticRouteBaiduDateUpdateMeta(PAGE_PATH),
	};
}

export default function TermsOfServicePage() {
	return <LegalPage content={content} />;
}
