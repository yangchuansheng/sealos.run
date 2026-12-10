'use client';

import { useSearchParams } from 'next/navigation';
import React from 'react';
import { ChevronDownIcon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { dispatchAcquisitionEvent } from '@/libs/utils/acquisition-events';
import { type DesktopDownloadKey, type DesktopReleaseInfo, formatReleaseDateZh } from '@/libs/utils/desktop-downloads';
import { buildSealosTemplateDeeplink, sanitizeTemplateName } from '@/libs/utils/sealos-deeplink';
import { cn } from '@/libs/utils/styling';

type DetectedOs = 'mac' | 'windows' | null;

function detectClientOs(): DetectedOs {
	if (typeof navigator === 'undefined') return null;
	const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
	const platform = (nav.userAgentData?.platform || navigator.platform || navigator.userAgent || '').toLowerCase();
	if (platform.includes('mac')) return 'mac';
	if (platform.includes('win')) return 'windows';
	return null;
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
			// Clipboard API may be unavailable in restricted contexts; hash text remains selectable.
		}
	};

	return (
		<>
			<button
				type='button'
				aria-label={`复制 ${label} SHA-512 校验值`}
				onClick={handleCopy}
				className={cn(
					'shrink-0 cursor-pointer rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium transition-colors',
					copied
						? 'border-[#171717] bg-[#171717] text-white'
						: 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400 hover:text-[#171717]',
				)}
			>
				{copied ? '已复制' : '复制'}
			</button>
			<span
				className='sr-only'
				aria-live='polite'
			>
				{copied ? `${label} SHA-512 校验值已复制到剪贴板` : ''}
			</span>
		</>
	);
}

interface PlatformRowSpec {
	key: DesktopDownloadKey;
	os: 'windows' | 'mac';
	platformLabel: string;
	archFormat: string;
	extLabel: string;
	trackLabel: string;
}

const PLATFORM_ROWS: readonly PlatformRowSpec[] = [
	{
		key: 'windows',
		os: 'windows',
		platformLabel: 'Windows (64 位)',
		archFormat: 'x64 · .exe',
		extLabel: '下载 .exe',
		trackLabel: 'downloads_card_windows',
	},
	{
		key: 'macArm64',
		os: 'mac',
		platformLabel: 'Mac (Apple 芯片)',
		archFormat: 'ARM64 · .dmg',
		extLabel: '下载 .dmg',
		trackLabel: 'downloads_card_mac_arm64',
	},
	{
		key: 'macX64',
		os: 'mac',
		platformLabel: 'Mac (Intel 芯片)',
		archFormat: 'x64 · .dmg',
		extLabel: '下载 .dmg',
		trackLabel: 'downloads_card_mac_x64',
	},
];

function DownloadsTemplateSync({ onTemplateChange }: { onTemplateChange: (template: string | null) => void }) {
	const searchParams = useSearchParams();
	const searchKey = searchParams.toString();

	// Dispatched inside a Suspense-isolated child so static SSR of /downloads stays intact while
	// reacting to search-only SPA navigations (e.g. /downloads?template=dify -> /downloads).
	// Depends on <AcquisitionObserver /> mounting before {children} in app/[locale]/layout.tsx.
	React.useEffect(() => {
		const rawTemplate = new URLSearchParams(searchKey).get('template');
		const safeTemplate = sanitizeTemplateName(rawTemplate);
		onTemplateChange(safeTemplate);
		dispatchAcquisitionEvent('downloads_page_view', safeTemplate ? { template_slug: safeTemplate } : undefined);
	}, [searchKey, onTemplateChange]);

	return null;
}

export function DownloadsPlatformCards({
	releaseInfo,
	enabled = true,
	h1,
	lead,
	preview,
}: {
	releaseInfo: DesktopReleaseInfo;
	enabled?: boolean;
	h1: string;
	lead: string;
	preview?: React.ReactNode;
}) {
	const [detectedOs, setDetectedOs] = React.useState<DetectedOs>(null);
	const [matrixOpen, setMatrixOpen] = React.useState(true);
	const [templateParam, setTemplateParam] = React.useState<string | null>(null);
	const [templateLaunchClicked, setTemplateLaunchClicked] = React.useState(false);

	React.useEffect(() => {
		setDetectedOs(detectClientOs());
	}, []);

	const handleTemplateChange = React.useCallback((nextTemplate: string | null) => {
		setTemplateParam((prev) => {
			if (prev !== nextTemplate) {
				setTemplateLaunchClicked(false);
			}
			return nextTemplate;
		});
	}, []);

	const getHref = (key: DesktopDownloadKey) =>
		enabled ? (releaseInfo.assets[key]?.url ?? releaseInfo.downloads[key]) : undefined;

	const winHref = getHref('windows');
	const macArmHref = getHref('macArm64');
	const macX64Href = getHref('macX64');
	const formattedDate = formatReleaseDateZh(releaseInfo.releaseDate);

	const hasAnyDownload = Boolean(winHref || macArmHref || macX64Href);
	const preferMacPrimary = detectedOs === 'mac' && Boolean(macArmHref);

	const primaryAction = preferMacPrimary
		? {
				os: 'mac' as const,
				href: macArmHref,
				label: '下载 macOS 版',
				trackLabel: 'downloads_hero_mac_arm64',
			}
		: winHref
			? {
					os: 'windows' as const,
					href: winHref,
					label: '下载 Windows 版',
					trackLabel: 'downloads_hero_windows',
				}
			: {
					os: 'mac' as const,
					href: macArmHref ?? macX64Href,
					label: '下载 macOS 版',
					trackLabel: 'downloads_hero_mac_arm64',
				};

	const secondaryAction =
		primaryAction.os === 'mac'
			? winHref
				? {
						os: 'windows' as const,
						href: winHref,
						label: 'Windows 版 (.exe)',
						trackLabel: 'downloads_hero_windows',
					}
				: null
			: macArmHref
				? {
						os: 'mac' as const,
						href: macArmHref,
						label: 'macOS 版 (.dmg)',
						trackLabel: 'downloads_hero_mac_arm64',
					}
				: null;

	const availableRows = PLATFORM_ROWS.filter((row) => Boolean(getHref(row.key)));
	const orderedRows =
		detectedOs === 'mac'
			? [...availableRows.filter((r) => r.os === 'mac'), ...availableRows.filter((r) => r.os !== 'mac')]
			: availableRows;

	const templateDeeplink = templateParam ? buildSealosTemplateDeeplink(templateParam) : null;

	return (
		<>
			<React.Suspense fallback={null}>
				<DownloadsTemplateSync onTemplateChange={handleTemplateChange} />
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

				<div className='relative mx-auto flex w-full max-w-[780px] flex-col items-center px-5 pt-8 text-center sm:px-8 sm:pt-10 lg:pt-12'>
					<div className='inline-flex items-center gap-2 rounded-full border border-zinc-200/85 bg-white px-3 py-1 text-xs font-medium text-zinc-600 shadow-[0_1px_2px_rgba(0,0,0,0.03)] tabular-nums'>
						<span
							aria-hidden='true'
							className='size-1.5 rounded-full bg-[#005bff]'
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
						{h1}
					</h1>

					<p className='mt-3 max-w-[540px] text-[15.5px] leading-[1.68] text-pretty text-[#71717a] sm:text-[17px]'>
						{lead}
					</p>

					{hasAnyDownload && primaryAction.href ? (
						<>
							<div className='mt-6 flex w-full flex-col items-center justify-center sm:w-auto'>
								<a
									href={primaryAction.href}
									download
									data-desktop-download=''
									data-track-label={primaryAction.trackLabel}
									className='inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-full bg-[#171717] px-7 text-[15px] font-medium whitespace-nowrap text-white transition-colors hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff] sm:w-auto'
								>
									{primaryAction.os === 'mac' ? (
										<MacLogo className='size-4 shrink-0' />
									) : (
										<WindowsLogo className='size-3.5 shrink-0' />
									)}
									<span>{primaryAction.label}</span>
								</a>
							</div>

							<div className='mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[13px] text-zinc-500 sm:gap-x-3'>
								{secondaryAction?.href && (
									<>
										<a
											href={secondaryAction.href}
											download
											data-desktop-download=''
											data-track-label={secondaryAction.trackLabel}
											className='inline-flex items-center gap-1 py-0.5 transition-colors hover:text-[#171717]'
										>
											<span>{secondaryAction.label}</span>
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
								<a
									href='#all-versions'
									className='py-0.5 transition-colors hover:text-[#005bff]'
								>
									全部安装包与 SHA-512 ↓
								</a>
							</div>
						</>
					) : (
						<div className='mt-6 w-full max-w-[440px] rounded-2xl border border-zinc-200/85 bg-white p-5 text-center shadow-[0_1px_2px_rgba(0,0,0,0.03)]'>
							<p className='text-[14.5px] font-medium text-[#171717]'>安装包发布清单暂时无法获取</p>
							<p className='mt-1 text-[13px] text-zinc-500'>
								请稍后刷新页面重试，以获取最新正式版官方直链。
							</p>
							<button
								type='button'
								onClick={() => window.location.reload()}
								className='mt-3.5 inline-flex h-9 cursor-pointer items-center rounded-full bg-[#171717] px-5 text-xs font-medium text-white transition-colors hover:bg-zinc-800'
							>
								刷新重试
							</button>
						</div>
					)}

					<div className='mt-4'>
						<span className='inline-flex items-center gap-2 rounded-full border border-[#005bff]/18 bg-[#f5f8ff]/80 px-3.5 py-1 text-[12.5px] leading-5 text-zinc-700'>
							<GiftIcon className='size-3.5 shrink-0 text-[#005bff]' />
							<span>
								首次下载登录并完成实名，赠{' '}
								<strong className='font-semibold text-[#005bff] tabular-nums'>¥10</strong> 余额
							</span>
						</span>
					</div>

					{templateParam && templateDeeplink && (
						<div className='mt-5 w-full max-w-[640px] rounded-2xl border border-[#005bff]/20 bg-[#f5f8ff]/85 px-4 py-3 text-left text-[13.5px] text-zinc-700'>
							<div className='flex flex-wrap items-center justify-between gap-2.5'>
								<span>
									安装并登录 Sealos 后，可直接拉起模板{' '}
									<strong className='font-semibold text-[#171717]'>{templateParam}</strong>
								</span>
								<a
									href={templateDeeplink}
									data-track='template_click'
									data-template-slug={templateParam}
									data-track-label='downloads_template_deeplink'
									onClick={() => setTemplateLaunchClicked(true)}
									className='inline-flex h-8 shrink-0 items-center rounded-full border border-[#005bff]/30 bg-white px-3.5 text-xs font-medium text-[#005bff] transition-colors hover:border-[#005bff] hover:bg-[#005bff] hover:text-white'
								>
									装好后直接部署 →
								</a>
							</div>
							{templateLaunchClicked && (
								<p className='mt-2 text-xs text-zinc-500'>
									未弹出应用窗口？请先完成上方 Sealos 下载与安装后再点击重试。
								</p>
							)}
						</div>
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
						官方直链下载，支持按平台架构与 SHA-512 核对文件完整性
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
							<span className='rounded-full bg-[#f5f8ff] px-2.5 py-0.5 text-xs font-medium text-[#005bff] ring-1 ring-[#005bff]/15 ring-inset'>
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
						{orderedRows.length > 0 ? (
							<>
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
										if (!href) return null;
										const asset = enabled ? releaseInfo.assets[row.key] : undefined;
										const sha512 = asset?.sha512;
										const isCurrentOs = detectedOs === row.os;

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
															<span className='shrink-0 rounded-full bg-[#f5f8ff] px-2 py-0.5 text-[11px] font-medium text-[#005bff] ring-1 ring-[#005bff]/15 ring-inset'>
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
															<span className='text-xs text-zinc-400'>
																发布清单暂未提供校验值
															</span>
														)}
													</div>

													<div className='flex justify-end'>
														<a
															href={href}
															download
															data-desktop-download=''
															data-track-label={row.trackLabel}
															className='inline-flex h-8.5 items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3.5 text-[13px] font-medium whitespace-nowrap text-[#171717] transition-colors hover:border-[#005bff] hover:text-[#005bff]'
														>
															<span>{row.extLabel}</span>
															<DownloadGlyph className='size-3.5' />
														</a>
													</div>
												</div>

												{/* Mobile stacked row */}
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
																<span className='rounded-full bg-[#f5f8ff] px-2 py-0.5 text-[11px] font-medium text-[#005bff] ring-1 ring-[#005bff]/15 ring-inset'>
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

													<a
														href={href}
														download
														data-desktop-download=''
														data-track-label={`${row.trackLabel}_mobile`}
														className='inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full border border-zinc-300 bg-white text-[13.5px] font-medium text-[#171717] transition-colors hover:border-[#005bff] hover:text-[#005bff]'
													>
														<span>{row.extLabel}</span>
														<DownloadGlyph className='size-3.5' />
													</a>
												</div>
											</div>
										);
									})}
								</div>
							</>
						) : (
							<div className='px-6 py-8 text-sm text-zinc-500'>
								安装包发布清单暂时无法获取，请稍后刷新页面重试。
							</div>
						)}

						<div className='flex flex-col gap-2 border-t border-zinc-100 bg-zinc-50/60 px-4 py-3.5 text-[12.5px] text-zinc-500 sm:flex-row sm:items-center sm:justify-between sm:px-6'>
							<span>
								支持 Windows 10/11（64 位）与 macOS；不确定 Mac 芯片型号可点击左上角 
								→「关于本机」查看。
							</span>
							<Link
								href='/pricing/payg'
								className='inline-flex shrink-0 items-center gap-1 font-medium text-[#005bff] hover:underline'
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
