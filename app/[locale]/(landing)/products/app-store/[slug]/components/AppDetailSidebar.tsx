import { ArrowUpRightIcon } from '@/assets/icons';
import { APPSTORE_CATEGORY_LABELS } from '@/libs/appstore/constants';
import type { AppStoreTemplate } from '@/libs/appstore/types';
import { Button } from '@/libs/components/ui/button';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { type DesktopDownloads, getDirectDesktopDownloadItems } from '@/libs/utils/desktop-downloads';
import { buildDownloadsHrefForIntercept, buildSealosTemplateDeeplink } from '@/libs/utils/sealos-deeplink';
import { AppInputsTable } from './AppInputsTable';

const installerTrackSuffixes = {
	macArm64: 'mac_arm64',
	macX64: 'mac_x64',
	windows: 'windows',
} as const;

export function AppDetailSidebar({
	template,
	downloads = {},
	downloadsEnabled = true,
	isCircuitBroken = false,
}: {
	template: AppStoreTemplate;
	downloads?: DesktopDownloads;
	downloadsEnabled?: boolean;
	isCircuitBroken?: boolean;
}) {
	const categoryLabel = APPSTORE_CATEGORY_LABELS[template.category];
	const showWebsite = Boolean(template.website && template.website !== template.github);
	const directDownloads = getDirectDesktopDownloadItems(downloads, downloadsEnabled);
	const templateDeeplink = isCircuitBroken ? null : buildSealosTemplateDeeplink(template.templateName);
	const downloadsHref = buildDownloadsHrefForIntercept(
		`/products/app-store/${template.slug}`,
		isCircuitBroken ? null : template.templateName,
	);

	return (
		<aside className='flex flex-col gap-5'>
			<div className='border-border border-hairline rounded-xl border bg-zinc-50 p-5'>
				<h2 className='text-foreground text-base font-semibold'>
					{isCircuitBroken ? '模板维护说明' : `部署 ${template.title} 到 Sealos`}
				</h2>
				<p className='text-muted-foreground mt-2 text-sm leading-relaxed'>
					{isCircuitBroken
						? '当前模板维护中，暂不支持一键部署。您可前往应用商店按需搜索其他开源项目。'
						: '无需编写 Kubernetes YAML，系统自动部署所需容器与依赖服务，并生成公网 HTTPS 访问入口。'}
				</p>
				{isCircuitBroken ? (
					<Button
						asChild
						variant='outline'
						size='lg'
						className='mt-4 w-full rounded-full'
					>
						<Link
							href='/products/app-store'
							data-track='cta_click'
							data-track-label='appstore_sidebar_browse_alternatives'
						>
							<span>前往应用商店</span>
						</Link>
					</Button>
				) : (
					<div className='mt-4 flex flex-col gap-2'>
						<Link
							href={downloadsHref}
							data-track='cta_click'
							data-track-label='appstore_sidebar_download'
							className='bg-[#171717] hover:bg-black active:bg-black inline-flex h-10 w-full items-center justify-center rounded-full px-4 text-sm font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
						>
							下载 Sealos
						</Link>
						{templateDeeplink && (
							<a
								href={templateDeeplink}
								data-track='template_click'
								data-template-slug={template.templateName}
								data-track-label='appstore_sidebar_deeplink'
								className='desktop-deeplink border-brand/40 text-brand hover:bg-blue-50/70 hidden h-9 w-full items-center justify-center gap-1.5 rounded-full border bg-white px-4 text-xs font-medium transition-colors lg:inline-flex'
							>
								<span>已安装？直接打开 Sealos</span>
								<Icon
									src={ArrowUpRightIcon}
									className='size-3.5'
									aria-hidden
								/>
							</a>
						)}
						<p className='text-muted-foreground mt-1 text-xs'>首次下载登录并完成实名，赠 ¥10 余额</p>

						{directDownloads.length > 0 && (
							<div className='mt-2 hidden flex-wrap items-center gap-1.5 lg:flex'>
								<span className='text-muted-foreground text-xs'>直接下载：</span>
								{directDownloads.map((item) => (
									<a
										key={item.key}
										href={item.href}
										download
										data-desktop-download=''
										data-track-label={`appstore_sidebar_installer_${installerTrackSuffixes[item.key]}`}
										data-template-slug={template.templateName}
										className='border-border text-foreground hover:border-brand hover:text-brand inline-flex items-center rounded-full border bg-white px-2.5 py-1 text-xs font-medium transition-colors'
									>
										{item.label}
									</a>
								))}
							</div>
						)}
					</div>
				)}
			</div>

			{!isCircuitBroken && <AppInputsTable inputs={template.inputs} />}

			<div className='border-border border-hairline rounded-xl border bg-white p-5'>
				<h2 className='text-foreground text-base font-semibold'>应用信息</h2>
				<dl className='mt-3 flex flex-col gap-2.5 text-sm'>
					<div className='flex items-center justify-between gap-4'>
						<dt className='text-muted-foreground'>所属分类</dt>
						<dd className='text-foreground font-medium'>{categoryLabel}</dd>
					</div>
					<div className='flex items-center justify-between gap-4'>
						<dt className='text-muted-foreground'>模板名</dt>
						<dd className='text-foreground font-mono text-xs'>{template.templateName}</dd>
					</div>
					{template.starsText && (
						<div className='flex items-center justify-between gap-4'>
							<dt className='text-muted-foreground'>GitHub Stars</dt>
							<dd className='text-foreground font-medium'>{template.starsText}</dd>
						</div>
					)}
					{template.licenseText && (
						<div className='flex items-center justify-between gap-4'>
							<dt className='text-muted-foreground'>开源协议</dt>
							<dd className='text-foreground font-medium'>{template.licenseText}</dd>
						</div>
					)}
					{template.github && (
						<div className='flex items-center justify-between gap-4'>
							<dt className='text-muted-foreground'>源码仓库</dt>
							<dd>
								<a
									href={template.github}
									target='_blank'
									rel='noopener noreferrer'
									className='text-brand inline-flex items-center gap-1 hover:underline'
								>
									<span>GitHub</span>
									<Icon
										src={ArrowUpRightIcon}
										className='size-3.5'
										aria-hidden
									/>
								</a>
							</dd>
						</div>
					)}
					{showWebsite && (
						<div className='flex items-center justify-between gap-4'>
							<dt className='text-muted-foreground'>官方网站</dt>
							<dd>
								<a
									href={template.website}
									target='_blank'
									rel='noopener noreferrer'
									className='text-brand inline-flex items-center gap-1 hover:underline'
								>
									<span>访问官网</span>
									<Icon
										src={ArrowUpRightIcon}
										className='size-3.5'
										aria-hidden
									/>
								</a>
							</dd>
						</div>
					)}
				</dl>
			</div>
		</aside>
	);
}
