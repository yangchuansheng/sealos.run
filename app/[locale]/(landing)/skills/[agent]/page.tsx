import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPrimaryLocale, isRoutingLocale } from '@/libs/i18n/routing';
import { serializeJsonLd } from '@/libs/seo/site';
import { getRelatedSkillsAgents, getSkillsAgentBySlug, SKILLS_AGENT_ENTRIES } from '@/libs/skills/agents';
import { buildSkillsAgentJsonLd, buildSkillsAgentMetadata } from '../utils/skills.config';
import { SkillsAgentPageView } from './components/SkillsAgentPageView';

export const revalidate = 300;
export const dynamicParams = false;

export function generateStaticParams() {
	return SKILLS_AGENT_ENTRIES.map((entry) => ({ agent: entry.slug }));
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ locale: string; agent: string }>;
}): Promise<Metadata> {
	const { locale, agent } = await params;
	const entry = getSkillsAgentBySlug(agent);
	if (!entry) {
		return {
			title: 'Agent 接入指南未找到 | Sealos Skills',
			robots: { index: false, follow: false },
		};
	}
	const isIndexableLocale = isRoutingLocale(locale) && getPrimaryLocale(locale) === 'zh';
	return buildSkillsAgentMetadata(entry, isIndexableLocale);
}

export default async function SkillsAgentPage({ params }: { params: Promise<{ locale: string; agent: string }> }) {
	const { agent } = await params;
	const entry = getSkillsAgentBySlug(agent);
	if (!entry) {
		notFound();
	}

	const jsonLd = buildSkillsAgentJsonLd(entry);
	const relatedAgents = getRelatedSkillsAgents(entry.slug);

	return (
		<>
			<script
				type='application/ld+json'
				// biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD structured data serialized with serializeJsonLd
				dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
			/>
			<SkillsAgentPageView
				entry={entry}
				relatedAgents={relatedAgents}
			/>
		</>
	);
}
