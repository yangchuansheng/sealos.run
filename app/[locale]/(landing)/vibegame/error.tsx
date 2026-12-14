'use client';

export default function VibeGameErrorBoundary({
	error: _error,
	reset,
}: {
	error: Error & { digest?: string };
	reset: () => void;
}) {
	return (
		<main className='flex min-h-[60vh] items-center justify-center bg-[#f5f5f5] px-6 py-20'>
			<div className='w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-8 text-center shadow-sm'>
				<h1 className='text-2xl font-semibold text-zinc-950'>游戏暂时无法打开</h1>
				<p className='mt-3 text-sm leading-relaxed text-zinc-500'>页面加载失败，请稍后重试。</p>
				<button
					type='button'
					onClick={reset}
					className='mt-6 inline-flex h-10 items-center justify-center rounded-full bg-[#005bff] px-5 text-sm font-medium text-white transition-colors hover:bg-[#004ce0]'
				>
					重试
				</button>
			</div>
		</main>
	);
}
