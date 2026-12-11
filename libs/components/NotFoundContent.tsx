import Image from 'next/image';
// biome-ignore lint/style/noRestrictedImports: also rendered by app/global-not-found.tsx where no next-intl context exists, so the i18n Link wrapper would throw
import Link from 'next/link';
import SealosLogoImage from '@/assets/sealos.svg';
import { Button } from '@/libs/components/ui/button';

const ICP_FILING = '粤ICP备2023048773号';

// v1 只有 zh 一个 locale（routing.ts localeDetection: false），文案按 AGENTS.md
// 约定直接内联在组件里，不走 messages。
// Link 用 next/link 而不是 @/libs/i18n/navigation 的包装：本组件同时被
// app/global-not-found.tsx 使用，那里没有任何 intl 上下文，包装版 Link 会直接
// 抛 "No intl context found"（v1 localePrefix 是 as-needed，'/' 就是 zh 首页）。
export function NotFoundContent() {
	return (
		<div className='container mx-auto flex flex-col items-center justify-center gap-4 px-4 py-24 text-center sm:py-32'>
			<p className='text-muted-foreground text-6xl font-semibold tracking-tight tabular-nums sm:text-7xl'>404</p>
			<h1 className='text-foreground text-2xl font-semibold tracking-tight sm:text-3xl'>页面不存在</h1>
			<p className='text-muted-foreground max-w-md text-sm leading-relaxed sm:text-base'>
				你访问的页面不存在，或链接已变更。可以直接下载 Sealos 开始使用，或浏览以下常用入口。
			</p>

			<div className='mt-3 flex flex-col items-center gap-3'>
				<Button
					asChild
					size='lg'
					className='bg-[#171717] hover:bg-black active:bg-black h-11 rounded-full px-6 text-sm font-medium text-white shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
				>
					<Link
						href='/downloads'
						data-track='cta_click'
						data-track-label='notfound_download'
					>
						下载 Sealos
					</Link>
				</Button>
				<p className='text-muted-foreground text-xs leading-relaxed sm:text-sm'>
					首次下载登录并完成实名，赠 <strong className='text-brand font-semibold tabular-nums'>¥10</strong>{' '}
					余额
				</p>
			</div>

			<nav
				aria-label='404 页面站内导航'
				className='mt-4 flex flex-wrap items-center justify-center gap-2.5'
			>
				<Button
					asChild
					variant='outline'
					size='default'
					className='rounded-full px-4'
				>
					<Link
						href='/'
						data-track='cta_click'
						data-track-label='notfound_home'
					>
						返回首页
					</Link>
				</Button>
				<Button
					asChild
					variant='outline'
					size='default'
					className='rounded-full px-4'
				>
					<Link
						href='/products/app-store'
						data-track='cta_click'
						data-track-label='notfound_appstore'
					>
						应用商店
					</Link>
				</Button>
				<Button
					asChild
					variant='outline'
					size='default'
					className='rounded-full px-4'
				>
					<Link
						href='/docs'
						data-track='cta_click'
						data-track-label='notfound_docs'
					>
						产品文档
					</Link>
				</Button>
			</nav>
		</div>
	);
}

export function NotFoundShell() {
	return (
		<div className='bg-background text-foreground flex min-h-screen flex-col'>
			<header className='border-border bg-background/90 sticky top-0 z-40 border-b backdrop-blur-lg'>
				<div className='container mx-auto flex h-16 items-center justify-between gap-4 px-4'>
					<Link
						href='/'
						className='inline-flex shrink-0 items-center gap-2 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
					>
						<Image
							src={SealosLogoImage}
							alt='Sealos 标志'
							className='size-7'
						/>
						<span className='text-foreground text-lg font-semibold'>Sealos</span>
					</Link>

					<nav
						aria-label='快捷导航'
						className='hidden items-center gap-6 text-sm md:flex'
					>
						<Link
							href='/products'
							className='text-muted-foreground hover:text-foreground transition-colors'
						>
							产品
						</Link>
						<Link
							href='/products/app-store'
							className='text-muted-foreground hover:text-foreground transition-colors'
						>
							应用商店
						</Link>
						<Link
							href='/docs'
							className='text-muted-foreground hover:text-foreground transition-colors'
						>
							文档
						</Link>
						<Link
							href='/pricing/payg'
							className='text-muted-foreground hover:text-foreground transition-colors'
						>
							定价
						</Link>
					</nav>

					<Link
						href='/downloads'
						data-track='cta_click'
						data-track-label='notfound_header_download'
						className='bg-[#171717] hover:bg-black active:bg-black inline-flex h-9 shrink-0 items-center justify-center rounded-full px-4 text-sm font-medium whitespace-nowrap text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
					>
						下载 Sealos
					</Link>
				</div>
			</header>

			<main className='flex flex-1 items-center justify-center'>
				<NotFoundContent />
			</main>

			<footer className='border-border border-t py-8'>
				<div className='container mx-auto flex flex-col items-center justify-between gap-4 px-4 text-xs text-zinc-500 sm:flex-row'>
					<p className='text-center sm:text-left'>
						<span>广州环际云计算有限公司版权所有 © 2025 Sealos。</span>
						<span aria-hidden='true'> · </span>
						<a
							href='https://beian.miit.gov.cn/'
							target='_blank'
							rel='noopener noreferrer'
							className='whitespace-nowrap hover:text-zinc-900 hover:underline'
						>
							{ICP_FILING}
						</a>
						<span aria-hidden='true'> · </span>
						<a
							href='https://github.com/labring/sealos'
							target='_blank'
							rel='noopener noreferrer'
							className='whitespace-nowrap hover:text-zinc-900 hover:underline'
						>
							GitHub · labring/sealos
						</a>
					</p>
					<div className='flex flex-wrap items-center justify-center gap-4'>
						<Link
							href='/legal/terms-of-service'
							className='hover:text-zinc-900 hover:underline'
						>
							服务条款
						</Link>
						<Link
							href='/legal/privacy-policy'
							className='hover:text-zinc-900 hover:underline'
						>
							隐私政策
						</Link>
						<Link
							href='/legal/cookie-policy'
							className='hover:text-zinc-900 hover:underline'
						>
							Cookie 政策
						</Link>
					</div>
				</div>
			</footer>
		</div>
	);
}
