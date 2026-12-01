import { NotFoundContent } from '@/libs/components/NotFoundContent';

// 兜住 [locale] 子树内 notFound() 调用（如 /docs 下的未知路径）。
export default function NotFound() {
	return <NotFoundContent />;
}
