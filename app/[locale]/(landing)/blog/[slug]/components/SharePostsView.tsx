'use client';

import { useTranslations } from '@/libs/i18n/client';
import { type ShareButtonConfig, useSharePosts } from '../utils/useSharePosts';

interface SharePostsViewProps {
	title?: string;
	shareButtons?: ShareButtonConfig[];
}

export function SharePostsView({ title, shareButtons = [] }: SharePostsViewProps) {
	const t = useTranslations();
	const tBlog = useTranslations('pages.blog');
	const { copyStatus, handleShare } = useSharePosts();

	if (shareButtons.length === 0) {
		return null;
	}

	return (
		<section>
			<h2 className='text-foreground mb-6 text-xl font-semibold'>{title || tBlog('sharePosts.title')}</h2>
			<div className='space-y-4'>
				{shareButtons.map((button) => (
					<button
						key={button.textI18nKey}
						type='button'
						onClick={() => handleShare(button.linkTemplate, button.onClick)}
						className='text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 flex items-center gap-2 rounded-sm text-base transition-colors focus-visible:ring-2 focus-visible:outline-none'
					>
						<div
							className='size-5'
							aria-hidden='true'
						>
							{button.icon}
						</div>
						<span>
							{button.onClick === 'copy' && copyStatus === 'copied'
								? tBlog('sharePosts.linkCopied')
								: t(button.textI18nKey)}
						</span>
					</button>
				))}
			</div>
			{copyStatus !== 'idle' && (
				<output
					aria-live='polite'
					className={
						copyStatus === 'failed'
							? 'mt-3 block text-xs text-amber-700'
							: 'text-brand mt-3 block text-xs font-medium'
					}
				>
					{copyStatus === 'copied' ? tBlog('sharePosts.linkCopied') : '复制失败，请手动复制地址栏链接'}
				</output>
			)}
		</section>
	);
}
