'use client';

import Image from 'next/image';
import React from 'react';
import { FlatArrowLeftIcon, FlatArrowRightIcon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';
import { cn } from '@/libs/utils/styling';

export function ProjectGallery({ name, urls }: { name: string; urls: string[] }) {
	const [index, setIndex] = React.useState(0);
	const thumbnails = React.useRef<HTMLDivElement>(null);
	const selected = urls[index];
	if (!selected) return null;

	const selectImage = (next: number) => {
		setIndex(next);
		const strip = thumbnails.current;
		const thumbnail = strip?.children.item(next);
		if (!strip || !thumbnail) return;
		const stripRect = strip.getBoundingClientRect();
		const thumbnailRect = thumbnail.getBoundingClientRect();
		if (thumbnailRect.left < stripRect.left) strip.scrollLeft -= stripRect.left - thumbnailRect.left;
		if (thumbnailRect.right > stripRect.right) strip.scrollLeft += thumbnailRect.right - stripRect.right;
	};
	return (
		<figure className='mt-10 min-w-0'>
			<div className='bg-muted relative aspect-video overflow-hidden rounded-2xl border'>
				<Image
					src={selected}
					fill
					unoptimized
					priority
					alt={`${name} 界面预览，第 ${index + 1} 张`}
					sizes='(min-width: 1024px) 66vw, 100vw'
					className='object-contain'
				/>
			</div>
			{urls.length > 1 && (
				<figcaption className='mt-3 flex flex-col gap-3 sm:flex-row sm:items-center'>
					<fieldset className='min-w-0 sm:flex-1'>
						<legend className='sr-only'>选择作品图片</legend>
						<div
							ref={thumbnails}
							className='flex min-w-0 gap-2 overflow-x-auto pb-1'
						>
							{urls.map((url, i) => (
								<button
									key={url}
									type='button'
									aria-label={`查看第 ${i + 1} 张作品图`}
									aria-pressed={index === i}
									onClick={() => selectImage(i)}
									className={cn(
										'bg-muted focus-visible:outline-brand relative h-16 w-28 shrink-0 cursor-pointer overflow-hidden rounded-xl border-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 sm:h-20 sm:w-36',
										index === i ? 'border-brand' : 'hover:border-foreground/40 border-transparent',
									)}
								>
									<Image
										src={url}
										fill
										unoptimized
										sizes='(min-width: 640px) 144px, 112px'
										alt=''
										className='object-cover'
									/>
								</button>
							))}
						</div>
					</fieldset>
					<div className='flex shrink-0 items-center justify-between gap-4'>
						<span
							className='text-muted-foreground text-sm tabular-nums'
							aria-live='polite'
							aria-atomic='true'
						>
							{index + 1} / {urls.length}
						</span>
						<div className='flex gap-2'>
							<button
								type='button'
								aria-label='上一张作品图'
								disabled={index === 0}
								onClick={() => selectImage(index - 1)}
								className='hover:bg-muted focus-visible:outline-brand flex size-11 items-center justify-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-30'
							>
								<Icon
									src={FlatArrowLeftIcon}
									className='size-4'
									alt=''
								/>
							</button>
							<button
								type='button'
								aria-label='下一张作品图'
								disabled={index === urls.length - 1}
								onClick={() => selectImage(index + 1)}
								className='hover:bg-muted focus-visible:outline-brand flex size-11 items-center justify-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-30'
							>
								<Icon
									src={FlatArrowRightIcon}
									className='size-4'
									alt=''
								/>
							</button>
						</div>
					</div>
				</figcaption>
			)}
		</figure>
	);
}
