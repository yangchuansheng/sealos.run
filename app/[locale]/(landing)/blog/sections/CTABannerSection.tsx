import { DownloadButtons } from '@/app/[locale]/(landing)/downloads/components/DownloadButtons';
import { appDownloadsEnabled } from '@/app/[locale]/(landing)/downloads/utils/download.config';
import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';
import { renderRich } from '@/libs/i18n/rich';
import { getTranslations } from '@/libs/i18n/server';
import { TEMPLATE_CENTER_URL } from '@/libs/utils/console-links';
import { getDesktopDownloads } from '@/libs/utils/desktop-downloads';

export default async function CTABannerSection() {
	const [t, downloads] = await Promise.all([
		getTranslations('pages.blog.sections.ctaBanner'),
		appDownloadsEnabled ? getDesktopDownloads() : Promise.resolve({}),
	]);

	return (
		<section className='bg-muted py-16 lg:py-18'>
			<div className='container px-6 lg:px-20'>
				<div className='flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center'>
					<div className='flex flex-col gap-3'>
						<h2 className='text-xl font-medium lg:text-2xl'>{t('title')}</h2>
						<p className='text-2xl font-semibold sm:text-3xl'>{renderRich(t, 'description')}</p>
						<p className='text-muted-foreground text-sm sm:text-base'>
							下载 Sealos Desktop 首登实名即赠 ¥10 体验金，或直接在应用商店一键部署 300+ 开源应用。
						</p>
					</div>
					<div className='flex flex-col items-start gap-3'>
						<DownloadButtons
							downloads={downloads}
							enabled={appDownloadsEnabled}
							align='start'
						/>
						<LandingOutlineButton
							href={TEMPLATE_CENTER_URL}
							target='_blank'
							rel='noopener noreferrer'
							size='md'
							data-track='template_click'
							data-template-slug='blog-index-cta'
						>
							应用模板一键部署
						</LandingOutlineButton>
					</div>
				</div>
			</div>
		</section>
	);
}
