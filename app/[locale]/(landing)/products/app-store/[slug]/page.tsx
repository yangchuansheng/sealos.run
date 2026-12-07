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
