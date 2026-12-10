import { DocsBody, DocsDescription, DocsPage, DocsTitle } from 'fumadocs-ui/page';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { appDownloadsEnabled } from '@/app/[locale]/(landing)/downloads/utils/download.config';
import { ProseImage } from '@/libs/components/prose';
import { buildDocsJsonLd, buildDocsMetadata, type DocsBreadcrumbItem } from '@/libs/docs/seo';
import { source } from '@/libs/docs/source';
import { serializeJsonLd } from '@/libs/seo/site';
import { getDesktopDownloads } from '@/libs/utils/desktop-downloads';
import { getMDXComponents } from '@/mdx-components';
import { DocsConversionCta, DocsTocCta } from '../components/DocsConversionCta';

export const revalidate = 3600;
export const dynamicParams = true;

export function generateStaticParams() {
	return [];
}

interface DocsParams {
	params: Promise<{ slug?: string[]; locale: string }>;
}

export default async function Page(props: DocsParams) {
	const [params, downloads] = await Promise.all([
		props.params,
		appDownloadsEnabled ? getDesktopDownloads() : Promise.resolve({}),
	]);
	const page = source.getPage(params.slug, params.locale);
	if (!page) notFound();

	const MDX = page.data.body;
	const slugs = params.slug ?? [];
	const breadcrumbs: DocsBreadcrumbItem[] = [];
	for (let i = 1; i < slugs.length; i += 1) {
		const ancestor = source.getPage(slugs.slice(0, i), params.locale);
		if (ancestor) {
			breadcrumbs.push({ name: ancestor.data.title, url: ancestor.url });
		}
	}
	const jsonLd = buildDocsJsonLd({
		url: page.url,
		title: page.data.title,
		description: page.data.seoDescription ?? page.data.description,
		breadcrumbs,
	});

	return (
		<>
			<script
				type='application/ld+json'
				// biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD structured data requires raw HTML injection
				dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
			/>
			<DocsPage
				toc={page.data.toc}
				full={page.data.full}
				tableOfContent={{
					footer: (
						<DocsTocCta
							downloads={downloads}
							enabled={appDownloadsEnabled}
						/>
					),
				}}
			>
				<DocsTitle>{page.data.title}</DocsTitle>
				<DocsDescription>{page.data.description}</DocsDescription>
				<DocsBody>
					<MDX components={getMDXComponents({ img: ProseImage })} />
				</DocsBody>
				<DocsConversionCta
					downloads={downloads}
					enabled={appDownloadsEnabled}
				/>
			</DocsPage>
		</>
	);
}

export async function generateMetadata(props: DocsParams): Promise<Metadata> {
	const params = await props.params;
	const page = source.getPage(params.slug, params.locale);
	if (!page) notFound();

	return buildDocsMetadata({
		url: page.url,
		title: page.data.seoTitle ?? page.data.title,
		description: page.data.seoDescription ?? page.data.description,
		locale: params.locale,
		lastModified: page.data.lastModified,
	});
}
