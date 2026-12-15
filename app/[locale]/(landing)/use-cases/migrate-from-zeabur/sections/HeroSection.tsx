import { HeroStageClient } from '@/app/[locale]/(landing)/use-cases/deepseek-harness/components/HeroStageClient';
import { ChevronRightIcon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { USE_CASES_PATH } from '@/libs/seo/migrate-from-zeabur';
import type { DesktopDownloads } from '@/libs/utils/desktop-downloads';
import { DesktopDownloadLinks } from '../../_shared/DesktopDownloadLinks';
import { HeroActionClient } from '../components/HeroActionClient';
import { ZeaburHeroDemo } from '../components/HeroDemo/ZeaburHeroDemo';
import { MIGRATION_META, REWARD_BADGE_TEXT } from '../utils/migration.config';

export interface HeroSectionProps {
	inviteHandoffHref: string | null;
	downloads?: DesktopDownloads;
	downloadsEnabled?: boolean;
}

export function HeroSection({ inviteHandoffHref, downloads = {}, downloadsEnabled = true }: HeroSectionProps) {
	return (
		<>
			<HeroStageClient>
				<nav
					aria-label='面包屑'
					className='flex flex-wrap items-center justify-center gap-1.5 text-xs text-zinc-400'
				>
					<Link
						href='/'
						className='hover:text-foreground transition-colors'
					>
						首页
					</Link>
					<Icon
						src={ChevronRightIcon}
						className='size-3 shrink-0 text-zinc-300'
						aria-hidden
					/>
					<Link
						href={USE_CASES_PATH}
						className='hover:text-foreground transition-colors'
					>
						使用场景
					</Link>
					<Icon
						src={ChevronRightIcon}
						className='size-3 shrink-0 text-zinc-300'
						aria-hidden
					/>
					<span
						aria-current='page'
						className='text-zinc-500'
					>
						从 Zeabur 迁移
					</span>
				</nav>

				<div className='mt-5 flex justify-center'>
					<p className='inline-flex max-w-full flex-wrap items-center justify-center gap-x-1.5 gap-y-1 rounded-2xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-1.5 text-center text-xs leading-relaxed text-amber-900 sm:rounded-full sm:py-1'>
						<span>迁移提醒：Zeabur 公告将 2026 年 12 月 31 日列为最终停服节点，单项服务可能更早到期</span>
						<span
							aria-hidden='true'
							className='text-amber-400'
						>
							·
						</span>
						<a
							href='#faq'
							className='font-medium underline decoration-amber-400/80 underline-offset-2 transition-colors hover:text-amber-950'
						>
							查看停服节点与迁移安排 ↓
						</a>
					</p>
				</div>

				<h1 className='text-foreground mx-auto mt-6 max-w-3xl text-center text-[34px] leading-[1.2] font-semibold tracking-tight sm:text-[52px]'>
					<span className='block'>{MIGRATION_META.h1Lead}</span>{' '}
					<span className='block'>
						{MIGRATION_META.h1Prefix}
						<span className='text-brand whitespace-nowrap'>{MIGRATION_META.h1Brand}</span>
					</span>
				</h1>

				<p className='mx-auto mt-5 mb-7 max-w-[740px] text-center text-base leading-relaxed text-[#737373] sm:text-lg'>
					{MIGRATION_META.lead}
				</p>

				<HeroActionClient
					inviteHandoffHref={inviteHandoffHref}
					rewardLine={REWARD_BADGE_TEXT}
				/>

				<DesktopDownloadLinks
					downloads={downloads}
					downloadsEnabled={downloadsEnabled}
					trackLabelPrefix='zeabur_hero_download'
					className='mt-4'
				/>
			</HeroStageClient>

			<div className='bg-[#fafafa]'>
				<ZeaburHeroDemo />
			</div>
		</>
	);
}
