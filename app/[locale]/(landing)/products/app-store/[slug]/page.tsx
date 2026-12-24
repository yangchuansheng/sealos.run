import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { appDownloadsEnabled } from '@/app/[locale]/(landing)/downloads/utils/download.config';
import { FlatArrowRightIcon } from '@/assets/icons';
import { getRelatedBlogPostsForTemplate } from '@/libs/appstore/blog-links';
import { buildAppDetailFaqs } from '@/libs/appstore/faq';
import { getRelatedAppStoreTemplates, isCanonicalSlug, normalizeTemplateSlug } from '@/libs/appstore/helpers';
import { getAppStoreTemplateDetail, getAppStoreTemplates } from '@/libs/appstore/utils';
import { getAllPosts } from '@/libs/blog/utils';
import { DesktopConversionCta } from '@/libs/components/DesktopConversionCta';
import { H1DesktopStickyBar, H1InContentDownloadCard } from '@/libs/components/H1DownloadExperiment';
import { ProseImage } from '@/libs/components/prose';
import { Icon } from '@/libs/components/ui/icon';
import { Config } from '@/libs/config';
import { Link } from '@/libs/i18n/navigation';
import { ZEABUR_CREDIT_CNY } from '@/libs/pricing/migrate-from-zeabur';
import { formatCny } from '@/libs/pricing/payg-prices';
import { calculateRemoteDesktopCost, getNetworkPricePerGiB } from '@/libs/pricing/remote-desktop';
import {
	isRemoteDesktopTemplateSlug,
	REMOTE_SELF_HOSTED_PATH,
	UU_REMOTE_ALTERNATIVE_PATH,
} from '@/libs/seo/ad-use-cases';
import { HUB_PATH, isDafeiyuTemplateSlug } from '@/libs/seo/deepseek-harness';
import { getH1AppStoreVariant } from '@/libs/seo/h1-experiment';
import { serializeJsonLd } from '@/libs/seo/site';
import { isCircuitBrokenTemplateSlug } from '@/libs/utils/console-links';
import { getDesktopDownloads } from '@/libs/utils/desktop-downloads';
import { buildDownloadsHrefForIntercept, buildSealosTemplateDeeplink } from '@/libs/utils/sealos-deeplink';
import { getMDXComponents } from '@/mdx-components';
import { AppDetailFaqSection } from './components/AppDetailFaqSection';
import { AppDetailHero } from './components/AppDetailHero';
import { AppDetailSidebar } from './components/AppDetailSidebar';
import { AppScreenshotPreview } from './components/AppScreenshotPreview';
import { RelatedAppsSection } from './components/RelatedAppsSection';
import { RelatedBlogPostsSection } from './components/RelatedBlogPostsSection';
import { WhyDeploySection } from './components/WhyDeploySection';
import { buildAppDetailJsonLd, buildAppDetailMetadata } from './utils/seo';

export const revalidate = 300;
export const dynamicParams = true;

export function generateStaticParams() {
	return [];
}

type PageProps = {
	params: Promise<{
		locale: string;
		slug: string;
	}>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const { slug, locale } = await params;
	const detail = getAppStoreTemplateDetail(slug, locale);
	if (!detail) {
		return {};
	}

	return buildAppDetailMetadata(detail.template, locale);
}

export default async function AppStoreDetailPage({ params }: PageProps) {
	const { slug, locale } = await params;
	if (!isCanonicalSlug(slug)) {
		permanentRedirect(`/products/app-store/${normalizeTemplateSlug(slug)}`);
	}

	const detail = getAppStoreTemplateDetail(slug, locale);
	if (!detail) {
		notFound();
	}

	const { template, body: MDX } = detail;
	const [allTemplates, downloads] = await Promise.all([
		Promise.resolve(getAppStoreTemplates(locale)),
		appDownloadsEnabled ? getDesktopDownloads() : Promise.resolve({}),
	]);
	const liveBlogPosts = await getAllPosts(locale);
	const isCircuitBroken =
		isCircuitBrokenTemplateSlug(template.slug) || isCircuitBrokenTemplateSlug(template.templateName);
	const isH1ExpB = !isCircuitBroken && getH1AppStoreVariant(template.slug) === 'h1_exp_b';
	const relatedTemplates = isCircuitBroken ? [] : getRelatedAppStoreTemplates(allTemplates, template, 4);
	const templateDeeplink = isCircuitBroken ? null : buildSealosTemplateDeeplink(template.templateName);
	const downloadsHref = buildDownloadsHrefForIntercept(
		`/products/app-store/${template.slug}`,
		isCircuitBroken ? null : template.templateName,
	);
	const faqs = buildAppDetailFaqs(template, { isCircuitBroken });
	const relatedBlogPosts = getRelatedBlogPostsForTemplate(template, liveBlogPosts, 4);
	const jsonLd = buildAppDetailJsonLd(template, Config.pages.appstore.templateDeployUrlTemplate, {
		isCircuitBroken,
		faqs,
	});

	return (
		<div className='flex w-full flex-col'>
			<script
				type='application/ld+json'
				// biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD structured data requires raw HTML injection
				dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
			/>

			<AppDetailHero
				template={template}
				downloads={downloads}
				downloadsEnabled={appDownloadsEnabled}
				isCircuitBroken={isCircuitBroken}
			/>

			<div className='container mx-auto px-6 pb-16'>
				<AppScreenshotPreview
					title={template.title}
					screenshot={template.screenshot}
				/>

				{isH1ExpB && (
					<H1InContentDownloadCard
						label={template.title}
						downloads={appDownloadsEnabled ? downloads : {}}
						downloadsHref={downloadsHref}
						templateSlug={template.templateName}
						secondaryHref='#guide'
						secondaryLabel='查看部署步骤'
					/>
				)}

				{isDafeiyuTemplateSlug(template.slug) && (
					<div className='border-border border-hairline mt-8 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-blue-50/60 px-5 py-3.5'>
						<p className='text-foreground text-sm font-medium'>
							想在云端 24 小时托管 DeepSeek 大肥鱼（{template.title}）并按量计费运行？
						</p>
						<Link
							href={HUB_PATH}
							className='text-brand inline-flex items-center gap-1 text-sm font-medium hover:underline'
						>
							<span>查看大肥鱼 24 小时云端部署方案</span>
							<Icon
								src={FlatArrowRightIcon}
								className='size-4'
								aria-hidden
							/>
						</Link>
					</div>
				)}

				{isRemoteDesktopTemplateSlug(template.slug) &&
					(() => {
						const trafficRate = formatCny(getNetworkPricePerGiB('bja'));
						const isRustDesk = template.slug === 'rustdesk';
						const cost = isRustDesk
							? calculateRemoteDesktopCost('rustdesk-relay', 'bja')
							: calculateRemoteDesktopCost('crossdesk-server', 'bja');
						const monthlyPrice = formatCny(cost.monthlyTotal);

						return (
							<div className='border-border border-hairline mt-8 flex flex-col gap-3 rounded-xl border bg-blue-50/60 px-5 py-4 lg:flex-row lg:items-center lg:justify-between'>
								<div className='flex flex-col gap-1'>
									<p className='text-foreground text-sm font-medium'>
										{isRustDesk
											? '模板包含：hbbs 会合 + hbbr 中继 + 持久卷密钥'
											: '模板包含：WSS 信令 + Coturn 中继 + Web 管理后台（浏览器远控需先准备受控设备）'}
									</p>
									<p className='text-muted-foreground text-xs leading-relaxed sm:text-sm'>
										{cost.regionLabel}按上限含 {cost.preset.ports} 端口预估 {monthlyPrice}
										/月起（首次下载登录并完成实名，赠 ¥{ZEABUR_CREDIT_CNY} 余额，中继流量{' '}
										{trafficRate}/GiB 另计）
									</p>
								</div>
								<div className='flex flex-wrap items-center gap-x-4 gap-y-2 shrink-0'>
									{isRustDesk ? (
										<>
											<Link
												href={REMOTE_SELF_HOSTED_PATH}
												data-track='cta_click'
												data-track-label='appstore_rustdesk_guide'
												className='text-brand inline-flex items-center gap-1 text-sm font-medium hover:underline'
											>
												<span>查看开源远控自建步骤</span>
												<Icon
													src={FlatArrowRightIcon}
													className='size-4'
													aria-hidden
												/>
											</Link>
											<Link
												href={UU_REMOTE_ALTERNATIVE_PATH}
												data-track='cta_click'
												data-track-label='appstore_rustdesk_compare'
												className='text-brand inline-flex items-center gap-1 text-sm font-medium hover:underline'
											>
												<span>对比 CrossDesk</span>
												<Icon
													src={FlatArrowRightIcon}
													className='size-4'
													aria-hidden
												/>
											</Link>
										</>
									) : (
										<Link
											href={UU_REMOTE_ALTERNATIVE_PATH}
											data-track='cta_click'
											data-track-label='appstore_crossdesk_compare'
											className='text-brand inline-flex items-center gap-1 text-sm font-medium hover:underline'
										>
											<span>对比 RustDesk 与 CrossDesk</span>
											<Icon
												src={FlatArrowRightIcon}
												className='size-4'
												aria-hidden
											/>
										</Link>
									)}
								</div>
							</div>
						);
					})()}

				<div className='mt-10 grid items-start gap-8 lg:grid-cols-3 lg:gap-10'>
					<article className='min-w-0 lg:col-span-2'>
						<section
							id='guide'
							className='scroll-mt-24'
						>
							<div className='prose prose-zinc prose-headings:font-semibold prose-headings:text-foreground prose-p:text-muted-foreground prose-p:leading-7 prose-a:text-brand prose-a:break-words prose-strong:text-foreground prose-pre:overflow-x-auto max-w-none overflow-x-auto'>
								<MDX components={getMDXComponents({ img: ProseImage })} />
							</div>
						</section>

						<WhyDeploySection title={template.title} />

						<AppDetailFaqSection
							title={template.title}
							faqs={faqs}
						/>

						<RelatedBlogPostsSection
							title={template.title}
							locale={locale}
							posts={relatedBlogPosts}
						/>
					</article>

					<div className='self-start lg:sticky lg:top-24'>
						<AppDetailSidebar
							template={template}
							downloads={downloads}
							downloadsEnabled={appDownloadsEnabled}
							isCircuitBroken={isCircuitBroken}
						/>
					</div>
				</div>

				{!isCircuitBroken && <RelatedAppsSection templates={relatedTemplates} />}
			</div>

			<section className='flex w-full flex-col items-center bg-zinc-100 py-12'>
				<div className='container mx-auto px-6'>
					<DesktopConversionCta
						ariaLabel={`使用 Sealos 部署 ${template.title}`}
						title={
							isCircuitBroken
								? `下载 Sealos，浏览 ${allTemplates.length} 款开源应用模板`
								: `下载 Sealos 部署 ${template.title}`
						}
						description={
							isCircuitBroken
								? '当前模板维护中，暂不支持一键部署。您可下载 Sealos 后在应用商店按需搜索其他开源项目。'
								: `下载并登录 Sealos 后即可在应用商店一键部署 ${template.title}，按量计费、暂停不计费；已安装 Sealos 可直接打开部署计划页。`
						}
						templateSlug={isCircuitBroken ? undefined : template.templateName}
						deeplinkHref={templateDeeplink}
						deeplinkButtonText={`已安装？直接打开 ${template.title} 部署页`}
						downloadsHref={downloadsHref}
						appStoreTrackLabel='appstore_detail_bottom_browse'
						appStoreButtonText='浏览全部应用商店模板'
						className='bg-white'
					/>
				</div>
			</section>

			{isH1ExpB && (
				<H1DesktopStickyBar
					label={template.title}
					downloads={appDownloadsEnabled ? downloads : {}}
					downloadsHref={downloadsHref}
					templateSlug={template.templateName}
				/>
			)}
		</div>
	);
}
