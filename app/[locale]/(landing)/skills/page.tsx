import type { Metadata } from 'next';
import { getPrimaryLocale } from '@/libs/i18n/routing';
import { serializeJsonLd } from '@/libs/seo/site';
import { SkillsPageView } from './components/SkillsPageView';
import { buildSkillsJsonLd, buildSkillsMetadata } from './utils/skills.config';

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
	const { locale } = await params;
	return buildSkillsMetadata(getPrimaryLocale(locale) === 'zh');
}

export default async function SkillsPage() {
	const jsonLd = buildSkillsJsonLd();

	return (
		<>
			<script
				type='application/ld+json'
				// biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD structured data serialized with serializeJsonLd
				dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
			/>
			<SkillsPageView />
		</>
	);
}
