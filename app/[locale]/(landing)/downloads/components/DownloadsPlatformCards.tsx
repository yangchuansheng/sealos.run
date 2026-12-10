'use client';

import React from 'react';
import {
	type DesktopDownloadKey,
	type DesktopReleaseInfo,
	formatInstallerFileSize,
	formatReleaseDateZh,
} from '@/libs/utils/desktop-downloads';
import { cn } from '@/libs/utils/styling';

type DetectedOs = 'mac' | 'windows' | 'linux' | null;

function detectClientOs(): DetectedOs {
	if (typeof navigator === 'undefined') return null;
	const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
	const platform = (nav.userAgentData?.platform || navigator.platform || navigator.userAgent || '').toLowerCase();
	if (platform.includes('mac')) return 'mac';
	if (platform.includes('win')) return 'windows';
	if (platform.includes('linux') && !platform.includes('android')) return 'linux';
	return null;
}

function MacLogo() {
	return (
		<svg
			aria-hidden='true'
			viewBox='0 0 18 20'
			width='20'
			height='22'
			fill='currentColor'
		>
			<path d='M13.2 3.2C14 2.3 14.3 1.2 14.2 0c-1.1.1-2.3.8-3 1.6-.7.8-1.2 1.9-1.1 3 1.2.1 2.3-.5 3.1-1.4ZM16.7 14.6c-.4 1-1 2-1.7 3-1 1.3-1.9 2.4-3.2 2.4-1.2 0-1.6-.8-3.1-.8s-2 .8-3.2.8C4.2 20 3.3 18.9 2.4 17.6.2 14.5-.7 8.8 1.6 6.3c1-1.1 2.3-1.7 3.7-1.7 1.2 0 2.3.8 3.1.8s2.2-1 3.7-.8c1.3 0 2.7.7 3.5 1.8-3.1 1.9-2.6 6.2 1.1 8.2Z' />
		</svg>
	);
}

function WindowsLogo() {
	return (
		<svg
			aria-hidden='true'
			viewBox='0 0 18 18'
			width='19'
			height='19'
			fill='currentColor'
		>
			<path d='M0 2.5 7.5 1.4v7H0Zm8.5-1.2L18 0v8.4H8.5ZM0 9.5h7.5v7.1L0 15.5Zm8.5 0H18V18l-9.5-1.3Z' />
		</svg>
	);
}

function DownloadArrowIcon() {
	return (
		<svg
			aria-hidden='true'
			viewBox='0 0 16 16'
			width='15'
			height='15'
			fill='none'
			stroke='currentColor'
			strokeWidth='1.7'
			strokeLinecap='round'
			strokeLinejoin='round'
		>
			<path d='M8 2.5v8.25' />
			<path d='M4.75 7.75 8 11l3.25-3.25' />
			<path d='M2.75 13.25h10.5' />
		</svg>
	);
}

function CopyChecksumButton({ sha512 }: { sha512: string }) {
	const [copied, setCopied] = React.useState(false);
	const timerRef = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

	React.useEffect(() => () => clearTimeout(timerRef.current), []);

	const handleCopy = async () => {
		try {
			await navigator.clipboard.writeText(sha512);
			setCopied(true);
			clearTimeout(timerRef.current);
			timerRef.current = setTimeout(() => setCopied(false), 1800);
		} catch {
			// Clipboard API may be unavailable in restricted contexts; the hash remains selectable.
		}
	};

	return (
		<button
			type='button'
			aria-label='复制 SHA-512 校验值'
			onClick={handleCopy}
			className='shrink-0 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:text-zinc-950'
		>
			{copied ? '已复制' : '复制'}
		</button>
	);
}

interface PlatformCardSpec {
	key: DesktopDownloadKey;
	os: 'mac' | 'windows';
	title: string;
	archBadge: string;
	subtitle: string;
	packageFormat: string;
	buttonLabel: string;
	trackLabel: string;
	osHint: string;
}

const PLATFORM_CARDS: readonly PlatformCardSpec[] = [
	{
		key: 'macArm64',
		os: 'mac',
		title: 'macOS（Apple 芯片）',
		archBadge: 'ARM64 · M1 / M2 / M3 / M4',
		subtitle: '适用于 2020 年底及之后搭载 Apple Silicon 芯片的 Mac。',
		packageFormat: '.dmg 安装包',
		buttonLabel: '下载 Mac (Apple 芯片)',
		trackLabel: 'downloads_card_mac_arm64',
		osHint: '当前系统 · Mac',
	},
	{
		key: 'macX64',
		os: 'mac',
		title: 'macOS（Intel 芯片）',
		archBadge: 'x64 · Intel Core',
		subtitle: '适用于搭载 Intel 处理器的 Mac 机型。',
		packageFormat: '.dmg 安装包',
		buttonLabel: '下载 Mac (Intel 芯片)',
		trackLabel: 'downloads_card_mac_x64',
		osHint: '当前系统 · Mac',
	},
	{
		key: 'windows',
		os: 'windows',
		title: 'Windows（64 位）',
		archBadge: 'x64 · Windows 10 / 11',
		subtitle: '适用于 64 位 Windows 10 与 Windows 11 桌面系统。',
		packageFormat: '.exe 安装包',
		buttonLabel: '下载 Windows 版',
		trackLabel: 'downloads_card_windows',
		osHint: '当前系统推荐',
	},
] as const;

export interface DownloadsPlatformCardsProps {
	releaseInfo: DesktopReleaseInfo;
	enabled: boolean;
}

export function DownloadsPlatformCards({ releaseInfo, enabled }: DownloadsPlatformCardsProps) {
	const [detectedOs, setDetectedOs] = React.useState<DetectedOs>(null);

	React.useEffect(() => {
		setDetectedOs(detectClientOs());
	}, []);

	const hasAnyDownload = Boolean(
		releaseInfo.downloads.macArm64 || releaseInfo.downloads.macX64 || releaseInfo.downloads.windows,
	);

	return (
		<div className='mx-auto mt-10 w-full max-w-[1060px]'>
			<div className='grid grid-cols-1 gap-5 md:grid-cols-3'>
				{PLATFORM_CARDS.map((card) => {
					const asset = enabled ? releaseInfo.assets[card.key] : undefined;
					const href = asset?.url ?? (enabled ? releaseInfo.downloads[card.key] : undefined);
					const sizeLabel = formatInstallerFileSize(asset?.size);
					const versionLabel = asset?.version ?? releaseInfo.version;
					const dateLabel = formatReleaseDateZh(asset?.releaseDate ?? releaseInfo.releaseDate);
					const isMatchedOs = detectedOs === card.os;

					return (
						<article
							key={card.key}
							data-platform-card={card.key}
							className={cn(
								'flex flex-col justify-between rounded-2xl border bg-white p-6 text-left shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all',
								isMatchedOs
									? 'border-[#005bff]/55 ring-1 ring-[#005bff]/20 shadow-[0_10px_28px_-18px_rgba(0,91,255,0.28)]'
									: 'border-zinc-200/90 hover:border-zinc-300',
							)}
						>
							<div>
								<div className='flex items-start justify-between gap-3'>
									<div className='inline-flex size-11 items-center justify-center rounded-xl border border-zinc-200/80 bg-[#fafafa] text-[#171717]'>
										{card.os === 'mac' ? <MacLogo /> : <WindowsLogo />}
									</div>
									{isMatchedOs && (
										<span className='inline-flex items-center rounded-full bg-[#005bff]/10 px-2.5 py-1 text-[11px] font-medium text-[#005bff]'>
											{card.osHint}
										</span>
									)}
								</div>

								<h2 className='text-foreground mt-4 text-lg font-semibold tracking-tight'>
									{card.title}
								</h2>
								<p className='mt-1 font-mono text-xs text-zinc-500'>{card.archBadge}</p>
								<p className='mt-2.5 text-sm leading-relaxed text-zinc-600'>{card.subtitle}</p>
							</div>

							<div className='mt-6'>
								{href ? (
									<a
										href={href}
										download
										data-desktop-download=''
										data-track-label={card.trackLabel}
										className={cn(
											'inline-flex h-11 w-full items-center justify-center gap-2 rounded-full px-5 text-sm font-medium transition-colors',
											isMatchedOs
												? 'bg-[#005bff] text-white hover:bg-[#004ce0]'
												: 'bg-[#171717] text-white hover:bg-zinc-800',
										)}
									>
										<DownloadArrowIcon />
										<span>{card.buttonLabel}</span>
									</a>
								) : (
									<p className='rounded-xl border border-dashed border-zinc-200 bg-[#fafafa] px-4 py-2.5 text-center text-xs text-zinc-500'>
										安装包暂时不可用，请稍后刷新重试
									</p>
								)}

								<dl className='mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500'>
									<div>
										<dt className='sr-only'>格式</dt>
										<dd>{card.packageFormat}</dd>
									</div>
									{versionLabel && (
										<>
											<span aria-hidden='true'>·</span>
											<div>
												<dt className='sr-only'>版本</dt>
												<dd className='font-mono'>v{versionLabel}</dd>
											</div>
										</>
									)}
									{sizeLabel && (
										<>
											<span aria-hidden='true'>·</span>
											<div>
												<dt className='sr-only'>文件大小</dt>
												<dd className='tabular-nums'>{sizeLabel}</dd>
											</div>
										</>
									)}
									{dateLabel && (
										<>
											<span aria-hidden='true'>·</span>
											<div>
												<dt className='sr-only'>发布日期</dt>
												<dd className='tabular-nums'>{dateLabel}</dd>
											</div>
										</>
									)}
								</dl>

								{asset?.sha512 && (
									<details className='mt-3 rounded-xl border border-zinc-200/75 bg-[#fafafa] px-3 py-2 text-xs'>
										<summary className='cursor-pointer font-medium text-zinc-600 select-none hover:text-zinc-900'>
											查看 SHA-512 校验值
										</summary>
										<div className='mt-2 flex items-start justify-between gap-2'>
											<code className='min-w-0 break-all font-mono text-[11px] leading-relaxed text-zinc-600'>
												{asset.sha512}
											</code>
											<CopyChecksumButton sha512={asset.sha512} />
										</div>
									</details>
								)}
							</div>
						</article>
					);
				})}
			</div>

			{!hasAnyDownload && enabled && (
				<p className='mt-4 text-center text-sm text-zinc-500'>
					安装包清单暂时无法拉取，请稍后刷新重试，或先直接进入网页端控制台使用。
				</p>
			)}

			<p className='mt-4 text-center text-xs text-zinc-500'>
				不确定 Mac 芯片型号？点击屏幕左上角苹果图标 →「关于本机」查看芯片信息。
			</p>

			<div
				className={cn(
					'mt-5 flex flex-col items-start justify-between gap-3 rounded-2xl border px-5 py-4 text-left sm:flex-row sm:items-center',
					detectedOs === 'linux'
						? 'border-[#005bff]/45 bg-[#005bff]/[0.04]'
						: 'border-zinc-200/85 bg-white/90',
				)}
			>
				<div className='text-sm leading-relaxed text-zinc-600'>
					<span className='text-foreground font-medium'>使用 Linux 或不想安装客户端？</span> Linux
					桌面版暂未发布，可直接打开浏览器使用网页端控制台，或在终端使用{' '}
					<a
						href='/docs'
						className='font-medium text-[#005bff] underline decoration-[#005bff]/35 underline-offset-2 hover:decoration-[#005bff]'
					>
						官方文档与 CLI
					</a>
					。
				</div>
				<a
					href='https://cloud.sealos.run/'
					target='_blank'
					rel='noopener noreferrer'
					data-track='console_click'
					data-track-label='downloads_linux_web_console'
					className='inline-flex h-9 shrink-0 items-center justify-center rounded-full border border-zinc-300 bg-white px-4 text-xs font-medium text-zinc-800 transition-colors hover:border-[#005bff]/60 hover:text-[#005bff]'
				>
					打开网页端控制台 ↗
				</a>
			</div>
		</div>
	);
}
