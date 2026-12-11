import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';
import { Link } from '@/libs/i18n/navigation';
import { renderRich } from '@/libs/i18n/rich';
import { getTranslations } from '@/libs/i18n/server';

export default async function CTABannerSection() {
	const t = await getTranslations('pages.blog.sections.ctaBanner');

	return (
		<section className='bg-muted py-16 lg:py-18'>
			<div className='container px-6 lg:px-20'>
				<div className='flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center'>
					<div className='flex flex-col gap-3'>
						<h2 className='text-xl font-medium lg:text-2xl'>{t('title')}</h2>
						<p className='text-2xl font-semibold sm:text-3xl'>{renderRich(t, 'description')}</p>
						<p className='text-muted-foreground text-sm sm:text-base'>
							<span className='text-brand font-medium'>首次下载登录并完成实名，赠 ¥10 余额</span>
							，按量计费、暂停不计费。
						</p>
					</div>
					<div className='flex flex-wrap items-center gap-3'>
						<Link
							href='/downloads?from=/blog'
							data-track='cta_click'
							data-track-label='blog_index_download'
							className='bg-[#171717] hover:bg-black active:bg-black inline-flex h-11 items-center justify-center rounded-full px-6 text-sm font-medium whitespace-nowrap text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
						>
							下载 Sealos
						</Link>
						<LandingOutlineButton
							href='/products/app-store'
							size='md'
							data-track='cta_click'
							data-track-label='blog_index_appstore'
						>
							浏览应用商店模板
						</LandingOutlineButton>
					</div>
				</div>
			</div>
		</section>
	);
}
