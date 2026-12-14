import type { Metadata } from 'next';
import Image from 'next/image';
import { Button } from '@/libs/components/ui/button';
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_URL, SITE_NAME, SITE_URL } from '@/libs/seo/site';
import { getDesktopDownloads } from '@/libs/utils/desktop-downloads';
import { ctaN8n, ctaNginx } from '../downloads/assets';
import { DownloadButtons } from '../downloads/components/DownloadButtons';
import { appDownloadsEnabled } from '../downloads/utils/download.config';
import { VibeGameSteps } from './components/VibeGameSteps';
import { AwardsRulesSection } from './sections/AwardsRulesSection';
import { VibeGameHero } from './sections/VibeGameHero';
import { VibeGamePlaza } from './sections/VibeGamePlaza';

export const dynamic = 'force-dynamic';

const title = '我的第一款游戏 · Vibe Game 创作大赛 — Sealos';
const description =
	'零代码也能用 AI 做出你的第一款网页游戏，通过 Sealos 一句话上线即可进广场试玩，享 ¥20 算力补贴并冲刺现金大奖。';

export const metadata: Metadata = {
	metadataBase: new URL(SITE_URL),
	title,
	description,
	alternates: {
		canonical: '/vibegame',
		languages: {
			'zh-CN': '/vibegame',
			zh: '/vibegame',
		},
	},
	openGraph: {
		siteName: SITE_NAME,
		title,
		description,
		url: `${SITE_URL}/vibegame`,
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

export default async function VibeGamePage() {
	const downloads = appDownloadsEnabled ? await getDesktopDownloads() : {};
	const submitFormUrl = process.env['VIBEGAME_FEISHU_FORM_URL']?.trim() || null;

	return (
		<>
			<VibeGameHero />
			<VibeGamePlaza />

			{/* Interactive 3-Step Participation Showcase */}
			<section className='border-t border-zinc-200/80 bg-[#fafafa] px-4 py-16 sm:px-6 sm:py-24'>
				<div className='mx-auto grid max-w-[1280px] items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)] lg:gap-16'>
					<div>
						<p className='text-sm font-medium text-[#005bff]'>零门槛参赛流程</p>
						<h2 className='mt-2 text-3xl font-semibold tracking-tight text-zinc-950 sm:text-4xl'>
							三步把你的小游戏发进广场
						</h2>
						<p className='mt-4 text-base leading-relaxed text-zinc-600'>
							不用买服务器，也不用配域名和 HTTPS。用任意 AI 工具生成网页小游戏，交给 Sealos
							一句话部署上线，填表过审即可领 ¥20 算力补贴并参与全网试玩冲榜。
						</p>
						<div className='mt-7 flex flex-wrap items-center gap-3'>
							{submitFormUrl ? (
								<Button
									asChild
									className='h-11 rounded-full bg-[#005bff] px-6 text-sm font-semibold text-white hover:bg-[#004ce0]'
								>
									<a
										href={submitFormUrl}
										target='_blank'
										rel='noopener noreferrer'
									>
										提交作品参赛
									</a>
								</Button>
							) : (
								<Button
									disabled
									className='h-11 rounded-full bg-[#005bff] px-6 text-sm font-semibold text-white'
								>
									报名通道即将开启
								</Button>
							)}
							<Button
								asChild
								variant='outline'
								className='h-11 rounded-full border-zinc-300 bg-white px-6 text-sm font-medium text-zinc-800 hover:border-[#005bff] hover:text-[#005bff]'
							>
								<a href='#rules'>查看评奖与补贴规则</a>
							</Button>
						</div>
					</div>
					<VibeGameSteps />
				</div>
			</section>

			<AwardsRulesSection />

			<section
				id='launch-your-game'
				className='bg-muted relative isolate scroll-mt-24 overflow-hidden px-6 py-20 text-center sm:py-28'
			>
				<div
					className='pointer-events-none absolute inset-0 -z-10 flex flex-wrap gap-5 overflow-hidden opacity-20 blur-sm'
					aria-hidden='true'
				>
					{[ctaNginx, ctaN8n, ctaNginx, ctaNginx, ctaN8n, ctaNginx].map((image, index) => (
						<Image
							key={`${image.src}-${index}`}
							src={image}
							alt=''
							className='w-80 shrink-0'
						/>
					))}
				</div>
				<div className='mx-auto max-w-3xl'>
					<h2 className='text-3xl font-semibold sm:text-4xl'>把你的脑洞，变成大家都能点开玩的游戏</h2>
					<p className='text-muted-foreground mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-balance'>
						下载 Sealos Desktop 一句话上线你的网页小游戏，领 ¥20 参赛算力补贴，让全网玩家立刻开玩。
					</p>
					<div className='mt-8 flex flex-wrap items-center justify-center gap-3'>
						<DownloadButtons
							downloads={downloads}
							enabled={appDownloadsEnabled}
							trackLabelPrefix='vibegame_plaza'
						/>
						{submitFormUrl ? (
							<Button
								asChild
								variant='outline'
								className='border-foreground h-11 bg-white/80 px-6'
							>
								<a
									href={submitFormUrl}
									target='_blank'
									rel='noopener noreferrer'
								>
									提交作品参赛
								</a>
							</Button>
						) : (
							<Button
								disabled
								variant='outline'
								className='border-foreground h-11 bg-white/80 px-6'
							>
								报名通道即将开启
							</Button>
						)}
					</div>
				</div>
			</section>
		</>
	);
}
