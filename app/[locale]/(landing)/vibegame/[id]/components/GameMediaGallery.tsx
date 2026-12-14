'use client';

import { ChevronLeft, ChevronRight, Film, Play } from 'lucide-react';
import Image from 'next/image';
import React from 'react';
import { cn } from '@/libs/utils/styling';
import type { VibegameMediaSlide } from '@/libs/vibegame/types';

type GameMediaGalleryProps = {
	slides: readonly VibegameMediaSlide[];
	gameName: string;
};

export function GameMediaGallery({ slides, gameName }: GameMediaGalleryProps) {
	const [activeIndex, setActiveIndex] = React.useState(0);

	// Reset gallery index when navigating between different games
	const firstSlideSrc = slides[0]?.src ?? '';
	React.useEffect(() => {
		void firstSlideSrc;
		setActiveIndex(0);
	}, [firstSlideSrc]);

	if (slides.length === 0) return null;

	const safeIndex = activeIndex % slides.length;
	const current = slides[safeIndex];

	const goPrev = () => setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
	const goNext = () => setActiveIndex((prev) => (prev + 1) % slides.length);

	return (
		<div className='overflow-hidden rounded-2xl border border-zinc-200/90 bg-white shadow-[0_10px_30px_-16px_rgba(15,23,42,0.12)]'>
			{/* Main Dark Cinema Viewport */}
			<div className='group relative aspect-video w-full overflow-hidden bg-[#0c1018]'>
				{current?.type === 'video' ? (
					<video
						key={current.src}
						src={current.src}
						poster={current.poster}
						controls
						autoPlay
						muted
						loop
						playsInline
						className='size-full bg-[#0c1018] object-contain'
					/>
				) : (
					current && (
						<Image
							key={current.src}
							src={current.src}
							width={1280}
							height={720}
							unoptimized
							alt={`${gameName} — ${current.caption}`}
							className='size-full object-contain bg-[#0c1018]'
						/>
					)
				)}

				{/* Top-left media badge */}
				<div className='pointer-events-none absolute top-3.5 left-3.5 flex items-center gap-2'>
					{current?.type === 'video' ? (
						<span className='inline-flex items-center gap-1 rounded-full bg-zinc-950/78 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm'>
							<Film className='size-3.5 text-sky-400' />
							{current.duration ? `实机视频 · ${current.duration}` : '实机视频'}
						</span>
					) : (
						<span className='inline-flex items-center rounded-full bg-zinc-950/70 px-2.5 py-1 text-xs font-medium text-white/90 tabular-nums backdrop-blur-sm'>
							{safeIndex + 1} / {slides.length}
						</span>
					)}
				</div>

				{/* Prev / Next arrows */}
				{slides.length > 1 && (
					<>
						<button
							type='button'
							onClick={goPrev}
							aria-label='上一张媒体'
							className='absolute top-1/2 left-3 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-zinc-950/65 text-white opacity-90 backdrop-blur-sm transition-all hover:bg-[#005bff] sm:opacity-0 sm:group-hover:opacity-100'
						>
							<ChevronLeft className='size-5' />
						</button>
						<button
							type='button'
							onClick={goNext}
							aria-label='下一张媒体'
							className='absolute top-1/2 right-3 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-zinc-950/65 text-white opacity-90 backdrop-blur-sm transition-all hover:bg-[#005bff] sm:opacity-0 sm:group-hover:opacity-100'
						>
							<ChevronRight className='size-5' />
						</button>
					</>
				)}

				{/* Caption strip for image slides (avoid obstructing native video controls) */}
				{current?.type === 'image' && (
					<div className='pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-black/75 via-black/30 to-transparent px-4 pt-8 pb-3'>
						<p className='truncate text-xs font-medium text-white/95 sm:text-sm'>{current.caption}</p>
					</div>
				)}
			</div>

			{/* Steam-Style Horizontal Thumbnail Filmstrip */}
			<div className='border-t border-zinc-100 bg-zinc-50/70 p-3'>
				<div
					role='tablist'
					aria-label='切换游戏视频与截图'
					className='grid grid-cols-3 gap-2 sm:grid-cols-5'
				>
					{slides.map((slide, index) => {
						const active = index === safeIndex;
						const thumbSrc = slide.type === 'video' ? slide.poster : slide.src;
						return (
							<button
								key={`${slide.src}-${index}`}
								type='button'
								role='tab'
								aria-selected={active}
								onClick={() => setActiveIndex(index)}
								className={cn(
									'relative aspect-video overflow-hidden rounded-lg border bg-zinc-900 transition-all',
									active
										? 'border-[#005bff] ring-2 ring-[#005bff]/30'
										: 'border-zinc-200 opacity-75 hover:opacity-100',
								)}
							>
								<Image
									src={thumbSrc}
									width={320}
									height={180}
									unoptimized
									alt={slide.caption}
									className='size-full object-cover'
								/>
								{slide.type === 'video' && (
									<span className='absolute inset-0 flex items-center justify-center bg-black/30'>
										<span className='inline-flex items-center gap-1 rounded-full bg-zinc-950/85 px-2 py-0.5 text-[10px] font-semibold text-white'>
											<Play className='size-2.5 fill-white text-white' />
											视频
										</span>
									</span>
								)}
							</button>
						);
					})}
				</div>
				{current?.type === 'video' && <p className='mt-2.5 px-0.5 text-xs text-zinc-500'>{current.caption}</p>}
			</div>
		</div>
	);
}
