import { ArrowUpRightIcon, CheckIcon, ChevronRightIcon, FlatArrowRightIcon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { USE_CASES_PATH } from '@/libs/seo/migrate-from-zeabur';
import type { DesktopDownloads } from '@/libs/utils/desktop-downloads';
import { DesktopDownloadLinks } from './DesktopDownloadLinks';
import { renderHighlightedPriceText } from './highlight-price-text';
import { TopicArchitectureCard } from './TopicArchitectureCard';
import type { TopicActionLink, TopicHeroConfig } from './types';

function HeroActionButton({ action, variant }: { action: TopicActionLink; variant: 'primary' | 'secondary' }) {
	const isExternal = action.external ?? /^https?:\/\//i.test(action.href);
	const isHash = action.href.startsWith('#');
	const className =
		variant === 'primary'
			? 'group inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#171717] px-6 py-2.5 text-sm font-medium text-white transition-all hover:bg-black active:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
			: 'group inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-zinc-300/90 bg-white px-6 py-2.5 text-sm font-medium text-zinc-700 shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition-all hover:border-zinc-400 hover:text-zinc-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]';

	const icon = isExternal ? (
		<Icon
			src={ArrowUpRightIcon}
			className='size-3.5 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5'
			aria-hidden
		/>
	) : !isHash ? (
		<Icon
			src={FlatArrowRightIcon}
			className='size-3.5 shrink-0 transition-transform group-hover:translate-x-0.5'
			aria-hidden
		/>
	) : null;

	const trackProps = {
		'data-track': action.trackEvent,
		'data-track-label': action.trackLabel,
		'data-template-slug': action.templateSlug,
	};

	if (isExternal) {
		return (
			<a
				href={action.href}
				target='_blank'
				rel='noopener noreferrer'
				className={className}
				{...trackProps}
			>
				<span>{action.label}</span>
				{icon}
			</a>
		);
	}

	if (isHash) {
		return (
			<a
				href={action.href}
				className={className}
				{...trackProps}
			>
				<span>{action.label}</span>
			</a>
		);
	}

	return (
		<Link
			href={action.href}
			className={className}
			{...trackProps}
		>
			<span>{action.label}</span>
			{icon}
		</Link>
	);
}

export interface TopicHeroSectionProps {
	config: TopicHeroConfig;
	downloads?: DesktopDownloads;
	downloadsEnabled?: boolean;
	templateSlug?: string;
}

export function TopicHeroSection({
	config,
	downloads = {},
	downloadsEnabled = true,
	templateSlug,
}: TopicHeroSectionProps) {
	return (
		<section className='relative isolate overflow-x-clip bg-[#fafafa]'>
			<div
				aria-hidden='true'
				className='pointer-events-none absolute inset-0 -z-10 opacity-55'
				style={{
					backgroundImage:
						'radial-gradient(circle at 80% 18%, rgba(0, 91, 255, 0.08), transparent 45%), linear-gradient(rgba(0,0,0,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,0.035) 1px, transparent 1px)',
					backgroundSize: '100% 100%, 40px 40px, 40px 40px',
				}}
			/>

			<div className='mx-auto max-w-[1140px] px-6 pt-10 pb-14 lg:pt-14 lg:pb-20'>
				<nav
					aria-label='面包屑'
					className='flex flex-wrap items-center gap-1.5 text-xs text-zinc-400'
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
						{config.breadcrumbLabel}
					</span>
				</nav>

				<div className='mt-8 grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12'>
					<div className='min-w-0 lg:col-span-7'>
						<span className='inline-flex items-center rounded-full border border-[#005bff]/20 bg-[#f5f8ff] px-3 py-1 text-xs font-medium tracking-wide text-[#005bff]'>
							{config.eyebrow}
						</span>

						<h1 className='text-foreground mt-4 text-[30px] leading-[1.24] font-semibold tracking-tight text-balance sm:text-[46px] sm:leading-[1.18]'>
							<span className='block'>{config.h1Lead}</span>
							<span className='text-brand block'>{config.h1Accent}</span>
						</h1>

						<p className='mt-4 max-w-[600px] text-[15px] leading-relaxed text-[#737373] sm:text-[17px]'>
							{config.subtitle}
						</p>

						<div className='mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center'>
							<HeroActionButton
								action={config.primaryCta}
								variant='primary'
							/>
							<HeroActionButton
								action={config.secondaryCta}
								variant='secondary'
							/>
						</div>

						<DesktopDownloadLinks
							downloads={downloads}
							downloadsEnabled={downloadsEnabled}
							templateSlug={templateSlug}
							trackLabelPrefix='topic_hero_download'
							className='mt-4'
						/>

						<p className='mt-5 inline-flex max-w-full items-start gap-2 rounded-2xl border border-[#005bff]/18 bg-white/95 px-4 py-2 text-[13px] leading-5 text-[#404040] shadow-[0_1px_2px_rgba(0,91,255,0.05)] sm:items-center sm:rounded-full'>
							<span
								aria-hidden='true'
								className='mt-1.5 size-1.5 shrink-0 rounded-full bg-[#005bff] sm:mt-0'
							/>
							<span className='min-w-0 break-words'>
								{renderHighlightedPriceText(config.rewardBadge)}
							</span>
						</p>

						<ul className='mt-5 flex flex-wrap gap-2'>
							{config.highlights.map((item) => (
								<li
									key={item}
									className='inline-flex items-center gap-1.5 rounded-full border border-zinc-200/85 bg-white px-3 py-1 text-xs font-medium text-zinc-600'
								>
									<Icon
										src={CheckIcon}
										className='size-3 shrink-0 text-[#005bff]'
										aria-hidden
									/>
									<span>{item}</span>
								</li>
							))}
						</ul>
					</div>

					<div className='min-w-0 lg:col-span-5'>
						<TopicArchitectureCard config={config.architecture} />
					</div>
				</div>
			</div>
		</section>
	);
}
