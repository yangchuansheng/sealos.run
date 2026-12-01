import { Inter } from 'next/font/google';
import { NotFoundContent } from '@/libs/components/NotFoundContent';
import { cn } from '@/libs/utils/styling';

import './[locale]/global.css';

// 站点没有根 layout（app/[locale]/layout.tsx 才是 html 壳），未匹配路由进不了
// 任何 not-found 边界，只能靠 global-not-found 兜底；Next 要求这个文件自带
// <html>/<body>，并开启 next.config.ts 的 experimental.globalNotFound。
const inter = Inter({
	subsets: ['latin'],
	display: 'swap',
	preload: true,
	fallback: ['system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
});

export default function GlobalNotFound() {
	return (
		<html
			lang='zh'
			className={cn(inter.className, 'light')}
			style={{
				colorScheme: 'light',
			}}
			suppressHydrationWarning
		>
			<head>
				<meta
					name='viewport'
					content='width=device-width, initial-scale=1'
				/>
				<title>页面不存在 - Sealos</title>
				<link
					rel='icon'
					type='image/svg+xml'
					href='/favicon/favicon.svg'
				/>
				<link
					rel='shortcut icon'
					href='/favicon/favicon.ico'
				/>
			</head>
			<body className='bg-background text-foreground flex min-h-screen flex-col overflow-x-hidden'>
				<NotFoundContent />
			</body>
		</html>
	);
}
