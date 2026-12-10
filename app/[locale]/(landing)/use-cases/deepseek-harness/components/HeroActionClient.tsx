'use client';

import { useSearchParams } from 'next/navigation';
import React from 'react';
import downloadStyles from '@/app/[locale]/(landing)/downloads/sections/DownloadContent.module.css';
import { CheckIcon, ChevronDownIcon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import type { DesktopDownloads } from '@/libs/utils/desktop-downloads';
import { renderHighlightedPriceText } from '../../_shared/highlight-price-text';
import { copyToClipboard } from '../utils/clipboard';
import { buildInviteHandoffHref, buildShareCopyPayload, parseValidInviteCode } from '../utils/invite';
import { CopyIcon } from './CopyIcon';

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

function RewardIcon() {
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

export interface HeroActionClientProps {
	downloads: DesktopDownloads;
	inviteHandoffHref: string | null;
	shareCopyPayload: string;
	rewardLine: string;
	inviteRewardLine?: string;
	rewardHighlight?: boolean;
}

function InviteParamSync({ onCodeChange }: { onCodeChange: (code: string | null) => void }) {
	const searchParams = useSearchParams();
	const validCode = parseValidInviteCode(searchParams.get('invite') ?? undefined);

	React.useEffect(() => {
		onCodeChange(validCode);
	}, [onCodeChange, validCode]);

	return null;
}

export function HeroActionClient({
	downloads,
	inviteHandoffHref,
	shareCopyPayload,
	rewardLine,
	inviteRewardLine,
}: HeroActionClientProps) {
	const [copied, setCopied] = React.useState(false);
	const [macMenuOpen, setMacMenuOpen] = React.useState(false);
	const [clientInviteCode, setClientInviteCode] = React.useState<string | null>(null);
	const wrapperRef = React.useRef<HTMLDivElement>(null);
	const triggerRef = React.useRef<HTMLButtonElement>(null);
	const lastPointerType = React.useRef<string>('');
	const resetTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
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

	React.useEffect(() => () => clearTimeout(resetTimer.current), []);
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

	const activeInviteHref = clientInviteCode ? buildInviteHandoffHref(clientInviteCode) : inviteHandoffHref;
	const activeShareCopyPayload = clientInviteCode ? buildShareCopyPayload(clientInviteCode) : shareCopyPayload;
	const activeRewardLine = activeInviteHref && inviteRewardLine ? inviteRewardLine : rewardLine;
	const macUrl = downloads.macArm64 ?? downloads.macX64;

	const handleCopy = async () => {
		const ok = await copyToClipboard(activeShareCopyPayload);
		if (!ok) return;
		setCopied(true);
		clearTimeout(resetTimer.current);
		resetTimer.current = setTimeout(() => setCopied(false), 2400);
	};

	return (
		<div className={downloadStyles['downloadControls']}>
			<React.Suspense fallback={null}>
				<InviteParamSync onCodeChange={setClientInviteCode} />
			</React.Suspense>
			<div className={downloadStyles['downloadButtons']}>
				{activeInviteHref ? (
					<Link href={activeInviteHref}>领取邀请礼并下载</Link>
				) : macUrl || downloads.windows ? (
					<>
						{macUrl && (
							<div
								ref={wrapperRef}
								className={downloadStyles['macDownloadWrapper']}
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
									<PlatformIcon platform='mac' />
									Mac 版下载
									<Icon
										src={ChevronDownIcon}
										className={`size-4 ${downloadStyles['macDownloadChevron']}`}
										aria-hidden
									/>
								</button>
								<div
									role='menu'
									aria-label='选择 Mac 芯片版本'
									aria-hidden={!macMenuOpen}
									className={downloadStyles['macDownloadMenu']}
									onPointerEnter={openOnMouseHover}
									onPointerLeave={scheduleClose}
									onBlur={closeOnBlurOutside}
								>
									{[
										{
											label: 'Apple 芯片',
											url: downloads.macArm64,
											trackLabel: 'dafeiyu_hero_mac_arm64',
										},
										{
											label: 'Intel 芯片',
											url: downloads.macX64,
											trackLabel: 'dafeiyu_hero_mac_x64',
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
												className={downloadStyles['macDownloadItem']}
												onClick={() => setMacMenuOpen(false)}
											>
												{label}
											</a>
										) : (
											<span
												key={label}
												role='menuitem'
												aria-disabled='true'
												tabIndex={-1}
												className={downloadStyles['macDownloadItemDisabled']}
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
								data-track-label='dafeiyu_hero_windows'
								aria-label='Windows 版下载'
							>
								<PlatformIcon platform='windows' />
								Windows 版下载
							</a>
						)}
					</>
				) : (
					<Link href='/'>下载 Sealos Desktop</Link>
				)}
			</div>

			<div className='mt-2.5 flex flex-wrap items-center justify-center gap-2.5'>
				<p className='inline-flex items-center gap-1.5 rounded-full border border-[#005bff]/18 bg-white/90 px-3.5 py-1 text-[13px] leading-5 text-[#404040] shadow-[0_1px_2px_rgba(0,91,255,0.06)] backdrop-blur-xs'>
					<span className='text-[#005bff]'>
						<RewardIcon />
					</span>
					<span>{renderHighlightedPriceText(activeRewardLine)}</span>
				</p>

				<button
					type='button'
					onClick={handleCopy}
					aria-label={copied ? '已复制到剪贴板' : '复制本页链接，到电脑上打开'}
					className='inline-flex h-[30px] cursor-pointer items-center gap-1.5 rounded-full border border-zinc-200/80 bg-white/80 px-3 text-xs font-medium text-zinc-600 shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition-all hover:border-zinc-300 hover:bg-white hover:text-zinc-900'
				>
					{copied ? (
						<Icon
							src={CheckIcon}
							className='size-3.5 text-emerald-600'
							aria-hidden
						/>
					) : (
						<CopyIcon className='size-3.5 text-zinc-400' />
					)}
					<span aria-live='polite'>
						{activeInviteHref
							? copied
								? '已复制邀请链接'
								: '复制邀请链接'
							: copied
								? '已复制本页链接'
								: '复制本页链接'}
					</span>
				</button>

				<a
					href='https://cloud.sealos.run/'
					target='_blank'
					rel='noopener noreferrer'
					data-track-label='dafeiyu_hero_web_console'
					className='inline-flex h-[30px] items-center gap-1 rounded-full border border-zinc-200/80 bg-white/80 px-3 text-xs font-medium text-zinc-700 shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition-all hover:border-[#005bff]/40 hover:bg-white hover:text-[#005bff]'
				>
					免安装 · 网页端直接部署 →
				</a>
			</div>
		</div>
	);
}
