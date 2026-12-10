'use client';

import { Tooltip } from 'radix-ui';
import React from 'react';
import { ChevronDownIcon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';
import type { DesktopDownloads } from '@/libs/utils/desktop-downloads';
import styles from '../sections/DownloadContent.module.css';

function DownloadPlatformIcon({ platform }: { platform: 'Mac' | 'Windows' }) {
	return platform === 'Mac' ? (
		<svg
			aria-hidden='true'
			viewBox='0 0 18 20'
			width='18'
			height='20'
			fill='currentColor'
		>
			<path d='M13.2 3.2C14 2.3 14.3 1.2 14.2 0c-1.1.1-2.3.8-3 1.6-.7.8-1.2 1.9-1.1 3 1.2.1 2.3-.5 3.1-1.4ZM16.7 14.6c-.4 1-1 2-1.7 3-1 1.3-1.9 2.4-3.2 2.4-1.2 0-1.6-.8-3.1-.8s-2 .8-3.2.8C4.2 20 3.3 18.9 2.4 17.6.2 14.5-.7 8.8 1.6 6.3c1-1.1 2.3-1.7 3.7-1.7 1.2 0 2.3.8 3.1.8s2.2-1 3.7-.8c1.3 0 2.7.7 3.5 1.8-3.1 1.9-2.6 6.2 1.1 8.2Z' />
		</svg>
	) : (
		<svg
			aria-hidden='true'
			viewBox='0 0 18 18'
			width='18'
			height='18'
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

export function DownloadButtons({
	downloads,
	enabled,
	showReward = false,
	align = 'center',
}: {
	downloads: DesktopDownloads;
	enabled: boolean;
	showReward?: boolean;
	align?: 'center' | 'start';
}) {
	const macUrl = downloads.macArm64 ?? downloads.macX64;
	const controlsClassName =
		align === 'start'
			? `${styles['downloadControls']} ${styles['downloadControlsStart']}`
			: styles['downloadControls'];
	const [macMenuOpen, setMacMenuOpen] = React.useState(false);
	const wrapperRef = React.useRef<HTMLDivElement>(null);
	const triggerRef = React.useRef<HTMLButtonElement>(null);
	const lastPointerType = React.useRef<string>('');
	const closeTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	const cancelClose = () => clearTimeout(closeTimer.current);
	const openOnMouseHover = (event: React.PointerEvent) => {
		if (event.pointerType !== 'mouse') return;
		cancelClose();
		setMacMenuOpen(true);
	};
	const scheduleClose = (event: React.PointerEvent) => {
		if (event.pointerType !== 'mouse') return;
		cancelClose();
		closeTimer.current = setTimeout(() => setMacMenuOpen(false), 250);
	};
	const closeOnBlurOutside = (event: React.FocusEvent) => {
		if (!wrapperRef.current?.contains(event.relatedTarget as Node | null)) {
			setMacMenuOpen(false);
		}
	};
	React.useEffect(() => () => clearTimeout(closeTimer.current), []);
	React.useEffect(() => {
		if (!macMenuOpen) return;
		const handlePointerDown = (event: PointerEvent) => {
			if (!wrapperRef.current?.contains(event.target as Node)) {
				setMacMenuOpen(false);
			}
		};
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				const shouldRestoreFocus = wrapperRef.current?.contains(document.activeElement);
				setMacMenuOpen(false);
				if (shouldRestoreFocus) {
					triggerRef.current?.focus();
				}
			}
		};
		document.addEventListener('pointerdown', handlePointerDown);
		document.addEventListener('keydown', handleKeyDown);
		return () => {
			document.removeEventListener('pointerdown', handlePointerDown);
			document.removeEventListener('keydown', handleKeyDown);
		};
	}, [macMenuOpen]);
	if (!enabled) {
		return (
			<div className={controlsClassName}>
				<Tooltip.Provider delayDuration={200}>
					<div className={styles['downloadButtons']}>
						{(['Mac', 'Windows'] as const).map((platform) => (
							<Tooltip.Root key={platform}>
								<Tooltip.Trigger asChild>
									<span className={styles['disabledDownload']}>
										<button
											type='button'
											aria-label={`${platform} 版下载，10 月 24 日开放下载`}
											disabled
										>
											<DownloadPlatformIcon platform={platform} />
											{platform} 版下载
										</button>
									</span>
								</Tooltip.Trigger>
								<Tooltip.Portal>
									<Tooltip.Content
										side='top'
										sideOffset={10}
										className={styles['downloadTooltip']}
									>
										10 月 24 日开放下载，敬请期待
									</Tooltip.Content>
								</Tooltip.Portal>
							</Tooltip.Root>
						))}
					</div>
				</Tooltip.Provider>
			</div>
		);
	}

	return (
		<div className={controlsClassName}>
			<div className={styles['downloadButtons']}>
				{macUrl && (
					<div
						ref={wrapperRef}
						className={styles['macDownloadWrapper']}
						data-open={macMenuOpen ? 'true' : 'false'}
					>
						<button
							ref={triggerRef}
							type='button'
							aria-label='Mac 版下载，选择芯片'
							aria-haspopup='menu'
							aria-expanded={macMenuOpen}
							onPointerEnter={openOnMouseHover}
							onPointerLeave={scheduleClose}
							onBlur={closeOnBlurOutside}
							onPointerDown={(event) => {
								lastPointerType.current = event.pointerType;
								if (event.pointerType === 'mouse') {
									cancelClose();
									setMacMenuOpen(true);
								}
							}}
							onClick={() => {
								if (lastPointerType.current === 'mouse') {
									lastPointerType.current = '';
									return;
								}
								lastPointerType.current = '';
								cancelClose();
								setMacMenuOpen((open) => !open);
							}}
						>
							<DownloadPlatformIcon platform='Mac' />
							Mac 版下载
							<Icon
								src={ChevronDownIcon}
								className={`size-4 ${styles['macDownloadChevron']}`}
								aria-hidden
							/>
						</button>
						<div
							role='menu'
							aria-label='选择 Mac 芯片版本'
							aria-hidden={!macMenuOpen}
							className={styles['macDownloadMenu']}
							onPointerEnter={openOnMouseHover}
							onPointerLeave={scheduleClose}
							onBlur={closeOnBlurOutside}
							onClick={() => setMacMenuOpen(false)}
						>
							{[
								{ label: 'Apple 芯片', url: downloads.macArm64, trackLabel: 'download_btn_mac_arm64' },
								{ label: 'Intel 芯片', url: downloads.macX64, trackLabel: 'download_btn_mac_x64' },
							].map(({ label, url, trackLabel }) =>
								url ? (
									<a
										key={label}
										role='menuitem'
										tabIndex={macMenuOpen ? 0 : -1}
										href={url}
										download
										data-desktop-download=''
										data-track-label={trackLabel}
										className={styles['macDownloadItem']}
									>
										{label}
									</a>
								) : (
									<span
										key={label}
										role='menuitem'
										aria-disabled='true'
										tabIndex={-1}
										className={styles['macDownloadItemDisabled']}
									>
										{label}
										<span>暂不可用</span>
									</span>
								),
							)}
						</div>
					</div>
				)}
				{downloads.windows && (
					<a
						href={downloads.windows}
						download
						data-desktop-download=''
						data-track-label='download_btn_windows'
						aria-label='Windows 版下载'
					>
						<DownloadPlatformIcon platform='Windows' />
						Windows 版下载
					</a>
				)}
			</div>
			{showReward && (
				<p className={styles['downloadReward']}>
					<DownloadRewardIcon />
					<span>
						首次下载登录并完成实名，赠 <strong className={styles['downloadRewardAmount']}>¥10</strong> 余额
					</span>
				</p>
			)}
			{(!macUrl || !downloads.windows) && (
				<p className={styles['downloadUnavailable']}>
					{!macUrl && !downloads.windows
						? '下载地址暂时不可用，请稍后刷新重试。'
						: `${!macUrl ? 'Mac' : 'Windows'} 下载暂时不可用，请稍后刷新重试。`}
				</p>
			)}
		</div>
	);
}
