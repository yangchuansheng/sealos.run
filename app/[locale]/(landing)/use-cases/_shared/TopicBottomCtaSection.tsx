import { ArrowUpRightIcon, FlatArrowRightIcon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import type { DesktopDownloads } from '@/libs/utils/desktop-downloads';
import { DesktopDownloadLinks } from './DesktopDownloadLinks';
import type { TopicActionLink, TopicBottomCtaConfig } from './types';

function BottomCtaButton({ action, variant }: { action: TopicActionLink; variant: 'primary' | 'secondary' }) {
	const isExternal = action.external ?? /^https?:\/\//i.test(action.href);
	const isHash = action.href.startsWith('#');
	const className =
		variant === 'primary'
			? 'group inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#171717] px-6 text-sm font-medium text-white transition-all hover:bg-black active:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
			: 'group inline-flex h-11 items-center justify-center gap-2 rounded-full border border-zinc-300/90 bg-white px-6 text-sm font-medium text-zinc-700 shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition-all hover:border-zinc-400 hover:text-zinc-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]';

	const icon = isExternal ? (
		<Icon
			src={ArrowUpRightIcon}
			className='size-3.5 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5'
			aria-hidden
		/>
	) : (
		<Icon
			src={FlatArrowRightIcon}
			className='size-3.5 shrink-0 transition-transform group-hover:translate-x-0.5'
			aria-hidden
		/>
	);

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

export interface TopicBottomCtaSectionProps {
	config: TopicBottomCtaConfig;
	downloads?: DesktopDownloads;
	downloadsEnabled?: boolean;
	templateSlug?: string;
}

export function TopicBottomCtaSection({
	config,
	downloads = {},
	downloadsEnabled = true,
	templateSlug,
}: TopicBottomCtaSectionProps) {
	return (
		<section className='border-t border-zinc-200/70 bg-[#fafafa] py-16 lg:py-20'>
			<div className='mx-auto max-w-[1140px] px-6'>
				<div className='relative isolate overflow-hidden rounded-3xl border border-zinc-200/85 bg-white px-7 py-10 shadow-[0_1px_2px_rgba(0,0,0,0.03),0_12px_32px_-20px_rgba(0,0,0,0.08)] sm:px-10 sm:py-12'>
					<div
						aria-hidden='true'
						className='pointer-events-none absolute inset-0 -z-10 opacity-45'
						style={{
							backgroundImage:
								'radial-gradient(circle at 85% 20%, rgba(0, 91, 255, 0.08), transparent 46%), linear-gradient(rgba(0,0,0,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,0.04) 1px, transparent 1px)',
							backgroundSize: '100% 100%, 36px 36px, 36px 36px',
						}}
					/>

					<div className='flex w-full flex-col items-start justify-between gap-8 lg:flex-row lg:items-center'>
						<div className='flex flex-col items-start gap-2.5'>
							<h2 className='text-foreground max-w-2xl text-2xl leading-snug font-semibold tracking-tight text-balance sm:text-[30px]'>
								{config.headingPrefix}
								<span className='text-brand'>{config.headingHighlight}</span>
								{config.headingSuffix ?? ''}
							</h2>
							<p className='text-sm text-zinc-500'>{config.disclaimer}</p>
						</div>

						<div className='flex w-full shrink-0 flex-col items-stretch gap-3 sm:w-auto sm:flex-row sm:items-center'>
							<BottomCtaButton
								action={config.secondaryCta}
								variant='secondary'
							/>
							<BottomCtaButton
								action={config.primaryCta}
								variant='primary'
							/>
						</div>
					</div>

					<DesktopDownloadLinks
						downloads={downloads}
						downloadsEnabled={downloadsEnabled}
						templateSlug={templateSlug}
						trackLabelPrefix='topic_bottom_download'
						className='mt-6 border-t border-zinc-200/80 pt-5'
					/>
				</div>
			</div>
		</section>
	);
}
