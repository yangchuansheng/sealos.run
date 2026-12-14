import { getBlogTotalPages, sliceBlogPostsForPage } from '@/libs/blog/pagination';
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
	const scopedPosts = activeCategory ? posts.filter((post) => post.categorySlug === activeCategory) : posts;
	const totalPages = getBlogTotalPages(scopedPosts.length);
	const pagePosts = sliceBlogPostsForPage(scopedPosts, currentPage).map(({ views: _views, ...rest }) => rest);

	return (
		<CategoriesAndListView
			initialCategories={categories}
			initialPosts={pagePosts}
			initialTotalPages={totalPages}
			initialCategory={activeCategory}
			initialPage={currentPage}
			locale={locale}
		/>
	);
}
