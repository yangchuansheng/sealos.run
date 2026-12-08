import { getAllCategories, getAllPosts } from '@/libs/blog/utils';
import CategoriesAndListView from '../components/CategoriesAndListView';

export default async function CategoriesAndListSection({
	locale,
	currentPage = 1,
}: {
	locale: string;
	currentPage?: number;
}) {
	const [categories, posts] = await Promise.all([getAllCategories(locale), getAllPosts(locale)]);
	const publicPosts = posts.map(({ views: _views, ...rest }) => rest);

	return (
		<CategoriesAndListView
			initialCategories={categories}
			initialPosts={publicPosts}
			initialPage={currentPage}
			locale={locale}
		/>
	);
}
