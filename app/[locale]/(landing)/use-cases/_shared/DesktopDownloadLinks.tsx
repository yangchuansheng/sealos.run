import { type DesktopDownloads, getDirectDesktopDownloadItems } from '@/libs/utils/desktop-downloads';
import { cn } from '@/libs/utils/styling';

const installerTrackSuffixes = {
	macArm64: 'mac_arm64',
	macX64: 'mac_x64',
	windows: 'windows',
} as const;

export interface DesktopDownloadLinksProps {
	downloads?: DesktopDownloads;
	downloadsEnabled?: boolean;
	templateSlug?: string;
	trackLabelPrefix: string;
	label?: string;
	className?: string;
}

export function DesktopDownloadLinks({
	downloads = {},
	downloadsEnabled = true,
	templateSlug,
	trackLabelPrefix,
	label = '直接下载：',
	className,
}: DesktopDownloadLinksProps) {
	const directDownloads = getDirectDesktopDownloadItems(downloads, downloadsEnabled);
	if (directDownloads.length === 0) return null;

	return (
		<div className={cn('hidden flex-wrap items-center gap-2 lg:flex', className)}>
			<span className='text-xs font-medium text-zinc-500'>{label}</span>
			{directDownloads.map((item) => (
				<a
					key={item.key}
					href={item.href}
					download
					data-desktop-download=''
					data-track-label={`${trackLabelPrefix}_${installerTrackSuffixes[item.key]}`}
					data-template-slug={templateSlug}
					className='inline-flex items-center rounded-full border border-zinc-200/90 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:border-[#005bff]/50 hover:text-[#005bff]'
				>
					{item.label}
				</a>
			))}
		</div>
	);
}
