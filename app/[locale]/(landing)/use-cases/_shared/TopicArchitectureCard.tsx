import type { TopicArchitectureConfig } from './types';

export interface TopicArchitectureCardProps {
	config: TopicArchitectureConfig;
}

export function TopicArchitectureCard({ config }: TopicArchitectureCardProps) {
	return (
		<div className='w-full min-w-0 rounded-2xl border border-zinc-200/85 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03),0_12px_32px_-20px_rgba(0,0,0,0.1)] sm:p-6'>
			<div className='flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-xl border border-zinc-200/80 bg-[#fafafa] px-4 py-3'>
				<div className='flex min-w-0 items-center gap-2.5'>
					<span
						aria-hidden='true'
						className='size-2 shrink-0 rounded-full bg-[#005bff]'
					/>
					<span className='text-foreground text-sm font-semibold'>{config.sourceLabel}</span>
				</div>
				{config.sourceHint && (
					<span className='max-w-full rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-zinc-500 ring-1 ring-zinc-200/80'>
						{config.sourceHint}
					</span>
				)}
			</div>

			<div
				aria-hidden='true'
				className='flex justify-center py-2.5'
			>
				<div className='flex flex-col items-center'>
					<span className='h-5 w-px border-l border-dashed border-[#005bff]/45' />
					<span className='size-1.5 rounded-full bg-[#005bff]/70' />
				</div>
			</div>

			<div className='rounded-xl border border-[#005bff]/20 bg-[#f5f8ff]/45 p-4'>
				<div className='flex flex-wrap items-center justify-between gap-2 pb-3'>
					<span className='text-foreground text-xs font-semibold tracking-wide sm:text-[13px]'>
						{config.workspaceTitle}
					</span>
					{config.workspaceBadge && (
						<span className='rounded-full bg-[#005bff]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#005bff]'>
							{config.workspaceBadge}
						</span>
					)}
				</div>

				<ol className='space-y-2.5'>
					{config.nodes.map((node) => (
						<li
							key={node.step}
							className='flex items-start gap-3 rounded-xl border border-[#005bff]/14 bg-[#f5f8ff] px-3.5 py-3'
						>
							<span className='mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-md bg-white font-mono text-[11px] font-semibold text-[#005bff] tabular-nums ring-1 ring-[#005bff]/18'>
								{node.step}
							</span>
							<div className='min-w-0'>
								<p className='text-foreground text-[13.5px] leading-snug font-semibold'>{node.title}</p>
								<p className='mt-0.5 text-xs leading-relaxed text-zinc-600'>{node.detail}</p>
							</div>
						</li>
					))}
				</ol>
			</div>
		</div>
	);
}
