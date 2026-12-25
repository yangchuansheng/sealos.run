'use client';

import { Tooltip } from 'radix-ui';
import React from 'react';
import { ChevronDownIcon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';
import { Link, usePathname } from '@/libs/i18n/navigation';
import type { DesktopDownloads } from '@/libs/utils/desktop-downloads';
import { detectInterceptDeviceKind, type InterceptDeviceKind } from '@/libs/utils/sealos-deeplink';
import { cn } from '@/libs/utils/styling';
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
	trackLabelPrefix,
}: {
	downloads: DesktopDownloads;
	enabled: boolean;
	showReward?: boolean;
	align?: 'center' | 'start';
	trackLabelPrefix: string;
}) {
	const macUrl = downloads.macArm64 ?? downloads.macX64;
	const controlsClassName =
		align === 'start'
			? `${styles['downloadControls']} ${styles['downloadControlsStart']}`
			: styles['downloadControls'];
	const [macMenuOpen, setMacMenuOpen] = React.useState(false);
	const menuId = React.useId();
	const wrapperRef = React.useRef<HTMLDivElement>(null);
	const triggerRef = React.useRef<HTMLButtonElement>(null);
	const menuRef = React.useRef<HTMLDivElement>(null);
	const openedByHoverOnlyRef = React.useRef(false);
	const closeTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	const [clientDevice, setClientDevice] = React.useState<InterceptDeviceKind>('other');

	React.useEffect(() => {
		setClientDevice(
			detectInterceptDeviceKind(
				navigator.userAgent || '',
				navigator.platform || '',
				navigator.maxTouchPoints || 0,
			),
		);
	}, []);

	const isMobile = clientDevice === 'mobile';

	const cancelClose = React.useCallback(() => clearTimeout(closeTimer.current), []);

	const getEnabledMenuItems = React.useCallback((): HTMLElement[] => {
		if (!menuRef.current) return [];
		return Array.from(
			menuRef.current.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])'),
		);
	}, []);

	const focusMenuItem = React.useCallback(
		(position: 'first' | 'last') => {
			requestAnimationFrame(() => {
				const items = getEnabledMenuItems();
				if (items.length === 0) return;
				const target = position === 'first' ? items[0] : items[items.length - 1];
				target?.focus();
			});
		},
		[getEnabledMenuItems],
	);

	const openOnMouseHover = (event: React.PointerEvent) => {
		if (event.pointerType !== 'mouse') return;
		cancelClose();
		setMacMenuOpen((prev) => {
			if (!prev) {
				openedByHoverOnlyRef.current = true;
			}
			return true;
		});
	};

	const scheduleClose = (event: React.PointerEvent) => {
		if (event.pointerType !== 'mouse') return;
		cancelClose();
		closeTimer.current = setTimeout(() => {
			openedByHoverOnlyRef.current = false;
			setMacMenuOpen(false);
		}, 250);
	};

	const closeOnBlurOutside = (event: React.FocusEvent) => {
		if (!wrapperRef.current?.contains(event.relatedTarget as Node | null)) {
			openedByHoverOnlyRef.current = false;
			setMacMenuOpen(false);
		}
	};

	const handleTriggerClick = () => {
		cancelClose();
		if (openedByHoverOnlyRef.current) {
			openedByHoverOnlyRef.current = false;
			setMacMenuOpen(true);
			return;
		}
		setMacMenuOpen((open) => !open);
	};

	const handleTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
		if (event.key === 'ArrowDown') {
			event.preventDefault();
			cancelClose();
			openedByHoverOnlyRef.current = false;
			setMacMenuOpen(true);
			focusMenuItem('first');
		} else if (event.key === 'ArrowUp') {
			event.preventDefault();
			cancelClose();
			openedByHoverOnlyRef.current = false;
			setMacMenuOpen(true);
			focusMenuItem('last');
		} else if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			cancelClose();
			openedByHoverOnlyRef.current = false;
			setMacMenuOpen((open) => {
				const next = !open;
				if (next) {
					focusMenuItem('first');
				}
				return next;
			});
		} else if (event.key === 'Escape' && macMenuOpen) {
			event.preventDefault();
			openedByHoverOnlyRef.current = false;
			setMacMenuOpen(false);
			triggerRef.current?.focus();
		}
	};

	const handleMenuKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
		if (event.key === 'Escape') {
			event.preventDefault();
			openedByHoverOnlyRef.current = false;
			setMacMenuOpen(false);
			triggerRef.current?.focus();
			return;
		}
		const items = getEnabledMenuItems();
		if (items.length === 0) return;
		const currentIndex =
			document.activeElement instanceof HTMLAnchorElement ? items.indexOf(document.activeElement) : -1;
		if (event.key === 'ArrowDown') {
			event.preventDefault();
			const nextIndex = currentIndex >= 0 ? (currentIndex + 1) % items.length : 0;
			items[nextIndex]?.focus();
		} else if (event.key === 'ArrowUp') {
			event.preventDefault();
			const prevIndex = currentIndex >= 0 ? (currentIndex - 1 + items.length) % items.length : items.length - 1;
			items[prevIndex]?.focus();
		} else if (event.key === 'Home') {
			event.preventDefault();
			items[0]?.focus();
		} else if (event.key === 'End') {
			event.preventDefault();
			items[items.length - 1]?.focus();
		}
	};

	React.useEffect(() => () => clearTimeout(closeTimer.current), []);
	React.useEffect(() => {
		if (!macMenuOpen) return;
		const handlePointerDown = (event: PointerEvent) => {
			if (!wrapperRef.current?.contains(event.target as Node)) {
				openedByHoverOnlyRef.current = false;
				setMacMenuOpen(false);
			}
		};
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				const shouldRestoreFocus = wrapperRef.current?.contains(document.activeElement);
				openedByHoverOnlyRef.current = false;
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
			<div
				className={controlsClassName}
				data-download-device={clientDevice}
			>
				<div className={isMobile ? 'block' : 'hidden'}>
					<MobileDownloadLink />
				</div>
				<div className={isMobile ? 'hidden' : 'block'}>
					<Tooltip.Provider delayDuration={200}>
						<div className={cn(styles['downloadButtons'], 'flex')}>
							{(['Mac', 'Windows'] as const).map((platform) => (
								<Tooltip.Root key={platform}>
									<Tooltip.Trigger asChild>
										<span className={styles['disabledDownload']}>
											<button
												type='button'
												aria-label={`${platform} 版下载暂不可用`}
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
											当前安装包信息更新中，请稍后手动刷新页面
										</Tooltip.Content>
									</Tooltip.Portal>
								</Tooltip.Root>
							))}
						</div>
					</Tooltip.Provider>
				</div>
			</div>
		);
	}

	return (
		<div
			className={controlsClassName}
			data-download-device={clientDevice}
		>
			<div className={isMobile ? 'block' : 'hidden'}>
				<MobileDownloadLink />
			</div>
			<div className={cn(styles['downloadButtons'], isMobile ? 'hidden' : 'flex')}>
				{macUrl ? (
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
							aria-controls={menuId}
							onPointerEnter={openOnMouseHover}
							onPointerLeave={scheduleClose}
							onBlur={closeOnBlurOutside}
							onClick={handleTriggerClick}
							onKeyDown={handleTriggerKeyDown}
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
							id={menuId}
							ref={menuRef}
							role='menu'
							aria-label='选择 Mac 芯片版本'
							aria-hidden={!macMenuOpen}
							className={styles['macDownloadMenu']}
							onPointerEnter={openOnMouseHover}
							onPointerLeave={scheduleClose}
							onBlur={closeOnBlurOutside}
							onKeyDown={handleMenuKeyDown}
							onClick={() => {
								openedByHoverOnlyRef.current = false;
								setMacMenuOpen(false);
								triggerRef.current?.focus();
							}}
						>
							{[
								{
									label: 'Apple 芯片',
									url: downloads.macArm64,
									trackLabel: `${trackLabelPrefix}_mac_arm64`,
								},
								{
									label: 'Intel 芯片',
									url: downloads.macX64,
									trackLabel: `${trackLabelPrefix}_mac_x64`,
								},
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
				) : (
					<span className={styles['disabledDownload']}>
						<button
							type='button'
							disabled
							aria-disabled='true'
						>
							<DownloadPlatformIcon platform='Mac' />
							Mac 版下载（暂不可用）
						</button>
					</span>
				)}
				{downloads.windows ? (
					<a
						href={downloads.windows}
						download
						data-desktop-download=''
						data-track-label={`${trackLabelPrefix}_windows`}
						aria-label='Windows 版下载'
					>
						<DownloadPlatformIcon platform='Windows' />
						Windows 版下载
					</a>
				) : (
					<span className={styles['disabledDownload']}>
						<button
							type='button'
							disabled
							aria-disabled='true'
						>
							<DownloadPlatformIcon platform='Windows' />
							Windows 版下载（暂不可用）
						</button>
					</span>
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
				<output className={styles['downloadUnavailable']}>当前安装包信息更新中，请稍后手动刷新页面</output>
			)}
		</div>
	);
}

function MobileDownloadLink() {
	const pathname = usePathname();
	const from = pathname && pathname !== '/downloads' ? `?from=${encodeURIComponent(pathname)}` : '';

	return (
		<Link
			href={`/downloads${from}`}
			data-track='cta_click'
			data-track-label='mobile_downloads_guide'
			className='bg-[#171717] hover:bg-black active:bg-black inline-flex min-h-11 items-center justify-center rounded-full px-6 text-sm font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
		>
			在电脑上下载 Sealos
		</Link>
	);
}
