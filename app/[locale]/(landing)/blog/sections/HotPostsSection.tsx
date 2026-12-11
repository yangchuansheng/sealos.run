import Image from 'next/image';
import { DefaultBlogCoverImage } from '@/assets';
import { FramedCalendarIcon } from '@/assets/icons';
import { formatDate } from '@/libs/blog/date-utils';
import { getHotPosts } from '@/libs/blog/utils';
import { Card } from '@/libs/components/ui/card';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { getTranslations } from '@/libs/i18n/server';

export default async function HotPostsSection({ locale }: { locale: string }) {
	const [t, hotPosts] = await Promise.all([getTranslations('pages.blog.sections.hotPosts'), getHotPosts(locale, 3)]);

	return (
		<section className='container px-4 pt-16 pb-12 sm:px-6 sm:pt-24 sm:pb-16 lg:pt-32 lg:pb-18'>
			<h2 className='mb-8 text-center text-2xl font-semibold sm:mb-10 sm:text-3xl'>{t('title')}</h2>
			<div className='grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3'>
				{hotPosts.map((post) => (
					<Link
						key={post.url}
						href={post.url}
						className='block h-full'
					>
						<Card className='flex h-full flex-col gap-0 overflow-hidden rounded-none p-0 shadow-none transition-shadow hover:shadow-md'>
							<div className='border-border relative aspect-5/2 border-b'>
								<Image
									src={post.thumbnail || DefaultBlogCoverImage}
									alt={post.title}
									fill
									unoptimized
									className='object-cover'
								/>
							</div>

							<div className='flex flex-1 flex-col px-6 py-4'>
								<h3 className='mb-2 line-clamp-2 flex-1 font-medium'>{post.title}</h3>
								<div className='text-muted-foreground flex items-center gap-4 text-sm'>
									<div className='flex items-center gap-1'>
										<Icon
											src={FramedCalendarIcon}
											className='text-brand size-4'
										/>
										<span>{formatDate(post.date, locale)}</span>
									</div>
								</div>
							</div>
						</Card>
					</Link>
				))}
			</div>
		</section>
	);
}
