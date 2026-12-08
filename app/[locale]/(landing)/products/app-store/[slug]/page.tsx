import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { FlatArrowRightIcon } from '@/assets/icons';
import {
	buildTemplateDeployUrl,
	getRelatedAppStoreTemplates,
	isCanonicalSlug,
	normalizeTemplateSlug,
} from '@/libs/appstore/helpers';
import { getAppStoreTemplateDetail, getAppStoreTemplates } from '@/libs/appstore/utils';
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
import { serializeJsonLd } from '@/libs/seo/site';
import { getMDXComponents } from '@/mdx-components';
import { CTASection } from '../sections/CTASection';
import { AppDetailHero } from './components/AppDetailHero';
import { AppDetailSidebar } from './components/AppDetailSidebar';
import { AppScreenshotPreview } from './components/AppScreenshotPreview';
import { RelatedAppsSection } from './components/RelatedAppsSection';
import { WhyDeploySection } from './components/WhyDeploySection';
import { buildAppDetailJsonLd, buildAppDetailMetadata } from './utils/seo';

export const revalidate = 3600;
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
	const allTemplates = getAppStoreTemplates(locale);
	const relatedTemplates = getRelatedAppStoreTemplates(allTemplates, template, 4);
	const deployUrl = buildTemplateDeployUrl(Config.pages.appstore.templateDeployUrlTemplate, template.templateName);
	const jsonLd = buildAppDetailJsonLd(template, Config.pages.appstore.templateDeployUrlTemplate);

	return (
		<div className='flex w-full flex-col'>
			<script
				type='application/ld+json'
				// biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD structured data requires raw HTML injection
				dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
			/>

			<AppDetailHero
				template={template}
				deployUrl={deployUrl}
			/>

			<div className='container mx-auto px-6 pb-16'>
				<AppScreenshotPreview
					title={template.title}
					screenshot={template.screenshot}
				/>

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
										/月起（首登实名送 ¥{ZEABUR_CREDIT_CNY} 体验金，中继流量 {trafficRate}
										/GiB 另计）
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
					</article>

					<div className='self-start lg:sticky lg:top-24'>
						<AppDetailSidebar
							template={template}
							deployUrl={deployUrl}
						/>
					</div>
				</div>

				<RelatedAppsSection templates={relatedTemplates} />
			</div>

			<section className='flex w-full flex-col items-center bg-zinc-100 py-12'>
				<div className='container mx-auto px-6'>
					<CTASection />
				</div>
			</section>
		</div>
	);
}
