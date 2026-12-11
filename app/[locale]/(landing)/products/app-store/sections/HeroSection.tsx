import Image from 'next/image';
import React from 'react';
import { AppstoreBoxImage } from '@/assets/app-boxes';
import { FireIcon, SubmitIcon } from '@/assets/icons';
import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';
import { Button } from '@/libs/components/ui/button';
import { Icon } from '@/libs/components/ui/icon';
import { Input } from '@/libs/components/ui/input';
import { Link } from '@/libs/i18n/navigation';

type HeroSectionProps = {
	query: string;
	totalCount: number;
	onQueryChange: (value: string) => void;
	onQueryFocus?: () => void;
	onSearch: () => void;
};

export const HeroSection = React.memo(function HeroSection({
	query,
	totalCount,
	onQueryChange,
	onQueryFocus,
	onSearch,
}: HeroSectionProps) {
	function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		onSearch();
	}

	return (
		<div className='text-foreground flex w-full flex-col items-center gap-6'>
			<div className='flex flex-col items-center gap-4'>
				<div className='flex items-center gap-3'>
					<div className='size-8'>
						<Image
							src={AppstoreBoxImage}
							alt=''
							className='size-full'
						/>
					</div>
					<p className='text-base font-medium sm:text-lg'>
						Sealos 应用商店 · 收录 {totalCount} 款开源应用模板
					</p>
				</div>

				<h1 className='text-center text-3xl leading-tight font-semibold sm:text-5xl'>
					<span>让复杂的</span>
					<span className='text-brand'>开源项目部署</span>
					<span>变得像安装 App 一样</span>
					<span className='text-brand'>简单</span>
				</h1>
			</div>

			<form
				onSubmit={handleSubmit}
				className='bg-muted flex w-full max-w-4xl items-center justify-between gap-2 rounded-xl py-2.5 pr-2 pl-5'
			>
				<Input
					className='min-w-0 flex-1 border-0 bg-transparent px-0 py-0 text-base shadow-none focus-visible:border-transparent focus-visible:ring-0'
					placeholder='搜索项目名称、GitHub 仓库或关键词...'
					name='q'
					aria-label='搜索应用'
					value={query}
					onFocus={onQueryFocus}
					onChange={(event) => onQueryChange(event.target.value)}
				/>
				{query.trim().length > 0 && (
					<button
						type='button'
						aria-label='清空搜索'
						onClick={() => onQueryChange('')}
						className='text-muted-foreground hover:text-foreground inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-sm transition-colors hover:bg-white/80'
					>
						×
					</button>
				)}
				<Button
					type='submit'
					variant='outline'
				>
					搜索
				</Button>
			</form>

			<div className='flex flex-col items-center gap-2.5'>
				<div className='flex flex-wrap items-center justify-center gap-3'>
					<Link
						href='/downloads?from=/products/app-store'
						data-track='cta_click'
						data-track-label='appstore_hero_download'
						className='bg-[#171717] hover:bg-black active:bg-black inline-flex h-11 items-center justify-center rounded-full px-6 text-sm font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff] sm:text-base'
					>
						下载 Sealos
					</Link>
					<LandingOutlineButton
						href='#templates'
						size='md'
						borderStyle='dashed'
						showIcon={false}
						className='text-sm font-medium sm:text-base'
					>
						<span className='flex items-center gap-2'>
							<Icon
								src={FireIcon}
								className='size-5'
							/>
							<span>浏览热门应用</span>
						</span>
					</LandingOutlineButton>
					<LandingOutlineButton
						href='#request'
						size='md'
						borderStyle='dashed'
						showIcon={false}
						className='text-sm font-medium sm:text-base'
					>
						<span className='flex items-center gap-2'>
							<Icon
								src={SubmitIcon}
								className='size-5'
							/>
							<span>提交项目</span>
						</span>
					</LandingOutlineButton>
				</div>
				<p className='text-muted-foreground text-xs'>首次下载登录并完成实名，赠 ¥10 余额</p>
			</div>
		</div>
	);
});
