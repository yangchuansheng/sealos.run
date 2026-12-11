import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';
import { Link } from '@/libs/i18n/navigation';

type CTASectionProps = {
	downloadsHref: string;
	docHref: string;
};

export function CTASection({ downloadsHref, docHref }: CTASectionProps) {
	return (
		<div className='flex w-full flex-col items-start justify-between gap-10 lg:flex-row lg:items-end'>
			<div className='flex flex-col items-start justify-between gap-4'>
				<p className='text-xl font-medium whitespace-pre-wrap'>现在开始开发</p>
				<div className='flex flex-col justify-center'>
					<p className='text-2xl font-semibold text-balance whitespace-pre-wrap sm:text-3xl lg:text-4xl'>
						创建专属 <span className='text-brand'>DevBox 云开发环境</span>
						，从编码到发布一站完成
					</p>
				</div>
			</div>
			<div className='flex w-full flex-col items-start gap-2.5 sm:w-auto'>
				<div className='flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center'>
					<Link
						href={downloadsHref}
						data-track='cta_click'
						data-track-label='devbox_bottom_download'
						className='bg-[#171717] hover:bg-black active:bg-black inline-flex h-12 w-full items-center justify-center rounded-full px-7 text-base font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff] sm:w-auto'
					>
						下载 Sealos
					</Link>
					<LandingOutlineButton
						href={docHref}
						size='lg'
						borderStyle='dashed'
						showIcon={false}
						className='w-full sm:w-auto'
						data-track='cta_click'
						data-track-label='devbox_bottom_docs'
					>
						查看文档
					</LandingOutlineButton>
				</div>
				<p className='text-muted-foreground text-xs'>首次下载登录并完成实名，赠 ¥10 余额</p>
			</div>
		</div>
	);
}
