import type { BlogPost } from '@/libs/blog/types';
import { getTranslations } from '@/libs/i18n/server';
import type { BlogConversionTarget } from '@/libs/utils/console-links';
import type { DesktopDownloads } from '@/libs/utils/desktop-downloads';
import { RelatedPostsSection } from '../sections/RelatedPostsSection';
import { RelatedResourcesSection } from '../sections/RelatedResourcesSection';
import { SharePostsSection } from '../sections/SharePostsSection';
import { BlogSidebarConversionCard } from './BlogConversionWidgets';

interface BlogSidebarProps {
	currentPost: BlogPost;
	locale: string;
	downloads: DesktopDownloads;
	downloadsEnabled: boolean;
	conversionTarget: BlogConversionTarget;
}

export async function BlogSidebar({
	currentPost,
	locale,
	downloads,
	downloadsEnabled,
	conversionTarget,
}: BlogSidebarProps) {
	const t = await getTranslations({ locale, namespace: 'pages.blog' });

	const defaultResources = [
		{
			title: t('sidebar.resources.guide.title'),
			url: '/docs/guides/app-management',
			icon: (
				<svg
					className='size-4'
					viewBox='0 0 16 16'
					fill='currentColor'
				>
					<title>Document</title>
					<path d='M4 2a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H4z' />
				</svg>
			),
		},
		{
			title: t('sidebar.resources.bestPractices.title'),
			url: '/docs/guides/kubernetes-resources',
			icon: (
				<svg
					className='size-4'
					viewBox='0 0 16 16'
					fill='currentColor'
				>
					<title>Document</title>
					<path d='M4 2a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H4z' />
				</svg>
			),
		},
	];

	return (
		<aside className='sticky top-20 shrink-0 space-y-10'>
			<BlogSidebarConversionCard
				target={conversionTarget}
				sourcePath={currentPost.url}
				downloads={downloads}
				enabled={downloadsEnabled}
			/>
			<RelatedPostsSection
				currentPost={currentPost}
				locale={locale}
				title={t('sidebar.relatedPosts.title')}
			/>
			<SharePostsSection locale={locale} />
			<RelatedResourcesSection
				title={t('sidebar.resources.title')}
				description={t('sidebar.resources.description')}
				resources={defaultResources}
			/>
		</aside>
	);
}
