import { getAllCategories, getAllPosts } from '@/libs/blog/utils';
import CategoriesAndListView from '../components/CategoriesAndListView';

export default async function CategoriesAndListSection({
	locale,
	currentPage = 1,
	activeCategory = null,
}: {
	locale: string;
	currentPage?: number;
	activeCategory?: string | null;
}) {
	const [categories, posts] = await Promise.all([getAllCategories(locale), getAllPosts(locale)]);
	const publicPosts = posts.map(({ views: _views, ...rest }) => rest);

	return (
		<CategoriesAndListView
			initialCategories={categories}
			initialPosts={publicPosts}
			initialCategory={activeCategory}
			initialPage={currentPage}
			locale={locale}
		/>
	);
}
