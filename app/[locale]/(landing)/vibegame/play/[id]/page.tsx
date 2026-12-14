import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { parseRateLimitSecret } from '@/libs/db/rate-limit';
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_URL, SITE_NAME, SITE_URL } from '@/libs/seo/site';
import { getDesktopDownloads } from '@/libs/utils/desktop-downloads';
import { isVibegamePlayEnabled } from '@/libs/vibegame/config';
import { getVibegameGame, getVibegameRelatedGames } from '@/libs/vibegame/load';
import { signVibegamePlaytestToken } from '@/libs/vibegame/playtest-token';
import { appDownloadsEnabled } from '../../../downloads/utils/download.config';
import { PlayShellClient } from './components/PlayShellClient';

export const dynamic = 'force-dynamic';

type PageProps = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	if (!isVibegamePlayEnabled()) return {};
	const { id } = await params;
	const game = await getVibegameGame(id).catch(() => null);
	if (!game) return {};
	const title = `${game.name} — 在线试玩 · Vibe Game 创作大赛`;
	return {
		metadataBase: new URL(SITE_URL),
		title,
		description: game.summary,
		robots: { index: false, follow: true },
		openGraph: {
			siteName: SITE_NAME,
			title,
			description: game.summary,
			url: `${SITE_URL}/vibegame/play/${game.id}`,
			images: [DEFAULT_OG_IMAGE],
			locale: 'zh_CN',
			type: 'website',
		},
		twitter: {
			card: 'summary_large_image',
			site: '@Sealos_io',
			title,
			description: game.summary,
			images: [DEFAULT_OG_IMAGE_URL],
		},
	};
}

export default async function VibeGamePlayPage({ params }: PageProps) {
	if (!isVibegamePlayEnabled()) notFound();
	const { id } = await params;
	const [game, related] = await Promise.all([getVibegameGame(id), getVibegameRelatedGames(id, 3)]);
	if (!game) notFound();
	const downloads = appDownloadsEnabled ? await getDesktopDownloads() : {};
	const playtestSecret = parseRateLimitSecret(process.env['RATE_LIMIT_HASH_SECRET']);
	const playtestToken = playtestSecret ? signVibegamePlaytestToken(playtestSecret, game.id, Date.now()) : null;

	return (
		<PlayShellClient
			key={game.id}
			initialGame={game}
			related={related}
			downloads={downloads}
			downloadsEnabled={appDownloadsEnabled}
			playtestToken={playtestToken}
		/>
	);
}
