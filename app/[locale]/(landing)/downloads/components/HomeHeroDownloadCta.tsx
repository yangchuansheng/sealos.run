'use client';

import React from 'react';
import { ArrowUpRightIcon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import {
	type DesktopDownloadKey,
	type DesktopDownloads,
	getDirectDesktopDownloadItems,
} from '@/libs/utils/desktop-downloads';
import { detectInterceptDeviceKind, type InterceptDeviceKind } from '@/libs/utils/sealos-deeplink';
import styles from '../sections/DownloadContent.module.css';

type MacArchState = 'arm64' | 'x64' | 'pending' | 'unknown';

type DetectedClient = {
	device: InterceptDeviceKind;
	macArch?: MacArchState;
};

function detectInitialClient(): DetectedClient {
	if (typeof navigator === 'undefined') return { device: 'other' };
	const device = detectInterceptDeviceKind(
		navigator.userAgent || '',
		navigator.platform || '',
		navigator.maxTouchPoints || 0,
	);
	if (device === 'mac') {
		const nav = navigator as Navigator & {
			userAgentData?: { getHighEntropyValues?: (hints: string[]) => Promise<{ architecture?: string }> };
		};
		return {
			device,
			macArch: typeof nav.userAgentData?.getHighEntropyValues === 'function' ? 'pending' : 'unknown',
		};
	}
	return { device };
}

function PlatformIcon({ platform }: { platform: 'mac' | 'windows' }) {
	return platform === 'mac' ? (
		<svg
			aria-hidden='true'
			viewBox='0 0 18 20'
			width='17'
			height='19'
			fill='currentColor'
		>
			<path d='M13.2 3.2C14 2.3 14.3 1.2 14.2 0c-1.1.1-2.3.8-3 1.6-.7.8-1.2 1.9-1.1 3 1.2.1 2.3-.5 3.1-1.4ZM16.7 14.6c-.4 1-1 2-1.7 3-1 1.3-1.9 2.4-3.2 2.4-1.2 0-1.6-.8-3.1-.8s-2 .8-3.2.8C4.2 20 3.3 18.9 2.4 17.6.2 14.5-.7 8.8 1.6 6.3c1-1.1 2.3-1.7 3.7-1.7 1.2 0 2.3.8 3.1.8s2.2-1 3.7-.8c1.3 0 2.7.7 3.5 1.8-3.1 1.9-2.6 6.2 1.1 8.2Z' />
		</svg>
	) : (
		<svg
			aria-hidden='true'
			viewBox='0 0 18 18'
			width='16'
			height='16'
			fill='currentColor'
		>
			<path d='M0 2.5 7.5 1.4v7H0Zm8.5-1.2L18 0v8.4H8.5ZM0 9.5h7.5v7.1L0 15.5Zm8.5 0H18V18l-9.5-1.3Z' />
		</svg>
	);
}

function DownloadRewardIcon() {
	return (
		<svg
			aria-hidden='true'
			viewBox='0 0 16 16'
			width='14'
			height='14'
			fill='none'
			stroke='currentColor'
			strokeWidth='1.5'
			strokeLinecap='round'
			strokeLinejoin='round'
		>
			<rect
				x='2'
				y='5.5'
				width='12'
				height='3'
				rx='0.75'
			/>
			<path d='M3.25 8.5V13a1 1 0 0 0 1 1h7.5a1 1 0 0 0 1-1V8.5' />
			<path d='M8 5.5V14' />
			<path d='M8 5.5H5.5a1.5 1.5 0 1 1 0-3C7.25 2.5 8 5.5 8 5.5Z' />
			<path d='M8 5.5h2.5a1.5 1.5 0 1 0 0-3C8.75 2.5 8 5.5 8 5.5Z' />
		</svg>
	);
}

const DIRECT_TRACK_LABELS: Record<DesktopDownloadKey, string> = {
	macArm64: 'home_hero_direct_mac_arm64',
	macX64: 'home_hero_direct_mac_x64',
	windows: 'home_hero_direct_windows',
};

export function HomeHeroDownloadCta({
	downloads,
	enabled,
	webConsoleHref,
}: {
	downloads: DesktopDownloads;
	enabled: boolean;
	webConsoleHref: string;
}) {
	const [client, setClient] = React.useState<DetectedClient | null>(null);

	React.useEffect(() => {
		const initial = detectInitialClient();
		setClient(initial);
		if (initial.device !== 'mac' || initial.macArch !== 'pending') return;

		let cancelled = false;
		const nav = navigator as Navigator & {
			userAgentData?: { getHighEntropyValues?: (hints: string[]) => Promise<{ architecture?: string }> };
		};
		nav.userAgentData
			?.getHighEntropyValues?.(['architecture'])
			.then((values) => {
				if (cancelled) return;
				const arch = (values.architecture || '').toLowerCase();
				if (arch === 'x86') {
					setClient({ device: 'mac', macArch: 'x64' });
				} else if (arch === 'arm') {
					setClient({ device: 'mac', macArch: 'arm64' });
				} else {
					setClient({ device: 'mac', macArch: 'unknown' });
				}
			})
			.catch(() => {
				if (!cancelled) {
					setClient({ device: 'mac', macArch: 'unknown' });
				}
			});

		return () => {
			cancelled = true;
		};
	}, []);

	const preferMacX64 = client?.macArch === 'x64' && Boolean(downloads.macX64);
	const showInlineMacIntelOption =
		enabled &&
		client?.device === 'mac' &&
		client.macArch === 'unknown' &&
		Boolean(downloads.macArm64) &&
		Boolean(downloads.macX64);
	const macHref = preferMacX64 ? downloads.macX64 : (downloads.macArm64 ?? downloads.macX64);
	const winHref = downloads.windows;
	const directDownloads = getDirectDesktopDownloadItems(downloads, enabled);

	const isMobile = client?.device === 'mobile';
	const preferMac = client?.device === 'mac' && Boolean(macHref);
	const primaryDownload = isMobile
		? null
		: preferMac
			? {
					platform: 'mac' as const,
					href: macHref,
					platformHint: preferMacX64 ? 'macOS Intel 芯片' : downloads.macArm64 ? 'macOS Apple 芯片' : 'macOS',
					trackLabel: preferMacX64
						? 'home_hero_download_mac_x64'
						: downloads.macArm64
							? 'home_hero_download_mac_arm64'
							: 'home_hero_download_mac_x64',
				}
			: winHref
				? {
						platform: 'windows' as const,
						href: winHref,
						platformHint: client?.device === 'windows' ? 'Windows 64 位' : null,
						trackLabel: 'home_hero_download_windows',
					}
				: macHref
					? {
							platform: 'mac' as const,
							href: macHref,
							platformHint: downloads.macArm64 ? 'macOS Apple 芯片' : 'macOS',
							trackLabel: downloads.macArm64
								? 'home_hero_download_mac_arm64'
								: 'home_hero_download_mac_x64',
						}
					: null;

	return (
		<div className={styles['downloadControls']}>
			<div className={styles['heroPrimaryActions']}>
				{enabled && primaryDownload?.href ? (
					<a
						href={primaryDownload.href}
						download
						data-desktop-download=''
						data-track-label={primaryDownload.trackLabel}
						className={styles['heroPrimaryDownload']}
					>
						<PlatformIcon platform={primaryDownload.platform} />
						<span>下载 Sealos</span>
						{primaryDownload.platformHint && (
							<span className={styles['heroPrimaryHint']}>{primaryDownload.platformHint}</span>
						)}
					</a>
				) : (
					<Link
						href='/downloads'
						data-track='cta_click'
						data-track-label='home_hero_downloads_page'
						className={styles['heroPrimaryDownload']}
					>
						<span>下载 Sealos</span>
					</Link>
				)}

				{showInlineMacIntelOption && downloads.macX64 && (
					<a
						href={downloads.macX64}
						download
						data-desktop-download=''
						data-track-label='home_hero_download_mac_x64'
						className={styles['heroSecondaryWebLogin']}
					>
						<PlatformIcon platform='mac' />
						<span>Mac (Intel 芯片)</span>
					</a>
				)}

				<a
					href={webConsoleHref}
					target='_blank'
					rel='noopener noreferrer'
					data-track='cta_click'
					data-track-label='home_hero_web_login'
					data-web-intercept='bypass'
					className={styles['heroSecondaryWebLogin']}
				>
					<span>网页登录</span>
					<Icon
						src={ArrowUpRightIcon}
						className='size-4'
						aria-hidden
					/>
				</a>
			</div>

			<p className={styles['downloadReward']}>
				<DownloadRewardIcon />
				<span>
					首次下载登录并完成实名，赠 <strong className={styles['downloadRewardAmount']}>¥10</strong> 余额
				</span>
			</p>

			{directDownloads.length > 0 && (
				<nav
					aria-label='各平台直链下载'
					className={styles['heroDirectRow']}
				>
					<span className={styles['heroDirectLabel']}>直接下载：</span>
					{directDownloads.map((item) => (
						<a
							key={item.key}
							href={item.href}
							download
							data-desktop-download=''
							data-track-label={DIRECT_TRACK_LABELS[item.key]}
							className={styles['heroDirectLink']}
						>
							{item.label}
						</a>
					))}
					<Link
						href='/downloads'
						data-track='cta_click'
						data-track-label='home_hero_all_downloads'
						className={styles['heroDirectAllLink']}
					>
						全部安装包 →
					</Link>
				</nav>
			)}

			{enabled && (!macHref || !winHref) && (
				<p className={styles['downloadUnavailable']}>
					{!macHref && !winHref
						? '下载地址暂时不可用，请稍后刷新重试。'
						: `${!macHref ? 'Mac' : 'Windows'} 下载暂时不可用，请稍后刷新重试。`}
				</p>
			)}
		</div>
	);
}
