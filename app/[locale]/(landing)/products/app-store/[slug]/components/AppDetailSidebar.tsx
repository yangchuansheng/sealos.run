import { ArrowUpRightIcon } from '@/assets/icons';
import { APPSTORE_CATEGORY_LABELS } from '@/libs/appstore/constants';
import type { AppStoreTemplate } from '@/libs/appstore/types';
import { Button } from '@/libs/components/ui/button';
import { Icon } from '@/libs/components/ui/icon';
import { AppInputsTable } from './AppInputsTable';

export function AppDetailSidebar({ template, deployUrl }: { template: AppStoreTemplate; deployUrl: string }) {
	const categoryLabel = APPSTORE_CATEGORY_LABELS[template.category];
	const showWebsite = Boolean(template.website && template.website !== template.github);

	return (
		<aside className='flex flex-col gap-5'>
			<div className='border-border border-hairline rounded-xl border bg-zinc-50 p-5'>
				<h2 className='text-foreground text-base font-semibold'>部署 {template.title} 到 Sealos</h2>
				<p className='text-muted-foreground mt-2 text-sm leading-relaxed'>
					无需编写 Kubernetes YAML，系统自动拉起所需容器与依赖服务，并生成公网 HTTPS 访问入口。
				</p>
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
