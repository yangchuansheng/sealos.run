import { Link } from '@/libs/i18n/navigation';
import { cn } from '@/libs/utils/styling';
import type { LegalPageContent } from '../utils/legal-pages';

const CLAUSE_PATTERN = /^(\d+(?:\.\d+)+)\s+([\s\S]+)$/;

function Clause({ paragraph }: { paragraph: string }) {
	const match = paragraph.match(CLAUSE_PATTERN);
	if (match) {
		const [, number = '', text = ''] = match;
		const isSubClause = number.split('.').length > 2;
		return (
			<p className={cn('text-muted-foreground text-base leading-8', isSubClause && 'pl-6')}>
				<span className='text-foreground mr-2 font-medium'>{number}</span>
				{text}
			</p>
		);
	}
	const isEnumItem = paragraph.startsWith('（');
	return <p className={cn('text-muted-foreground text-base leading-8', isEnumItem && 'pl-6')}>{paragraph}</p>;
}

export function LegalPage({ content }: { content: LegalPageContent }) {
	return (
		<main className='container mx-auto px-6 py-16 sm:py-24'>
			<div className='mx-auto max-w-3xl'>
				<div className='mb-12 border-b border-zinc-200 pb-8'>
					<p className='text-brand mb-3 text-sm leading-none font-medium'>Sealos Legal</p>
					<h1 className='text-4xl leading-tight font-semibold'>{content.title}</h1>
					<p className='text-muted-foreground mt-4 text-base leading-7'>{content.description}</p>
					<p className='text-muted-foreground mt-6 text-sm leading-normal'>最近更新：{content.updatedAt}</p>
				</div>

				<nav
					aria-label='条款目录'
					className='mb-12 rounded-xl border border-zinc-200 bg-zinc-50 p-5'
				>
					<p className='mb-3 text-sm font-semibold text-zinc-900'>条款目录</p>
					<ol className='grid gap-2 text-sm leading-6 sm:grid-cols-2'>
						{content.sections.map((section, index) => (
							<li key={section.title}>
								<a
									href={`#section-${index + 1}`}
									className='text-muted-foreground hover:text-brand underline-offset-4 hover:underline'
								>
									{index + 1}. {section.title}
								</a>
							</li>
						))}
					</ol>
				</nav>

				<div className='space-y-10'>
					{content.intro && (
						<div className='space-y-4'>
							{content.intro.map((paragraph) => (
								<Clause
									key={paragraph}
									paragraph={paragraph}
								/>
							))}
						</div>
					)}
					{content.sections.map((section, index) => (
						<section
							key={section.title}
							id={`section-${index + 1}`}
							tabIndex={-1}
							className='scroll-mt-24 space-y-4'
						>
							<h2 className='text-2xl leading-snug font-semibold'>{section.title}</h2>
							{section.paragraphs?.map((paragraph) => (
								<Clause
									key={paragraph}
									paragraph={paragraph}
								/>
							))}
							{section.items && (
								<ul className='text-muted-foreground list-disc space-y-3 pl-6 text-base leading-8'>
									{section.items.map((item) => (
										<li key={item}>{item}</li>
									))}
								</ul>
							)}
						</section>
					))}
				</div>

				<div className='mt-14 flex flex-wrap gap-4 border-t border-zinc-200 pt-8 text-sm'>
					<Link
						href='/'
						className='hover:text-brand underline underline-offset-4'
					>
						返回首页
					</Link>
					<Link
						href='/about-us'
						className='hover:text-brand underline underline-offset-4'
					>
						关于我们
					</Link>
				</div>
			</div>
		</main>
	);
}
