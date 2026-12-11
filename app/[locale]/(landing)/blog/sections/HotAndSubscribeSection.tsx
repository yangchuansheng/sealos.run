import { FireIcon } from '@/assets/icons';
import { getAllPosts } from '@/libs/blog/utils';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { getTranslations } from '@/libs/i18n/server';

export default async function HotAndSubscribeSection({ locale }: { locale: string }) {
	const [t, allPosts] = await Promise.all([
		getTranslations('pages.blog.sections.hotAndSubscribe'),
		getAllPosts(locale),
	]);
	const recentPosts = allPosts.slice(0, 3);

	return (
		<section className='container px-4 sm:px-6'>
			<div className='flex flex-col gap-6'>
				<div className='flex flex-wrap items-center justify-between gap-4'>
					<div className='flex items-center gap-2'>
						<Icon
							src={FireIcon}
							className='text-brand size-11'
						/>
						<h2 className='text-3xl font-semibold'>{t('hotUpdatesTitle')}</h2>
					</div>
					<a
						href='/blog/rss.xml'
						target='_blank'
						rel='noopener noreferrer'
						className='text-muted-foreground hover:text-brand text-sm font-medium transition-colors hover:underline'
					>
						RSS 订阅 →
					</a>
				</div>
				<ul className='space-y-3'>
					{recentPosts.map((post) => (
						<li
							key={post.url}
							className='text-muted-foreground hover:text-foreground line-clamp-1 text-xl transition-colors hover:underline'
						>
							<Link href={post.url}>{post.title}</Link>
						</li>
					))}
				</ul>
			</div>
		</section>
	);
}
