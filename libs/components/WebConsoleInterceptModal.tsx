'use client';

import { Dialog as DialogPrimitive } from 'radix-ui';
import React from 'react';
import {
	Dialog,
	DialogClose,
	DialogDescription,
	DialogHeader,
	DialogOverlay,
	DialogPortal,
	DialogTitle,
} from '@/libs/components/ui/dialog';
import { Link } from '@/libs/i18n/navigation';
import { dispatchAcquisitionEvent } from '@/libs/utils/acquisition-events';
import {
	type ConsoleInterceptTarget,
	classifyConsoleInterceptTarget,
	detectInterceptDeviceKind,
	type InterceptDeviceKind,
} from '@/libs/utils/sealos-deeplink';

function SealosMiniMark({ className = 'size-10' }: { className?: string }) {
	return (
		<svg
			aria-hidden='true'
			viewBox='0 0 710 664'
			fill='none'
			className={className}
		>
			<path
				fill='#005BFF'
				d='M688.343 188.024a142.31 142.31 0 0 0-7.489-18.988v-.395c-13.756-28.087-36.564-50.687-64.725-64.132a137.904 137.904 0 0 0-90.415-9.942c-30.394 7.007-57.537 24.114-77.027 48.545-19.49 24.432-30.184 54.755-30.347 86.051a137.765 137.765 0 0 0 3.153 29.272c.01.132.01.264 0 .396.789 3.955 1.971 7.911 3.154 11.867a214.747 214.747 0 0 1 4.025 85.276 214.47 214.47 0 0 1-29.513 80.071 213.676 213.676 0 0 1-58.353 62.12 212.865 212.865 0 0 1-77.908 34.286 212.5 212.5 0 0 1-85.063.993 212.817 212.817 0 0 1-78.682-32.456 213.633 213.633 0 0 1-59.778-60.741 214.45 214.45 0 0 1-31.361-79.359 354.819 354.819 0 0 0 50.802 137.973 353.455 353.455 0 0 0 102.292 105.345 352.063 352.063 0 0 0 136.125 54.532 351.556 351.556 0 0 0 146.459-5.693 352.28 352.28 0 0 0 131.513-64.937 353.722 353.722 0 0 0 93.865-112.97 354.984 354.984 0 0 0 40.016-141.503 355.19 355.19 0 0 0-20.743-145.611Z'
			/>
			<path
				fill='#0AA3F9'
				d='M128.239 307.088c45.724 66.851 140.323 60.918 140.323 60.918-23.65-22.943-39.022-43.908-40.599-103.64-1.576-59.731-35.475-75.554-35.475-75.554 60.702-38.37 39.023-79.905 37.052-126.187-1.183-28.876 15.766-50.237 29.168-62.5-77.135 11.596-146.834 52.622-194.566 114.527C16.409 176.557-5.672 254.561 2.5 332.405c5.518-15.428 83.563-87.026 125.738-25.317Z'
			/>
		</svg>
	);
}

function DownloadActionIcon({ className = 'size-4' }: { className?: string }) {
	return (
		<svg
			aria-hidden='true'
			viewBox='0 0 18 18'
			fill='none'
			stroke='currentColor'
			strokeWidth='1.65'
			strokeLinecap='round'
			strokeLinejoin='round'
			className={className}
		>
			<path d='M9 3v8.5' />
			<path d='M5.5 8.25 9 11.75l3.5-3.5' />
			<path d='M3.25 14.5h11.5' />
		</svg>
	);
}

function LaunchAppIcon({ className = 'size-4' }: { className?: string }) {
	return (
		<svg
			aria-hidden='true'
			viewBox='0 0 18 18'
			fill='none'
			stroke='currentColor'
			strokeWidth='1.6'
			strokeLinecap='round'
			strokeLinejoin='round'
			className={className}
		>
			<path d='M10.25 3.25h4.5v4.5' />
			<path d='M8.5 9.5 14.5 3.5' />
			<path d='M14.5 11v2.25a1.5 1.5 0 0 1-1.5 1.5H4.75a1.5 1.5 0 0 1-1.5-1.5V5a1.5 1.5 0 0 1 1.5-1.5H7' />
		</svg>
	);
}

function CopyLinkIcon({ className = 'size-4' }: { className?: string }) {
	return (
		<svg
			aria-hidden='true'
			viewBox='0 0 18 18'
			fill='none'
			stroke='currentColor'
			strokeWidth='1.6'
			strokeLinecap='round'
			strokeLinejoin='round'
			className={className}
		>
			<rect
				x='6.25'
				y='6.25'
				width='8.5'
				height='8.5'
				rx='1.75'
			/>
			<path d='M11.75 6.25V4.75a1.5 1.5 0 0 0-1.5-1.5h-5.5a1.5 1.5 0 0 0-1.5 1.5v5.5a1.5 1.5 0 0 0 1.5 1.5h1.5' />
		</svg>
	);
}

function CheckMarkIcon({ className = 'size-4' }: { className?: string }) {
	return (
		<svg
			aria-hidden='true'
			viewBox='0 0 18 18'
			fill='none'
			stroke='currentColor'
			strokeWidth='1.8'
			strokeLinecap='round'
			strokeLinejoin='round'
			className={className}
		>
			<path d='m4 9.25 3.25 3.25L14 5.75' />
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

interface ActiveInterceptState {
	target: ConsoleInterceptTarget;
	sourcePage: string;
}

export function WebConsoleInterceptModal() {
	const [active, setActive] = React.useState<ActiveInterceptState | null>(null);
	const [deviceKind, setDeviceKind] = React.useState<InterceptDeviceKind>('other');
	const [deeplinkAttempted, setDeeplinkAttempted] = React.useState(false);
	const [copyState, setCopyState] = React.useState<'idle' | 'copied' | 'failed'>('idle');
	const copyTimerRef = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

	React.useEffect(() => {
		const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
		setDeviceKind(
			detectInterceptDeviceKind(
				navigator.userAgent || '',
				nav.userAgentData?.platform || navigator.platform || '',
				navigator.maxTouchPoints || 0,
			),
		);
		return () => clearTimeout(copyTimerRef.current);
	}, []);

	React.useEffect(() => {
		const handleDocumentClick = (event: MouseEvent) => {
			if (
				event.button !== 0 ||
				event.defaultPrevented ||
				event.metaKey ||
				event.ctrlKey ||
				event.shiftKey ||
				event.altKey
			) {
				return;
			}
			const anchorEl = event.target instanceof Element ? event.target.closest('a[href]') : null;
			if (!(anchorEl instanceof HTMLAnchorElement)) return;
			if (
				anchorEl.closest('[data-web-intercept="bypass"]') ||
				anchorEl.hasAttribute('download') ||
				anchorEl.hasAttribute('data-desktop-download')
			) {
				return;
			}

			const sourcePage = window.location.pathname || '/';
			const target = classifyConsoleInterceptTarget(anchorEl.href, sourcePage);
			if (!target) return;

			event.preventDefault();
			setDeeplinkAttempted(false);
			setCopyState('idle');
			setActive({ target, sourcePage });

			dispatchAcquisitionEvent('desktop_modal_shown', {
				source_page: sourcePage,
				entry_type: target.entryType,
				...(target.templateName ? { template_name: target.templateName } : {}),
			});
		};

		document.addEventListener('click', handleDocumentClick, true);
		return () => document.removeEventListener('click', handleDocumentClick, true);
	}, []);

	const isMobile = deviceKind === 'mobile';
	const target = active?.target;
	const sourcePage = active?.sourcePage ?? '/';

	const emitModalEvent = (
		name: 'desktop_modal_download_click' | 'desktop_modal_deeplink_click' | 'desktop_modal_web_continue',
		extra?: Record<string, string | undefined>,
	) => {
		if (!target) return;
		dispatchAcquisitionEvent(name, {
			source_page: sourcePage,
			entry_type: target.entryType,
			...(target.templateName ? { template_name: target.templateName } : {}),
			...extra,
		});
	};

	const handleDownloadClick = () => {
		emitModalEvent('desktop_modal_download_click');
		setActive(null);
	};

	const handleDeeplinkClick = () => {
		emitModalEvent('desktop_modal_deeplink_click');
		setDeeplinkAttempted(true);
	};

	const handleCopyDownloadsLink = async () => {
		if (!target) return;
		const fullUrl = new URL(target.downloadsHref, window.location.origin).toString();
		try {
			await navigator.clipboard.writeText(fullUrl);
			emitModalEvent('desktop_modal_download_click', { action: 'copy_downloads_url', copy_result: 'success' });
			setCopyState('copied');
			clearTimeout(copyTimerRef.current);
			copyTimerRef.current = setTimeout(() => setCopyState('idle'), 2400);
		} catch {
			emitModalEvent('desktop_modal_download_click', { action: 'copy_downloads_url', copy_result: 'failed' });
			setCopyState('failed');
		}
	};

	const handleWebContinue = () => {
		emitModalEvent('desktop_modal_web_continue');
		// Defer unmount by one frame so document-level AcquisitionObserver finishes decorating the anchor before navigation.
		window.requestAnimationFrame(() => setActive(null));
	};

	const isTemplateEntry = target?.entryType === 'template' && Boolean(target.templateName);

	return (
		<Dialog
			open={Boolean(active)}
			onOpenChange={(open) => {
				if (!open) setActive(null);
			}}
		>
			<DialogPortal>
				<DialogOverlay className='z-[65] bg-zinc-950/32 backdrop-blur-[6px]' />
				<DialogPrimitive.Content
					data-slot='dialog-content'
					aria-describedby='web-intercept-modal-desc'
					className='data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 fixed top-1/2 left-1/2 z-[70] w-[calc(100%-2rem)] max-w-[340px] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6 text-[#171717] shadow-[0_24px_60px_-16px_rgba(0,0,0,0.2)] ring-1 ring-black/[0.06] duration-200 outline-none sm:max-w-[420px] sm:p-8'
				>
					<DialogClose
						aria-label='关闭弹窗'
						className='absolute top-3.5 right-3.5 z-10 inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-zinc-400 transition-colors hover:bg-black/[0.05] hover:text-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
					>
						<svg
							aria-hidden='true'
							viewBox='0 0 16 16'
							fill='none'
							stroke='currentColor'
							strokeWidth='1.65'
							strokeLinecap='round'
							className='size-4'
						>
							<path d='M4.25 4.25l7.5 7.5M11.75 4.25l-7.5 7.5' />
						</svg>
					</DialogClose>

					{target && (
						<div>
							<SealosMiniMark className='mx-auto size-9 sm:size-10' />

							<DialogHeader className='mt-5 flex flex-col items-center gap-1.5 text-center sm:text-center'>
								<DialogTitle className='line-clamp-2 min-w-0 max-w-[340px] text-center text-[17px] leading-[1.4] font-semibold tracking-[-0.015em] text-balance text-[#171717] sm:text-[18px]'>
									{isTemplateEntry ? `用 Sealos 部署 ${target.templateName}` : '在 Sealos 中打开'}
								</DialogTitle>
								<DialogDescription
									id='web-intercept-modal-desc'
									className='max-w-[330px] text-center text-[13.5px] leading-relaxed text-zinc-500'
								>
									{isMobile ? '复制链接，在电脑上打开下载页。' : '安装 Sealos 后，即可直接打开。'}
								</DialogDescription>
							</DialogHeader>

							{isMobile ? (
								<>
									<button
										type='button'
										onClick={handleCopyDownloadsLink}
										className='mt-7 inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#171717] px-4 text-sm font-medium text-white transition-colors hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
									>
										{copyState === 'copied' ? (
											<CheckMarkIcon className='size-4 shrink-0' />
										) : (
											<CopyLinkIcon className='size-4 shrink-0' />
										)}
										<span>{copyState === 'copied' ? '已复制下载页链接' : '复制下载页链接'}</span>
									</button>
									{copyState === 'copied' && (
										<p className='animate-in fade-in-0 mt-3 text-center text-[12.5px] leading-relaxed text-zinc-500 duration-150'>
											去电脑浏览器粘贴打开即可下载
										</p>
									)}
									{copyState === 'failed' && (
										<p className='animate-in fade-in-0 mt-3 text-center text-[12.5px] leading-relaxed text-zinc-500 duration-150'>
											自动复制失败，请点击下方「继续使用网页版」或手动在电脑访问{' '}
											<span className='font-mono text-[#171717] select-all'>
												sealos.cn/downloads
											</span>
										</p>
									)}
								</>
							) : (
								<>
									<div className='mt-7 flex gap-2.5'>
										<Link
											href={target.downloadsHref}
											onClick={handleDownloadClick}
											className='inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-[#171717] px-3 text-sm font-medium whitespace-nowrap text-white transition-colors hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
										>
											<DownloadActionIcon className='size-4 shrink-0' />
											<span>下载 Sealos</span>
										</Link>
										<a
											href={target.deeplinkUrl}
											onClick={handleDeeplinkClick}
											className='inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-full border border-zinc-200 bg-white px-3 text-sm font-medium whitespace-nowrap text-[#171717] transition-colors hover:border-zinc-300 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
										>
											<LaunchAppIcon className='size-4 shrink-0' />
											<span>已安装？直接打开</span>
										</a>
									</div>

									{deeplinkAttempted && (
										<p className='animate-in fade-in-0 mt-3 text-center text-[12.5px] leading-relaxed text-zinc-500 duration-150'>
											没有弹出？可能尚未安装或版本过旧，
											<Link
												href={target.downloadsHref}
												onClick={handleDownloadClick}
												className='font-medium whitespace-nowrap text-[#005bff] hover:underline'
											>
												下载最新版 →
											</Link>
										</p>
									)}
								</>
							)}

							<div className='mt-5 flex justify-center'>
								<span className='inline-flex items-center gap-1.5 rounded-full border border-[#005bff]/18 bg-[#f5f8ff]/80 px-3 py-1 text-[12px] leading-5 whitespace-nowrap text-zinc-700 sm:gap-2 sm:px-3.5 sm:text-[12.5px]'>
									<GiftIcon className='size-3.5 shrink-0 text-[#005bff]' />
									<span>
										首次下载登录并完成实名，赠{' '}
										<strong className='font-semibold text-[#005bff] tabular-nums'>¥10</strong> 余额
									</span>
								</span>
							</div>

							<div className='mt-4 flex items-center justify-center gap-x-4 text-[12.5px]'>
								<a
									href={target.webUrl}
									target='_blank'
									rel='noopener noreferrer'
									data-web-intercept='bypass'
									data-track-label='desktop_modal_web_continue'
									onClick={handleWebContinue}
									className='group inline-flex items-center gap-1 rounded-md px-2 py-1 text-zinc-400 transition-colors hover:text-zinc-600'
								>
									<span>继续使用网页版</span>
									<span
										aria-hidden='true'
										className='transition-transform duration-150 group-hover:translate-x-0.5'
									>
										→
									</span>
								</a>
								<Link
									href='/changelog'
									onClick={() => setActive(null)}
									className='group inline-flex items-center gap-1 rounded-md px-2 py-1 text-zinc-400 transition-colors hover:text-zinc-600'
								>
									<span>更新日志</span>
									<span
										aria-hidden='true'
										className='transition-transform duration-150 group-hover:translate-x-0.5'
									>
										→
									</span>
								</Link>
							</div>
						</div>
					)}
				</DialogPrimitive.Content>
			</DialogPortal>
		</Dialog>
	);
}
