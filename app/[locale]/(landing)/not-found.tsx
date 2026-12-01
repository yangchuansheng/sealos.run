import { NotFoundContent } from '@/libs/components/NotFoundContent';

// 兜住 (landing) 子树内 notFound() 调用（如博客/作品馆的无效 slug），
// 渲染在 (landing)/layout 内，带 Navbar 和 Footer。
export default function NotFound() {
	return <NotFoundContent />;
}
