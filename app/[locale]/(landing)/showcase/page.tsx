import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_URL, SITE_NAME, SITE_URL } from '@/libs/seo/site';
import { parseAuthConfig, parsePhoneLoginConfig, readSessionAccount, SESSION_COOKIE } from '@/libs/showcase/auth';
import { buildBoardPage } from '@/libs/showcase/board';
import { loadProjects, loadVoting } from '@/libs/showcase/load';
import { parsePage } from '@/libs/showcase/pagination';
import { BountySection } from './sections/BountySection';
import { HeroSection } from './sections/HeroSection';
import { ShowcaseSection } from './sections/ShowcaseSection';

export const dynamic = 'force-dynamic';

const title = 'Vibe Coding 作品馆 — 晒出你用 Sealos Desktop 上线的项目';
const description = '别让代码停在本地。用 Sealos Desktop 把项目上线，提交作品并邀请朋友投票，前三名在作品馆置顶展示。';

export const metadata: Metadata = {
	metadataBase: new URL(SITE_URL),
	title,
	description,
	alternates: { canonical: '/showcase' },
	openGraph: {
		siteName: SITE_NAME,
		title,
		description,
		url: `${SITE_URL}/showcase`,
		images: [DEFAULT_OG_IMAGE],
		locale: 'zh_CN',
		type: 'website',
	},
	twitter: {
		card: 'summary_large_image',
		site: '@Sealos_io',
		title,
		description,
		images: [DEFAULT_OG_IMAGE_URL],
	},
};

const PAGE_SIZE = 10;
type PageProps = { searchParams: Promise<{ page?: string | string[]; q?: string | string[] }> };

export default async function ShowcasePage({ searchParams }: PageProps) {
	const { page, q } = await searchParams;
	const query = typeof q === 'string' ? q.trim() : '';
	const cookieStore = await cookies();
	const auth = parseAuthConfig(process.env);
	const session = auth
		? readSessionAccount(cookieStore.get(SESSION_COOKIE)?.value, auth.secret, Math.floor(Date.now() / 1000))
		: null;
	const [projects, voting] = await Promise.all([
		loadProjects(),
		loadVoting(session?.uid ?? null, Boolean(auth), session?.name ?? null),
	]);
	const phoneLogin = parsePhoneLoginConfig(process.env);
	return (
		<>
			<HeroSection />
			{projects && projects.length > 0 && (
				<ShowcaseSection
					board={buildBoardPage(projects, voting?.counts ?? null, {
						page: parsePage(page),
						query,
						pageSize: PAGE_SIZE,
					})}
					voting={voting}
					query={query}
					phoneLogin={phoneLogin}
				/>
			)}
			<BountySection />
		</>
	);
}
