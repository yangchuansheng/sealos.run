import { ArrowUpRightIcon } from '@/assets/icons';
import { APPSTORE_CATEGORY_LABELS } from '@/libs/appstore/constants';
import type { AppStoreTemplate } from '@/libs/appstore/types';
import { SealosTemplateDeeplinkAnchor } from '@/libs/components/SealosTemplateDeeplinkAnchor';
import { Button } from '@/libs/components/ui/button';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { type DesktopDownloads, getDirectDesktopDownloadItems } from '@/libs/utils/desktop-downloads';
import { buildDownloadsHrefForIntercept, buildSealosTemplateDeeplink } from '@/libs/utils/sealos-deeplink';
import { AppInputsTable } from './AppInputsTable';

export function AppDetailSidebar({
	template,
	deployUrl,
	downloads = {},
	downloadsEnabled = true,
	isCircuitBroken = false,
}: {
	template: AppStoreTemplate;
	deployUrl: string;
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
					{isCircuitBroken ? '使用 Sealos 部署开源应用' : `部署 ${template.title} 到 Sealos`}
				</h2>
				<p className='text-muted-foreground mt-2 text-sm leading-relaxed'>
					{isCircuitBroken
						? '当前模板维护中，建议前往应用商店选用同类模板，或下载 Sealos 一键启动其他项目。'
						: '无需编写 Kubernetes YAML，系统自动拉起所需容器与依赖服务，并生成公网 HTTPS 访问入口。'}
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
							<span>浏览其他应用模板</span>
						</Link>
					</Button>
				) : templateDeeplink ? (
					<div className='mt-4 flex flex-col gap-2'>
						<Button
							asChild
							size='lg'
							className='w-full rounded-full'
						>
							<SealosTemplateDeeplinkAnchor
								deeplinkHref={templateDeeplink}
								mobileHref={deployUrl}
								data-track='template_click'
								data-template-slug={template.templateName}
								data-track-label='appstore_sidebar_deeplink'
							>
								<span>在 Sealos 中一键部署</span>
								<Icon
									src={ArrowUpRightIcon}
									className='size-4'
									aria-hidden
								/>
							</SealosTemplateDeeplinkAnchor>
						</Button>
						<Button
							asChild
							variant='outline'
							size='sm'
							className='border-brand/40 text-brand hover:bg-blue-50/70 w-full rounded-full bg-white'
						>
							<Link
								href={downloadsHref}
								data-track='cta_click'
								data-track-label='appstore_sidebar_download_guide'
							>
								<span>还没安装？立即下载 Sealos</span>
							</Link>
						</Button>
						<a
							href={deployUrl}
							target='_blank'
							rel='noopener noreferrer'
							data-track='console_click'
							data-template-slug={template.templateName}
							data-track-label='appstore_sidebar_web_deploy'
							data-web-intercept='bypass'
							className='text-muted-foreground hover:text-foreground pt-1 text-center text-xs underline-offset-4 transition-colors hover:underline'
						>
							继续在网页控制台部署 →
						</a>
					</div>
				) : (
					<Button
						asChild
						size='lg'
						className='mt-4 w-full rounded-full'
					>
						<a
							href={deployUrl}
							target='_blank'
							rel='noopener noreferrer'
							data-track='template_click'
							data-template-slug={template.templateName}
						>
							<span>立即在 Sealos 部署</span>
							<Icon
								src={ArrowUpRightIcon}
								className='size-4'
								aria-hidden
							/>
						</a>
					</Button>
				)}
				{directDownloads.length > 0 && (
					<div className='border-border mt-4 flex flex-col gap-1.5 border-t pt-3.5'>
						<p className='text-muted-foreground text-xs font-medium'>首次下载登录并完成实名，赠 ¥10 余额</p>
						{directDownloads.map((item) => (
							<a
								key={item.key}
								href={item.href}
								download
								data-desktop-download=''
								className='border-border text-foreground hover:border-brand hover:text-brand inline-flex w-full items-center justify-center rounded-full border bg-white px-3 py-1.5 text-xs font-medium transition-colors'
							>
								{item.label}
							</a>
						))}
					</div>
				)}
			</div>

			<AppInputsTable inputs={template.inputs} />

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
