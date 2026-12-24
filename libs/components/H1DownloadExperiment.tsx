'use client';

import React from 'react';
import { Link } from '@/libs/i18n/navigation';
import { SITE_URL } from '@/libs/seo/site';
import type { DesktopDownloadKey, DesktopDownloads } from '@/libs/utils/desktop-downloads';
import { detectInterceptDeviceKind, type InterceptDeviceKind } from '@/libs/utils/sealos-deeplink';
import { cn } from '@/libs/utils/styling';

type ClientPlatform = {
	device: InterceptDeviceKind;
	preferredKey: DesktopDownloadKey;
	preferredLabel: string;
	trackSuffix: string;
};

function detectClientPlatform(): ClientPlatform {
	if (typeof navigator === 'undefined') {
		return { device: 'other', preferredKey: 'macArm64', preferredLabel: '下载 macOS 版', trackSuffix: 'mac_arm64' };
	}
	const device = detectInterceptDeviceKind(
		navigator.userAgent || '',
		navigator.platform || '',
		navigator.maxTouchPoints || 0,
	);
	if (device === 'windows') {
		return {
			device,
			preferredKey: 'windows',
			preferredLabel: '下载 Windows 版 (.exe)',
			trackSuffix: 'windows',
		};
	}
	if (device === 'mac') {
		// Modern macOS browsers freeze "Intel Mac OS X" in userAgent on Apple Silicon too,
		// so default to Apple Silicon (matching DownloadButtons) and refine via UA-CH when available.
		return {
			device,
			preferredKey: 'macArm64',
			preferredLabel: '下载 macOS Apple 芯片版 (.dmg)',
			trackSuffix: 'mac_arm64',
		};
	}
	return { device, preferredKey: 'macArm64', preferredLabel: '下载 Sealos', trackSuffix: 'default' };
}

function useDetectedClientPlatform(): ClientPlatform | null {
	const [client, setClient] = React.useState<ClientPlatform | null>(null);

	React.useEffect(() => {
		const initial = detectClientPlatform();
		setClient(initial);
		if (initial.device !== 'mac') return;
		const uaData = (
			navigator as Navigator & {
				userAgentData?: { getHighEntropyValues?: (hints: string[]) => Promise<{ architecture?: string }> };
			}
		).userAgentData;
		if (!uaData?.getHighEntropyValues) return;
		let active = true;
		uaData
			.getHighEntropyValues(['architecture'])
			.then(({ architecture }) => {
				if (!active || architecture !== 'x86') return;
				setClient({
					device: 'mac',
					preferredKey: 'macX64',
					preferredLabel: '下载 macOS Intel 版 (.dmg)',
					trackSuffix: 'mac_x64',
				});
			})
			.catch(() => {});
		return () => {
			active = false;
		};
	}, []);

	return client;
}

function buildAbsoluteShareUrl(downloadsHref: string): string {
	if (downloadsHref.startsWith('http://') || downloadsHref.startsWith('https://')) {
		return downloadsHref;
	}
	return `${SITE_URL}${downloadsHref.startsWith('/') ? downloadsHref : `/${downloadsHref}`}`;
}

export function H1InContentDownloadCard({
	label,
	downloads,
	downloadsHref,
	templateSlug,
	secondaryHref,
	secondaryLabel,
}: {
	label: string;
	downloads: DesktopDownloads;
	downloadsHref: string;
	templateSlug?: string;
	secondaryHref: string;
	secondaryLabel: string;
}) {
	const client = useDetectedClientPlatform();
	const [copyState, setCopyState] = React.useState<'idle' | 'copied' | 'failed'>('idle');
	const timerRef = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

	React.useEffect(() => {
		return () => clearTimeout(timerRef.current);
	}, []);

	const isMobile = client?.device === 'mobile';
	// Wait until client platform detection completes before exposing a direct installer link
	// so Windows visitors never hit a pre-hydration macOS .dmg and mobile avoids swapping CTA types.
	const installerHref = client
		? (downloads[client.preferredKey] ?? downloads.macArm64 ?? downloads.windows ?? downloads.macX64)
		: undefined;
	const shareUrl = buildAbsoluteShareUrl(downloadsHref);

	const handleMobileCopy = async () => {
		clearTimeout(timerRef.current);
		if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
			setCopyState('failed');
			return;
		}
		try {
			await navigator.clipboard.writeText(shareUrl);
			setCopyState('copied');
			timerRef.current = setTimeout(() => setCopyState('idle'), 2400);
		} catch {
			setCopyState('failed');
		}
	};

	return (
		<aside
			aria-label={`一键部署 ${label}`}
			data-h1-exp='inline-card'
			className='border-border my-8 rounded-2xl border bg-zinc-50/90 p-5 sm:p-6'
		>
			<div className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'>
				<div className='min-w-0 flex-1'>
					<p className='text-brand text-xs font-medium'>首次下载登录并完成实名，赠 ¥10 余额</p>
					<p className='text-foreground mt-1 text-base font-semibold leading-snug'>
						免配环境一键上线 {label}
					</p>
					<p className='text-muted-foreground mt-1 text-xs leading-relaxed sm:text-sm'>
						{isMobile
							? '手机端不便直接安装包，复制链接发到微信文件传输助手，回到电脑打开即可安装。'
							: '自动配置公网 HTTPS 与持久化存储，按小时按量计费、暂停不计费。'}
					</p>
				</div>

				<div className='flex shrink-0 flex-wrap items-center gap-2.5'>
					{isMobile ? (
						<>
							<button
								type='button'
								onClick={handleMobileCopy}
								data-track='cta_click'
								data-track-label='h1_mobile_copy_link'
								className='bg-[#171717] hover:bg-black active:bg-black inline-flex h-10 cursor-pointer items-center justify-center rounded-full px-5 text-xs font-medium text-white transition-colors sm:text-sm'
							>
								{copyState === 'copied'
									? '已复制，去电脑或微信打开'
									: copyState === 'failed'
										? '请复制链接到电脑打开'
										: '复制电脑端下载链接'}
							</button>
							<a
								href={secondaryHref}
								className='border-border text-foreground hover:border-brand inline-flex h-10 items-center justify-center rounded-full border bg-white px-4 text-xs font-medium transition-colors'
							>
								{secondaryLabel}
							</a>
						</>
					) : client && installerHref ? (
						<>
							<a
								href={installerHref}
								download
								data-desktop-download=''
								data-template-slug={templateSlug}
								data-track-label={`h1_inline_installer_${client.trackSuffix}`}
								className='bg-[#171717] hover:bg-black active:bg-black inline-flex h-10 items-center justify-center rounded-full px-5 text-xs font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff] sm:text-sm'
							>
								{client.preferredLabel}
							</a>
							<Link
								href={downloadsHref}
								data-track='cta_click'
								data-track-label='h1_inline_all_platforms'
								className='border-border text-foreground hover:border-brand hover:text-brand inline-flex h-10 items-center justify-center rounded-full border bg-white px-4 text-xs font-medium transition-colors'
							>
								全部版本
							</Link>
						</>
					) : (
						<Link
							href={downloadsHref}
							data-track='cta_click'
							data-track-label='h1_inline_downloads'
							className='bg-[#171717] hover:bg-black active:bg-black inline-flex h-10 items-center justify-center rounded-full px-5 text-xs font-medium text-white transition-colors sm:text-sm'
						>
							下载 Sealos
						</Link>
					)}
				</div>
			</div>
		</aside>
	);
}

export function H1DesktopStickyBar({
	label,
	downloads,
	downloadsHref,
	templateSlug,
}: {
	label: string;
	downloads: DesktopDownloads;
	downloadsHref: string;
	templateSlug?: string;
}) {
	const client = useDetectedClientPlatform();
	const [visible, setVisible] = React.useState(false);
	const [dismissed, setDismissed] = React.useState(false);

	React.useEffect(() => {
		const updateVisibility = () => {
			const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
			if (maxScroll <= 0) return;
			setVisible(window.scrollY / maxScroll >= 0.35);
		};
		updateVisibility();
		window.addEventListener('scroll', updateVisibility, { passive: true });
		window.addEventListener('resize', updateVisibility, { passive: true });
		return () => {
			window.removeEventListener('scroll', updateVisibility);
			window.removeEventListener('resize', updateVisibility);
		};
	}, []);

	if (dismissed) return null;
	const showBar = visible && client !== null && client.device !== 'mobile';
	const installerHref = client
		? (downloads[client.preferredKey] ?? downloads.macArm64 ?? downloads.windows ?? downloads.macX64)
		: undefined;

	return (
		<aside
			aria-label='快速下载悬浮栏'
			aria-hidden={!showBar}
			data-h1-exp='desktop-sticky-bar'
			data-visible={showBar ? 'true' : 'false'}
			className={cn(
				'border-border fixed inset-x-0 bottom-0 z-40 hidden border-t bg-white/95 px-6 py-3 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] backdrop-blur-md transition-all duration-200 lg:block',
				showBar ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-full opacity-0',
			)}
		>
			<div className='mx-auto flex max-w-5xl items-center justify-between gap-4'>
				<div className='min-w-0 flex-1'>
					<p className='text-foreground truncate text-sm font-semibold'>
						{label} 免配环境一键上线 — 下载 Sealos
					</p>
					<p className='text-muted-foreground text-xs'>首次下载登录并完成实名，赠 ¥10 余额</p>
				</div>
				<div className='flex shrink-0 items-center gap-2.5'>
					{client && installerHref ? (
						<a
							href={installerHref}
							download
							tabIndex={showBar ? undefined : -1}
							data-desktop-download=''
							data-template-slug={templateSlug}
							data-track-label={`h1_sticky_installer_${client.trackSuffix}`}
							className='bg-[#171717] hover:bg-black active:bg-black inline-flex h-9 items-center justify-center rounded-full px-5 text-xs font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
						>
							{client.preferredLabel}
						</a>
					) : (
						<Link
							href={downloadsHref}
							tabIndex={showBar ? undefined : -1}
							data-track='cta_click'
							data-track-label='h1_sticky_downloads'
							className='bg-[#171717] hover:bg-black active:bg-black inline-flex h-9 items-center justify-center rounded-full px-5 text-xs font-medium text-white transition-colors'
						>
							下载 Sealos
						</Link>
					)}
					<button
						type='button'
						tabIndex={showBar ? undefined : -1}
						aria-label='关闭下载提示条'
						onClick={() => setDismissed(true)}
						className='text-muted-foreground hover:text-foreground inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-sm transition-colors'
					>
						×
					</button>
				</div>
			</div>
		</aside>
	);
}
