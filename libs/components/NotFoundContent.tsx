// biome-ignore lint/style/noRestrictedImports: also rendered by app/global-not-found.tsx where no next-intl context exists, so the i18n Link wrapper would throw
import Link from 'next/link';
import { Button } from '@/libs/components/ui/button';

// v1 只有 zh 一个 locale（routing.ts localeDetection: false），文案按 AGENTS.md
// 约定直接内联在组件里，不走 messages。
// Link 用 next/link 而不是 @/libs/i18n/navigation 的包装：本组件同时被
// app/global-not-found.tsx 使用，那里没有任何 intl 上下文，包装版 Link 会直接
// 抛 "No intl context found"（v1 localePrefix 是 as-needed，'/' 就是 zh 首页）。
export function NotFoundContent() {
	return (
		<div className='flex flex-col items-center justify-center gap-3 py-32 text-center'>
			<p className='text-muted-foreground text-7xl font-semibold tabular-nums'>404</p>
			<h1 className='text-2xl font-medium text-foreground'>页面不存在</h1>
			<p className='text-muted-foreground'>你访问的页面不存在，或已被移动。</p>
			<Button
				asChild
				size='lg'
				className='mt-4'
			>
				<Link href='/'>返回首页</Link>
			</Button>
		</div>
	);
}
