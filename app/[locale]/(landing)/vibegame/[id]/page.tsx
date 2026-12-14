import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SITE_NAME, SITE_URL } from '@/libs/seo/site';
import { getDesktopDownloads } from '@/libs/utils/desktop-downloads';
import { getVibegameGame, getVibegameRelatedGames } from '@/libs/vibegame/load';
import { appDownloadsEnabled } from '../../downloads/utils/download.config';
import { GameDetailClient } from './components/GameDetailClient';

export const dynamic = 'force-dynamic';

type PageProps = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const { id } = await params;
	const game = await getVibegameGame(id).catch(() => null);
	if (!game) return {};
	const title = `${game.name} — 游戏详情与在线试玩 · Vibe Game 创作大赛`;
	return {
		metadataBase: new URL(SITE_URL),
		title,
		description: game.summary,
		alternates: {
			canonical: `/vibegame/${game.id}`,
			languages: {
				'zh-CN': `/vibegame/${game.id}`,
				zh: `/vibegame/${game.id}`,
			},
		},
		openGraph: {
			siteName: SITE_NAME,
			title,
			description: game.summary,
			url: `${SITE_URL}/vibegame/${game.id}`,
			images: [game.coverUrl],
			locale: 'zh_CN',
			type: 'website',
		},
		twitter: {
			card: 'summary_large_image',
			site: '@Sealos_io',
			title,
			description: game.summary,
			images: [game.coverUrl],
		},
	};
}

export default async function VibeGameDetailPage({ params }: PageProps) {
	const { id } = await params;
	const [game, related] = await Promise.all([getVibegameGame(id), getVibegameRelatedGames(id, 3)]);
	if (!game) notFound();
	const downloads = appDownloadsEnabled ? await getDesktopDownloads() : {};
	const jsonLd = {
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'VideoGame',
				name: game.name,
				description: game.summary,
				url: `${SITE_URL}/vibegame/${game.id}`,
				image: game.coverUrl,
				author: { '@type': 'Person', name: game.author },
				genre: game.category,
				gamePlatform: 'Web',
			},
			{
				'@type': 'BreadcrumbList',
				itemListElement: [
					{ '@type': 'ListItem', position: 1, name: '游戏大赛', item: `${SITE_URL}/vibegame` },
					{ '@type': 'ListItem', position: 2, name: game.name, item: `${SITE_URL}/vibegame/${game.id}` },
				],
			},
		],
	};

	return (
		<>
			<script
				type='application/ld+json'
				// biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD structured data requires raw HTML injection
				dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</gu, '\\u003c') }}
			/>
			<GameDetailClient
				initialGame={game}
				related={related}
				downloads={downloads}
				downloadsEnabled={appDownloadsEnabled}
			/>
		</>
	);
}
