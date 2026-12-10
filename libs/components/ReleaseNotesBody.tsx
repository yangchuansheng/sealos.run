import type { DesktopReleaseNoteSection } from '@/libs/utils/desktop-downloads';

export function renderInlineReleaseText(text: string) {
	const parts = text.split(/(`[^`]+`)/g);
	return parts.map((part, index) => {
		if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
			return (
				<code
					key={`${index}-${part}`}
					className='mx-0.5 rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[12.5px] text-zinc-800'
				>
					{part.slice(1, -1)}
				</code>
			);
		}
		return <span key={`${index}-${part}`}>{part}</span>;
	});
}

export function ReleaseNotesBody({ sections }: { sections: readonly DesktopReleaseNoteSection[] }) {
	return (
		<div className='space-y-6'>
			{sections.map((section) => (
				<div key={section.heading}>
					<h3 className='text-[15px] font-semibold text-[#171717]'>{section.heading}</h3>
					<ul className='mt-3 space-y-2.5 text-[14px] leading-[1.75] text-zinc-600'>
						{section.items.map((item) => (
							<li
								key={item}
								className='flex items-start gap-2.5'
							>
								<span
									aria-hidden='true'
									className='mt-[10px] size-1.5 shrink-0 rounded-full bg-zinc-300'
								/>
								<span className='min-w-0'>{renderInlineReleaseText(item)}</span>
							</li>
						))}
					</ul>
				</div>
			))}
		</div>
	);
}
