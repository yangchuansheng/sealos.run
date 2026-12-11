'use client';

import { useSearchParams } from 'next/navigation';
import React from 'react';
import { ChevronDownIcon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { dispatchAcquisitionEvent } from '@/libs/utils/acquisition-events';
import { type DesktopDownloadKey, type DesktopReleaseInfo, formatReleaseDateZh } from '@/libs/utils/desktop-downloads';
import {
	buildSealosTemplateDeeplink,
	detectInterceptDeviceKind,
	type InterceptDeviceKind,
	sanitizeTemplateName,
} from '@/libs/utils/sealos-deeplink';
import { cn } from '@/libs/utils/styling';

const MISSING_MANIFEST_NOTICE = '当前安装包信息更新中，请稍后手动刷新页面';
const INVALID_TEMPLATE_NOTICE = '未找到对应模板，可下载 Sealos 后在应用商店搜索';

type MacArchState = 'arm64' | 'x64' | 'pending' | 'unknown';

type DetectedClient = {
	device: InterceptDeviceKind;
	macArch?: MacArchState;
};

export type TemplateQueryState =
	| { status: 'none' }
	| { status: 'invalid' }
	| { status: 'valid'; slug: string; title: string };

export function resolveTemplateQueryState(
	rawTemplate: string | null,
	templateTitles?: Record<string, string>,
): TemplateQueryState {
	const trimmed = rawTemplate?.trim() ?? '';
	if (!trimmed) {
		return { status: 'none' };
	}
	const safeTemplate = sanitizeTemplateName(trimmed);
	if (!safeTemplate) {
		return { status: 'invalid' };
	}
	const normalizedKey = safeTemplate.toLowerCase();
	if (templateTitles) {
		if (!Object.hasOwn(templateTitles, normalizedKey)) {
			return { status: 'invalid' };
		}
		const knownTitle = templateTitles[normalizedKey];
		if (typeof knownTitle !== 'string' || !knownTitle) {
			return { status: 'invalid' };
		}
		return { status: 'valid', slug: safeTemplate, title: knownTitle };
	}
	return { status: 'valid', slug: safeTemplate, title: safeTemplate };
}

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

function MacLogo({ className = 'size-4' }: { className?: string }) {
	return (
		<svg
			aria-hidden='true'
			viewBox='0 0 18 20'
			fill='currentColor'
			className={className}
		>
			<path d='M13.2 3.2C14 2.3 14.3 1.2 14.2 0c-1.1.1-2.3.8-3 1.6-.7.8-1.2 1.9-1.1 3 1.2.1 2.3-.5 3.1-1.4ZM16.7 14.6c-.4 1-1 2-1.7 3-1 1.3-1.9 2.4-3.2 2.4-1.2 0-1.6-.8-3.1-.8s-2 .8-3.2.8C4.2 20 3.3 18.9 2.4 17.6.2 14.5-.7 8.8 1.6 6.3c1-1.1 2.3-1.7 3.7-1.7 1.2 0 2.3.8 3.1.8s2.2-1 3.7-.8c1.3 0 2.7.7 3.5 1.8-3.1 1.9-2.6 6.2 1.1 8.2Z' />
		</svg>
	);
}

function WindowsLogo({ className = 'size-3.5' }: { className?: string }) {
	return (
		<svg
			aria-hidden='true'
			viewBox='0 0 18 18'
			fill='currentColor'
			className={className}
		>
			<path d='M0 2.5 7.5 1.4v7H0Zm8.5-1.2L18 0v8.4H8.5ZM0 9.5h7.5v7.1L0 15.5Zm8.5 0H18V18l-9.5-1.3Z' />
		</svg>
	);
}

function DownloadGlyph({ className = 'size-3.5' }: { className?: string }) {
	return (
		<svg
			aria-hidden='true'
			viewBox='0 0 16 16'
			fill='none'
			stroke='currentColor'
			strokeWidth='1.6'
			strokeLinecap='round'
			strokeLinejoin='round'
			className={className}
		>
			<path d='M8 2.5v8' />
			<path d='M4.75 7.75 8 11l3.25-3.25' />
			<path d='M3 13.25h10' />
		</svg>
	);
}

function GiftIcon({ className = 'size-3.5' }: { className?: string }) {
	return (
		<svg
			aria-hidden='true'
			viewBox='0 0 16 16'
			fill='none'
			stroke='currentColor'
			strokeWidth='1.5'
			strokeLinecap='round'
			strokeLinejoin='round'
			className={className}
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

function CopyChecksumButton({ sha512, label }: { sha512: string; label: string }) {
	const [status, setStatus] = React.useState<'idle' | 'copied' | 'failed'>('idle');
	const timerRef = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

	React.useEffect(() => () => clearTimeout(timerRef.current), []);

	const handleCopy = async () => {
		clearTimeout(timerRef.current);
		if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
			setStatus('failed');
			return;
		}
		try {
			await navigator.clipboard.writeText(sha512);
			setStatus('copied');
			timerRef.current = setTimeout(() => setStatus('idle'), 2000);
		} catch {
			setStatus('failed');
		}
	};

	return (
		<>
			<button
				type='button'
				aria-label={`复制 ${label} SHA-512 校验值`}
				onClick={handleCopy}
				className={cn(
					'shrink-0 cursor-pointer rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]',
					status === 'copied'
						? 'border-brand bg-[#171717] text-white'
						: status === 'failed'
							? 'border-amber-300 bg-amber-50 text-amber-800'
							: 'border-zinc-200 bg-white text-zinc-600 hover:border-brand hover:text-brand',
				)}
			>
				{status === 'copied' ? '已复制' : status === 'failed' ? '请手动复制' : '复制'}
			</button>
			<span
				className='sr-only'
				aria-live='polite'
			>
				{status === 'copied'
					? `${label} SHA-512 校验值已复制到剪贴板`
					: status === 'failed'
						? `自动复制不可用，请手动选中上方 ${label} 校验值复制`
						: ''}
			</span>
		</>
	);
}

function MacChipMenu({
	macArmHref,
	macX64Href,
	preferX64,
}: {
	macArmHref?: string;
	macX64Href?: string;
	preferX64: boolean;
}) {
	const [open, setOpen] = React.useState(false);
	const menuId = React.useId();
	const wrapperRef = React.useRef<HTMLDivElement>(null);
	const triggerRef = React.useRef<HTMLButtonElement>(null);
	const menuRef = React.useRef<HTMLDivElement>(null);
	const openedByHoverOnlyRef = React.useRef(false);
	const closeTimerRef = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

	const cancelClose = React.useCallback(() => clearTimeout(closeTimerRef.current), []);

	const getEnabledItems = React.useCallback((): HTMLElement[] => {
		if (!menuRef.current) return [];
		return Array.from(
			menuRef.current.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])'),
		);
	}, []);

	const focusItem = React.useCallback(
		(position: 'first' | 'last') => {
			requestAnimationFrame(() => {
				const items = getEnabledItems();
				if (items.length === 0) return;
				const target = position === 'first' ? items[0] : items[items.length - 1];
				target?.focus();
			});
		},
		[getEnabledItems],
	);

	React.useEffect(() => () => clearTimeout(closeTimerRef.current), []);
	React.useEffect(() => {
		if (!open) return;
		const handlePointerDown = (event: PointerEvent) => {
			if (!wrapperRef.current?.contains(event.target as Node)) {
				openedByHoverOnlyRef.current = false;
				setOpen(false);
			}
		};
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				const shouldRestoreFocus = wrapperRef.current?.contains(document.activeElement);
				openedByHoverOnlyRef.current = false;
				setOpen(false);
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
	}, [open]);

	const handlePointerEnter = (event: React.PointerEvent) => {
		if (event.pointerType !== 'mouse') return;
		cancelClose();
		setOpen((prev) => {
			if (!prev) openedByHoverOnlyRef.current = true;
			return true;
		});
	};

	const handlePointerLeave = (event: React.PointerEvent) => {
		if (event.pointerType !== 'mouse') return;
		cancelClose();
		closeTimerRef.current = setTimeout(() => {
			openedByHoverOnlyRef.current = false;
			setOpen(false);
		}, 250);
	};

	const handleBlur = (event: React.FocusEvent) => {
		if (!wrapperRef.current?.contains(event.relatedTarget as Node | null)) {
			openedByHoverOnlyRef.current = false;
			setOpen(false);
		}
	};

	const handleTriggerClick = () => {
		cancelClose();
		if (openedByHoverOnlyRef.current) {
			openedByHoverOnlyRef.current = false;
			setOpen(true);
			return;
		}
		setOpen((prev) => !prev);
	};

	const handleTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
		if (event.key === 'ArrowDown') {
			event.preventDefault();
			cancelClose();
			openedByHoverOnlyRef.current = false;
			setOpen(true);
			focusItem('first');
		} else if (event.key === 'ArrowUp') {
			event.preventDefault();
			cancelClose();
			openedByHoverOnlyRef.current = false;
			setOpen(true);
			focusItem('last');
		} else if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			cancelClose();
			openedByHoverOnlyRef.current = false;
			setOpen((prev) => {
				const next = !prev;
				if (next) focusItem('first');
				return next;
			});
		} else if (event.key === 'Escape' && open) {
			event.preventDefault();
			openedByHoverOnlyRef.current = false;
			setOpen(false);
			triggerRef.current?.focus();
		}
	};

	const handleMenuKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
		if (event.key === 'Escape') {
			event.preventDefault();
			openedByHoverOnlyRef.current = false;
			setOpen(false);
			triggerRef.current?.focus();
			return;
		}
		const items = getEnabledItems();
		if (items.length === 0) return;
		const currentIndex =
			document.activeElement instanceof HTMLAnchorElement ? items.indexOf(document.activeElement) : -1;
		if (event.key === 'ArrowDown') {
			event.preventDefault();
			items[currentIndex >= 0 ? (currentIndex + 1) % items.length : 0]?.focus();
		} else if (event.key === 'ArrowUp') {
			event.preventDefault();
			items[currentIndex >= 0 ? (currentIndex - 1 + items.length) % items.length : items.length - 1]?.focus();
		} else if (event.key === 'Home') {
			event.preventDefault();
			items[0]?.focus();
		} else if (event.key === 'End') {
			event.preventDefault();
			items[items.length - 1]?.focus();
		}
	};

	const items = preferX64
		? [
				{
					label: 'Intel 芯片 (.dmg)',
					sub: 'x86_64 机型',
					href: macX64Href,
					trackLabel: 'downloads_mac_menu_x64',
				},
				{
					label: 'Apple 芯片 (.dmg)',
					sub: 'M1 / M2 / M3 / M4',
					href: macArmHref,
					trackLabel: 'downloads_mac_menu_arm64',
				},
			]
		: [
				{
					label: 'Apple 芯片 (.dmg)',
					sub: 'M1 / M2 / M3 / M4',
					href: macArmHref,
					trackLabel: 'downloads_mac_menu_arm64',
				},
				{
					label: 'Intel 芯片 (.dmg)',
					sub: 'x86_64 机型',
					href: macX64Href,
					trackLabel: 'downloads_mac_menu_x64',
				},
			];

	return (
		<div
			ref={wrapperRef}
			className='relative inline-flex'
		>
			<button
				ref={triggerRef}
				type='button'
				aria-label='选择 Mac 芯片版本'
				aria-haspopup='menu'
				aria-expanded={open}
				aria-controls={menuId}
				onPointerEnter={handlePointerEnter}
				onPointerLeave={handlePointerLeave}
				onBlur={handleBlur}
				onClick={handleTriggerClick}
				onKeyDown={handleTriggerKeyDown}
				className='inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-4 text-[13.5px] font-medium whitespace-nowrap text-zinc-700 transition-colors hover:border-brand hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
			>
				<span>切换芯片</span>
				<Icon
					src={ChevronDownIcon}
					className={cn('size-4 transition-transform duration-150', open && 'rotate-180')}
					aria-hidden
				/>
			</button>

			<div
				id={menuId}
				ref={menuRef}
				role='menu'
				aria-label='选择 Mac 芯片版本'
				aria-hidden={!open}
				onPointerEnter={handlePointerEnter}
				onPointerLeave={handlePointerLeave}
				onBlur={handleBlur}
				onKeyDown={handleMenuKeyDown}
				onClick={() => {
					openedByHoverOnlyRef.current = false;
					setOpen(false);
					triggerRef.current?.focus();
				}}
				className={cn(
					'absolute top-[calc(100%+8px)] right-0 z-50 flex min-w-52 flex-col rounded-2xl border border-zinc-200 bg-white p-1.5 text-left shadow-lg transition-all duration-150',
					open
						? 'pointer-events-auto visible translate-y-0 opacity-100'
						: 'pointer-events-none invisible -translate-y-1 opacity-0',
				)}
			>
				{items.map((item) =>
					item.href ? (
						<a
							key={item.label}
							role='menuitem'
							tabIndex={open ? 0 : -1}
							href={item.href}
							download
							data-desktop-download=''
							data-track-label={item.trackLabel}
							className='flex flex-col rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#171717] transition-colors hover:bg-zinc-100 focus-visible:bg-zinc-100 focus-visible:outline-none'
						>
							<span>{item.label}</span>
							<span className='text-xs font-normal text-zinc-500'>{item.sub}</span>
						</a>
					) : (
						<span
							key={item.label}
							role='menuitem'
							aria-disabled='true'
							tabIndex={-1}
							className='flex cursor-not-allowed flex-col rounded-xl px-3.5 py-2.5 text-sm font-medium text-zinc-400'
						>
							<span>{item.label}</span>
							<span className='text-xs font-normal'>暂不可用</span>
						</span>
					),
				)}
			</div>
		</div>
	);
}

interface PlatformRowSpec {
	key: DesktopDownloadKey;
	os: 'windows' | 'mac';
	platformLabel: string;
	shortMeta: string;
	archFormat: string;
	extLabel: string;
	trackLabel: string;
}

const PLATFORM_ROWS: readonly PlatformRowSpec[] = [
	{
		key: 'macArm64',
		os: 'mac',
		platformLabel: 'macOS (Apple 芯片)',
		shortMeta: '适用 M1 / M2 / M3 / M4 · .dmg',
		archFormat: 'ARM64 · .dmg',
		extLabel: '下载 .dmg',
		trackLabel: 'downloads_card_mac_arm64',
	},
	{
		key: 'macX64',
		os: 'mac',
		platformLabel: 'macOS (Intel 芯片)',
		shortMeta: '适用 x86_64 机型 · .dmg',
		archFormat: 'x64 · .dmg',
		extLabel: '下载 .dmg',
		trackLabel: 'downloads_card_mac_x64',
	},
	{
		key: 'windows',
		os: 'windows',
		platformLabel: 'Windows (64 位)',
		shortMeta: '适用 Windows 10 / 11 · .exe',
		archFormat: 'x64 · .exe',
		extLabel: '下载 .exe',
		trackLabel: 'downloads_card_windows',
	},
];

function DownloadsTemplateSync({
	templateTitles,
	onTemplateStateChange,
}: {
	templateTitles?: Record<string, string>;
	onTemplateStateChange: (state: TemplateQueryState) => void;
}) {
	const searchParams = useSearchParams();
	const searchKey = searchParams.toString();

	// Dispatched inside a Suspense-isolated child so static SSR of /downloads stays intact while
	// reacting to search-only SPA navigations (e.g. /downloads?template=dify -> /downloads).
	React.useEffect(() => {
		const rawTemplate = new URLSearchParams(searchKey).get('template');
		const nextState = resolveTemplateQueryState(rawTemplate, templateTitles);
		onTemplateStateChange(nextState);
		if (nextState.status === 'valid') {
			dispatchAcquisitionEvent('downloads_page_view', { template_slug: nextState.slug });
		} else {
			dispatchAcquisitionEvent('downloads_page_view');
		}
	}, [searchKey, templateTitles, onTemplateStateChange]);

	return null;
}

export function DownloadsPlatformCards({
	releaseInfo,
	enabled = true,
	h1,
	lead,
	preview,
	templateTitles,
}: {
	releaseInfo: DesktopReleaseInfo;
	enabled?: boolean;
	h1: string;
	lead: string;
	preview?: React.ReactNode;
	templateTitles?: Record<string, string>;
}) {
	const [client, setClient] = React.useState<DetectedClient | null>(null);
	const [matrixOpen, setMatrixOpen] = React.useState(true);
	const [templateState, setTemplateState] = React.useState<TemplateQueryState>({ status: 'none' });
	const [templateLaunchClicked, setTemplateLaunchClicked] = React.useState(false);
	const [mobileCopyStatus, setMobileCopyStatus] = React.useState<'idle' | 'copied' | 'failed'>('idle');
	const mobileCopyTimerRef = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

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

	React.useEffect(() => () => clearTimeout(mobileCopyTimerRef.current), []);

	const handleTemplateStateChange = React.useCallback((nextState: TemplateQueryState) => {
		setTemplateState((prev) => {
			const prevSlug = prev.status === 'valid' ? prev.slug : null;
			const nextSlug = nextState.status === 'valid' ? nextState.slug : null;
			if (prevSlug !== nextSlug) {
				setTemplateLaunchClicked(false);
			}
			return nextState;
		});
	}, []);

	const getHref = (key: DesktopDownloadKey) =>
		enabled ? (releaseInfo.assets[key]?.url ?? releaseInfo.downloads[key]) : undefined;

	const winHref = getHref('windows');
	const macArmHref = getHref('macArm64');
	const macX64Href = getHref('macX64');
	const formattedDate = formatReleaseDateZh(releaseInfo.releaseDate);

	const isMobile = client?.device === 'mobile';
	const isMac = client?.device === 'mac';
	const isWindows = client?.device === 'windows';
	const isNeutral = !isMobile && !isMac && !isWindows;
	const preferMacX64 = isMac && client?.macArch === 'x64';
	const hasAnyMissingPlatform = !enabled || !macArmHref || !macX64Href || !winHref;

	const orderedRows = isWindows
		? [...PLATFORM_ROWS.filter((r) => r.os === 'windows'), ...PLATFORM_ROWS.filter((r) => r.os !== 'windows')]
		: preferMacX64
			? [
					...PLATFORM_ROWS.filter((r) => r.key === 'macX64'),
					...PLATFORM_ROWS.filter((r) => r.key === 'macArm64'),
					...PLATFORM_ROWS.filter((r) => r.key === 'windows'),
				]
			: PLATFORM_ROWS;

	const templateDeeplink = templateState.status === 'valid' ? buildSealosTemplateDeeplink(templateState.slug) : null;

	const handleMobileCopyLink = async () => {
		clearTimeout(mobileCopyTimerRef.current);
		if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
			setMobileCopyStatus('failed');
			return;
		}
		try {
			await navigator.clipboard.writeText(window.location.href);
			setMobileCopyStatus('copied');
			mobileCopyTimerRef.current = setTimeout(() => setMobileCopyStatus('idle'), 3000);
		} catch {
			setMobileCopyStatus('failed');
		}
	};

	return (
		<>
			<React.Suspense fallback={null}>
				<DownloadsTemplateSync
					templateTitles={templateTitles}
					onTemplateStateChange={handleTemplateStateChange}
				/>
			</React.Suspense>
			{/* Section 1: Sealos-native Conversion Header + Live Interactive App Demo */}
			<section
				id='download'
				aria-labelledby='downloads-heading'
				className='relative overflow-hidden'
			>
				<div
					aria-hidden='true'
					className='pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(0,0,0,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(0,0,0,0.04)_1px,transparent_1px)] bg-[size:58px_58px] bg-top [mask-image:linear-gradient(to_bottom,#000_55%,transparent)]'
				/>

				<div className='relative mx-auto flex w-full max-w-[820px] flex-col items-center px-5 pt-8 text-center sm:px-8 sm:pt-10 lg:pt-12'>
					<div className='inline-flex items-center gap-2 rounded-full border border-zinc-200/85 bg-white px-3 py-1 text-xs font-medium text-zinc-600 shadow-[0_1px_2px_rgba(0,0,0,0.03)] tabular-nums'>
						<span
							aria-hidden='true'
							className='size-1.5 rounded-full bg-brand'
						/>
						{releaseInfo.version ? (
							<>
								<span>v{releaseInfo.version}</span>
								{formattedDate && (
									<>
										<span
											aria-hidden='true'
											className='text-zinc-300'
										>
											·
										</span>
										<span>{formattedDate}</span>
									</>
								)}
							</>
						) : (
							<span>官方正式版</span>
						)}
					</div>

					<h1
						id='downloads-heading'
						className='mt-3.5 text-[34px] leading-[1.15] font-semibold tracking-[-0.025em] text-[#171717] sm:text-[46px] lg:text-[52px]'
					>
						{templateState.status === 'valid' ? `下载 Sealos，部署 ${templateState.title}` : h1}
					</h1>

					<p className='mt-3 max-w-[560px] text-[15.5px] leading-[1.68] text-pretty text-[#71717a] sm:text-[17px]'>
						{lead}
					</p>

					{/* Mobile-only guide view: zero .exe/.dmg links */}
					{isMobile && (
						<div className='mt-6 w-full max-w-[520px] rounded-2xl border border-zinc-200 bg-white p-5 text-left shadow-xs'>
							<p className='text-base font-semibold text-[#171717]'>请在电脑上下载并安装 Sealos</p>
							<p className='mt-1.5 text-sm leading-relaxed text-zinc-600'>
								Sealos 客户端支持 macOS 与 Windows 电脑，复制下方下载页链接到电脑浏览器打开即可安装。
							</p>
							<button
								type='button'
								onClick={handleMobileCopyLink}
								data-track='cta_click'
								data-track-label='downloads_mobile_copy_link'
								className='bg-[#171717] hover:bg-black active:bg-black mt-4 inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-full px-6 text-[15px] font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
							>
								{mobileCopyStatus === 'copied' ? '已复制下载页链接' : '复制下载页链接'}
							</button>
							<output
								aria-live='polite'
								className='mt-2.5 block text-xs'
							>
								{mobileCopyStatus === 'copied' && (
									<p className='font-medium text-emerald-700'>
										已复制到剪贴板，请粘贴到电脑浏览器打开。
									</p>
								)}
								{mobileCopyStatus === 'failed' && (
									<p className='font-medium text-amber-800'>复制失败，请重试。</p>
								)}
							</output>
							<ul className='mt-4 space-y-1.5 border-t border-zinc-100 pt-3.5 text-xs text-zinc-600'>
								<li className='font-medium text-zinc-800'>支持以下电脑系统</li>
								<li>· macOS 12 及以上（Apple 芯片 / Intel 芯片）</li>
								<li>· Windows 10 / 11（64 位）</li>
							</ul>
						</div>
					)}

					{/* Detected macOS desktop view */}
					{isMac && (
						<>
							<div className='mt-6 flex w-full flex-wrap items-center justify-center gap-2.5 sm:w-auto'>
								{(() => {
									const primaryHref = preferMacX64 ? macX64Href : macArmHref;
									const primaryLabel = preferMacX64
										? '下载 Sealos (macOS Intel 芯片)'
										: '下载 Sealos (macOS Apple 芯片)';
									const primaryTrack = preferMacX64
										? 'downloads_hero_mac_x64'
										: 'downloads_hero_mac_arm64';
									return primaryHref ? (
										<a
											href={primaryHref}
											download
											data-desktop-download=''
											data-track-label={primaryTrack}
											className='bg-[#171717] hover:bg-black active:bg-black inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-full px-7 text-[15px] font-medium whitespace-nowrap text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff] sm:w-auto'
										>
											<MacLogo className='size-4 shrink-0' />
											<span>{primaryLabel}</span>
										</a>
									) : (
										<button
											type='button'
											disabled
											aria-disabled='true'
											className='inline-flex h-11 w-full cursor-not-allowed items-center justify-center gap-2.5 rounded-full bg-zinc-200 px-7 text-[15px] font-medium whitespace-nowrap text-zinc-500 sm:w-auto'
										>
											<MacLogo className='size-4 shrink-0' />
											<span>{primaryLabel}（暂不可用）</span>
										</button>
									);
								})()}
								<MacChipMenu
									macArmHref={macArmHref}
									macX64Href={macX64Href}
									preferX64={preferMacX64}
								/>
							</div>

							{/* Mac secondary order: alternate Mac (.dmg) BEFORE Windows (.exe) */}
							<div className='mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-[13px] text-zinc-500'>
								{preferMacX64
									? macArmHref && (
											<>
												<a
													href={macArmHref}
													download
													data-desktop-download=''
													data-track-label='downloads_hero_mac_arm64'
													className='inline-flex items-center gap-1 py-0.5 transition-colors hover:text-[#171717]'
												>
													<span>Apple 芯片 Mac (.dmg)</span>
												</a>
												<span
													aria-hidden='true'
													className='hidden text-zinc-300 sm:inline'
												>
													·
												</span>
											</>
										)
									: macX64Href && (
											<>
												<a
													href={macX64Href}
													download
													data-desktop-download=''
													data-track-label='downloads_hero_mac_x64'
													className='inline-flex items-center gap-1 py-0.5 transition-colors hover:text-[#171717]'
												>
													<span>Intel 芯片 Mac (.dmg)</span>
												</a>
												<span
													aria-hidden='true'
													className='hidden text-zinc-300 sm:inline'
												>
													·
												</span>
											</>
										)}
								{winHref && (
									<>
										<a
											href={winHref}
											download
											data-desktop-download=''
											data-track-label='downloads_hero_windows'
											className='inline-flex items-center gap-1 py-0.5 transition-colors hover:text-[#171717]'
										>
											<span>Windows 版 (.exe)</span>
										</a>
										<span
											aria-hidden='true'
											className='hidden text-zinc-300 sm:inline'
										>
											·
										</span>
									</>
								)}
								<button
									type='button'
									onClick={() => {
										setMatrixOpen(true);
										document.getElementById('all-versions')?.scrollIntoView({ behavior: 'smooth' });
									}}
									className='inline-flex cursor-pointer items-center gap-1 py-0.5 font-medium text-brand hover:underline'
								>
									<span>查看全部安装包与校验值 ↓</span>
								</button>
							</div>
						</>
					)}

					{/* Detected Windows desktop view */}
					{isWindows && (
						<>
							<div className='mt-6 flex w-full flex-wrap items-center justify-center gap-2.5 sm:w-auto'>
								{winHref ? (
									<a
										href={winHref}
										download
										data-desktop-download=''
										data-track-label='downloads_hero_windows'
										className='bg-[#171717] hover:bg-black active:bg-black inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-full px-7 text-[15px] font-medium whitespace-nowrap text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff] sm:w-auto'
									>
										<WindowsLogo className='size-3.5 shrink-0' />
										<span>下载 Sealos (Windows 64 位)</span>
									</a>
								) : (
									<button
										type='button'
										disabled
										aria-disabled='true'
										className='inline-flex h-11 w-full cursor-not-allowed items-center justify-center gap-2.5 rounded-full bg-zinc-200 px-7 text-[15px] font-medium whitespace-nowrap text-zinc-500 sm:w-auto'
									>
										<WindowsLogo className='size-3.5 shrink-0' />
										<span>下载 Sealos (Windows 64 位 · 暂不可用)</span>
									</button>
								)}
							</div>

							<div className='mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-[13px] text-zinc-500'>
								{macArmHref && (
									<>
										<a
											href={macArmHref}
											download
											data-desktop-download=''
											data-track-label='downloads_hero_mac_arm64'
											className='inline-flex items-center gap-1 py-0.5 transition-colors hover:text-[#171717]'
										>
											<span>Apple 芯片 Mac (.dmg)</span>
										</a>
										<span
											aria-hidden='true'
											className='hidden text-zinc-300 sm:inline'
										>
											·
										</span>
									</>
								)}
								{macX64Href && (
									<>
										<a
											href={macX64Href}
											download
											data-desktop-download=''
											data-track-label='downloads_hero_mac_x64'
											className='inline-flex items-center gap-1 py-0.5 transition-colors hover:text-[#171717]'
										>
											<span>Intel 芯片 Mac (.dmg)</span>
										</a>
										<span
											aria-hidden='true'
											className='hidden text-zinc-300 sm:inline'
										>
											·
										</span>
									</>
								)}
								<button
									type='button'
									onClick={() => {
										setMatrixOpen(true);
										document.getElementById('all-versions')?.scrollIntoView({ behavior: 'smooth' });
									}}
									className='inline-flex cursor-pointer items-center gap-1 py-0.5 font-medium text-brand hover:underline'
								>
									<span>查看全部安装包与校验值 ↓</span>
								</button>
							</div>
						</>
					)}

					{/* SSR initial render & unknown desktop OS: neutral 3-platform selector (never default-guess Windows) */}
					{isNeutral && (
						<div className='mt-6 w-full max-w-[760px]'>
							<h2 className='text-[15px] font-semibold text-[#171717]'>选择你的系统下载 Sealos</h2>
							{client?.device === 'other' && (
								<p className='mt-1 text-xs text-zinc-500'>
									未识别到当前操作系统，请从下面选择对应安装包。
								</p>
							)}
							<div className='mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-3'>
								{PLATFORM_ROWS.map((row) => {
									const href = getHref(row.key);
									return href ? (
										<a
											key={row.key}
											href={href}
											download
											data-desktop-download=''
											data-track-label={row.trackLabel}
											className='group flex flex-col items-start gap-1.5 rounded-2xl border border-zinc-200 bg-white p-4 text-left shadow-xs transition-colors hover:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
										>
											<span className='inline-flex items-center gap-2 text-sm font-semibold text-[#171717]'>
												{row.os === 'mac' ? (
													<MacLogo className='size-4 shrink-0 text-zinc-700' />
												) : (
													<WindowsLogo className='size-3.5 shrink-0 text-zinc-700' />
												)}
												<span>{row.platformLabel}</span>
											</span>
											<span className='text-xs text-zinc-500'>{row.shortMeta}</span>
											<span className='bg-[#171717] group-hover:bg-black group-active:bg-black mt-2 inline-flex h-9 w-full items-center justify-center rounded-full px-4 text-xs font-medium text-white transition-colors'>
												下载安装包 →
											</span>
										</a>
									) : (
										<div
											key={row.key}
											className='flex flex-col items-start gap-1.5 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 text-left'
										>
											<span className='inline-flex items-center gap-2 text-sm font-semibold text-zinc-500'>
												{row.os === 'mac' ? (
													<MacLogo className='size-4 shrink-0 text-zinc-400' />
												) : (
													<WindowsLogo className='size-3.5 shrink-0 text-zinc-400' />
												)}
												<span>{row.platformLabel}</span>
											</span>
											<span className='text-xs text-zinc-400'>{row.shortMeta}</span>
											<button
												type='button'
												disabled
												aria-disabled='true'
												className='mt-2 inline-flex h-9 w-full cursor-not-allowed items-center justify-center rounded-full bg-zinc-200 px-4 text-xs font-medium text-zinc-500'
											>
												暂不可用
											</button>
										</div>
									);
								})}
							</div>
						</div>
					)}

					{hasAnyMissingPlatform && !isMobile && (
						<output className='mt-3.5 block rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-800'>
							{MISSING_MANIFEST_NOTICE}
						</output>
					)}

					<div className='mt-4 flex justify-center'>
						<span className='inline-flex items-center gap-1.5 rounded-full border border-[#005bff]/18 bg-[#f5f8ff]/80 px-3.5 py-1 text-[12.5px] leading-5 text-zinc-700'>
							<GiftIcon className='size-3.5 shrink-0 text-brand' />
							<span>
								首次下载登录并完成实名，赠{' '}
								<strong className='font-semibold text-brand tabular-nums'>¥10</strong> 余额
							</span>
						</span>
					</div>

					{/* Valid ?template= banner */}
					{templateState.status === 'valid' && templateDeeplink && (
						<div className='mt-5 w-full max-w-[640px] rounded-2xl border border-[#005bff]/20 bg-[#f5f8ff]/85 px-4 py-3 text-left text-[13.5px] text-zinc-700'>
							<div className='flex flex-wrap items-center justify-between gap-2.5'>
								<span>
									{isMobile ? (
										<>
											复制链接到电脑下载并登录 Sealos 后，即可直接打开{' '}
											<strong className='font-semibold text-[#171717]'>
												{templateState.title}
											</strong>{' '}
											部署页
										</>
									) : (
										<>
											安装并登录 Sealos 后，即可直接打开{' '}
											<strong className='font-semibold text-[#171717]'>
												{templateState.title}
											</strong>{' '}
											部署页
										</>
									)}
								</span>
								{!isMobile && (
									<a
										href={templateDeeplink}
										data-track='template_click'
										data-template-slug={templateState.slug}
										data-track-label='downloads_template_deeplink'
										onClick={() => setTemplateLaunchClicked(true)}
										className='border-brand/30 text-brand hover:border-brand hover:bg-[#171717] inline-flex h-8 shrink-0 items-center rounded-full border bg-white px-3.5 text-xs font-medium transition-colors hover:text-white'
									>
										已安装？直接打开 {templateState.title} 部署页 →
									</a>
								)}
							</div>
							{!isMobile && templateLaunchClicked && (
								<p className='mt-2 text-xs text-zinc-500'>
									未弹出应用窗口？请先完成上方 Sealos 下载与安装后再点击重试。
								</p>
							)}
						</div>
					)}

					{/* Invalid or circuit-broken ?template= neutral notice (zero redirect, zero similar-template suggestions) */}
					{templateState.status === 'invalid' && (
						<output className='mt-5 block w-full max-w-[640px] rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-left text-[13.5px] text-zinc-700 shadow-xs'>
							{INVALID_TEMPLATE_NOTICE}
						</output>
					)}
				</div>

				{/* Live Sealos interactive animation (shared with homepage hero) */}
				{preview && (
					<div className='relative mx-auto mt-1 flex w-full max-w-[1180px] justify-center px-4 pb-6 sm:mt-2 sm:px-0 sm:pb-10'>
						{preview}
					</div>
				)}
			</section>

			{/* Section 2: Unified Sealos-native Release & Checksum Matrix */}
			<section
				id='all-versions'
				aria-labelledby='downloads-matrix-heading'
				className='mx-auto w-full max-w-[1164px] scroll-mt-20 px-5 pt-4 pb-12 sm:px-8 sm:pb-16'
			>
				<div className='mb-5 flex flex-wrap items-baseline justify-between gap-2'>
					<h2
						id='downloads-matrix-heading'
						className='text-[22px] leading-tight font-semibold tracking-[-0.02em] text-[#171717] sm:text-[26px]'
					>
						全部安装包
					</h2>
					<span className='text-[13.5px] text-zinc-500'>
						{isMobile
							? '查看各电脑系统版本与 SHA-512 校验值（请在电脑端下载安装）'
							: '官方直链下载，支持按平台架构与 SHA-512 核对文件完整性'}
					</span>
				</div>

				<div className='overflow-hidden rounded-2xl border border-zinc-200/85 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)]'>
					<button
						type='button'
						aria-expanded={matrixOpen}
						aria-controls='downloads-version-matrix'
						onClick={() => setMatrixOpen((open) => !open)}
						className='flex w-full cursor-pointer items-center justify-between gap-4 border-b border-zinc-200/80 bg-zinc-50/70 px-4 py-3.5 text-left transition-colors hover:bg-zinc-100/70 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#005bff] sm:px-6 sm:py-4'
					>
						<span className='flex flex-wrap items-center gap-x-2.5 gap-y-1'>
							<span className='text-[15px] font-semibold text-[#171717] tabular-nums'>
								{releaseInfo.version ? `v${releaseInfo.version}` : '最新版本'}
							</span>
							<span className='rounded-full bg-[#f5f8ff] px-2.5 py-0.5 text-xs font-medium text-brand ring-1 ring-[#005bff]/15 ring-inset'>
								最新
							</span>
							{formattedDate && (
								<span className='font-mono text-xs text-zinc-400 tabular-nums sm:text-[13px]'>
									{formattedDate}
								</span>
							)}
						</span>
						<span className='flex shrink-0 items-center gap-1.5 text-xs font-medium text-zinc-500'>
							<span className='hidden sm:inline'>{matrixOpen ? '收起安装包' : '展开全部安装包'}</span>
							<Icon
								src={ChevronDownIcon}
								className={cn(
									'size-4 text-zinc-400 transition-transform duration-200',
									matrixOpen && 'rotate-180',
								)}
								aria-hidden
							/>
						</span>
					</button>

					<div
						id='downloads-version-matrix'
						hidden={!matrixOpen}
					>
						{hasAnyMissingPlatform && (
							<output className='block border-b border-amber-200/80 bg-amber-50/80 px-4 py-2.5 text-xs font-medium text-amber-800 sm:px-6'>
								{MISSING_MANIFEST_NOTICE}
							</output>
						)}

						{/* Desktop column header */}
						<div className='hidden border-b border-zinc-100 bg-zinc-50/40 px-6 py-2.5 text-xs font-medium text-zinc-500 md:grid md:grid-cols-[minmax(200px,1.25fr)_140px_minmax(0,2.4fr)_128px] md:items-center md:gap-4'>
							<span>系统平台</span>
							<span>架构格式</span>
							<span>SHA-512 (Base64)</span>
							<span className='text-right'>安装包</span>
						</div>

						<div className='divide-y divide-zinc-100'>
							{orderedRows.map((row) => {
								const href = getHref(row.key);
								const asset = enabled ? releaseInfo.assets[row.key] : undefined;
								const sha512 = asset?.sha512;
								const isCurrentOs = (isMac && row.os === 'mac') || (isWindows && row.os === 'windows');

								return (
									<div key={row.key}>
										{/* Desktop table row */}
										<div className='hidden px-6 py-4 transition-colors hover:bg-zinc-50/50 md:grid md:grid-cols-[minmax(200px,1.25fr)_140px_minmax(0,2.4fr)_128px] md:items-center md:gap-4'>
											<div className='flex min-w-0 items-center gap-2'>
												{row.os === 'mac' ? (
													<MacLogo className='size-4 shrink-0 text-zinc-500' />
												) : (
													<WindowsLogo className='size-3.5 shrink-0 text-zinc-500' />
												)}
												<span className='truncate text-[14.5px] font-medium text-[#171717]'>
													{row.platformLabel}
												</span>
												{isCurrentOs && (
													<span className='shrink-0 rounded-full bg-[#f5f8ff] px-2 py-0.5 text-[11px] font-medium text-brand ring-1 ring-[#005bff]/15 ring-inset'>
														当前系统
													</span>
												)}
											</div>

											<span className='font-mono text-[13px] text-zinc-500'>
												{row.archFormat}
											</span>

											<div className='flex min-w-0 items-center gap-2.5'>
												{sha512 ? (
													<>
														<code className='min-w-0 flex-1 truncate font-mono text-[12px] text-zinc-500 select-all'>
															{sha512}
														</code>
														<CopyChecksumButton
															sha512={sha512}
															label={row.platformLabel}
														/>
													</>
												) : (
													<span className='text-xs text-zinc-400'>暂未提供校验值</span>
												)}
											</div>

											<div className='flex justify-end'>
												{isMobile ? (
													<span className='text-xs font-medium text-zinc-400'>
														请在电脑端下载
													</span>
												) : href ? (
													<a
														href={href}
														download
														data-desktop-download=''
														data-track-label={row.trackLabel}
														className='inline-flex h-8.5 items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3.5 text-[13px] font-medium whitespace-nowrap text-[#171717] transition-colors hover:border-brand hover:text-brand'
													>
														<span>{row.extLabel}</span>
														<DownloadGlyph className='size-3.5' />
													</a>
												) : (
													<button
														type='button'
														disabled
														aria-disabled='true'
														className='inline-flex h-8.5 cursor-not-allowed items-center rounded-full border border-zinc-200 bg-zinc-100 px-3.5 text-[13px] font-medium whitespace-nowrap text-zinc-400'
													>
														暂不可用
													</button>
												)}
											</div>
										</div>

										{/* Mobile / narrow viewport stacked row */}
										<div className='flex flex-col gap-2.5 p-4 md:hidden'>
											<div className='flex flex-wrap items-center justify-between gap-2'>
												<div className='flex items-center gap-2'>
													{row.os === 'mac' ? (
														<MacLogo className='size-4 shrink-0 text-zinc-500' />
													) : (
														<WindowsLogo className='size-3.5 shrink-0 text-zinc-500' />
													)}
													<span className='text-[14.5px] font-medium text-[#171717]'>
														{row.platformLabel}
													</span>
													{isCurrentOs && (
														<span className='rounded-full bg-[#f5f8ff] px-2 py-0.5 text-[11px] font-medium text-brand ring-1 ring-[#005bff]/15 ring-inset'>
															当前系统
														</span>
													)}
												</div>
												<span className='font-mono text-xs text-zinc-500 tabular-nums'>
													{row.archFormat}
												</span>
											</div>

											{sha512 && (
												<div className='flex items-center justify-between gap-2 rounded-lg border border-zinc-200/80 bg-zinc-50 px-2.5 py-1.5'>
													<code className='min-w-0 flex-1 truncate font-mono text-[11.5px] text-zinc-500 select-all'>
														{sha512}
													</code>
													<CopyChecksumButton
														sha512={sha512}
														label={row.platformLabel}
													/>
												</div>
											)}

											{isMobile ? (
												<p className='text-xs text-zinc-500'>
													请在电脑浏览器打开本页下载安装包。
												</p>
											) : href ? (
												<a
													href={href}
													download
													data-desktop-download=''
													data-track-label={`${row.trackLabel}_narrow`}
													className='inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full border border-zinc-300 bg-white text-[13.5px] font-medium text-[#171717] transition-colors hover:border-brand hover:text-brand'
												>
													<span>{row.extLabel}</span>
													<DownloadGlyph className='size-3.5' />
												</a>
											) : (
												<button
													type='button'
													disabled
													aria-disabled='true'
													className='inline-flex h-10 w-full cursor-not-allowed items-center justify-center rounded-full border border-zinc-200 bg-zinc-100 text-[13.5px] font-medium text-zinc-400'
												>
													暂不可用
												</button>
											)}
										</div>
									</div>
								);
							})}
						</div>

						<div className='flex flex-col gap-2 border-t border-zinc-100 bg-zinc-50/60 px-4 py-3.5 text-[12.5px] text-zinc-500 sm:flex-row sm:items-center sm:justify-between sm:px-6'>
							<span>
								支持 Windows 10/11（64 位）与 macOS；不确定 Mac 芯片型号可点击左上角 
								→「关于本机」查看。
							</span>
							<Link
								href='/pricing/payg'
								className='inline-flex shrink-0 items-center gap-1 font-medium text-brand hover:underline'
							>
								<span>查看按量计费与 ¥10 余额说明</span>
								<span aria-hidden='true'>→</span>
							</Link>
						</div>
					</div>
				</div>
			</section>
		</>
	);
}
