import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { ArrowUpRightIcon, ChevronDownIcon, ChevronRightIcon } from '@/assets/icons';
import { Button } from '@/libs/components/ui/button';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_URL, SITE_NAME, SITE_URL, serializeJsonLd } from '@/libs/seo/site';
import { parseAuthConfig, parsePhoneLoginConfig, readSessionAccount, SESSION_COOKIE } from '@/libs/showcase/auth';
import { standingOf } from '@/libs/showcase/board';
import { loadProjects, loadVoting } from '@/libs/showcase/load';
import { ctaN8n, ctaNginx } from '../../downloads/assets';
import heroStyles from '../sections/HeroSection.module.css';
import { ProjectGallery } from './components/ProjectGallery';
import { ProjectVotePanel } from './components/ProjectVotePanel';

export const dynamic = 'force-dynamic';

type PageProps = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const { id } = await params;
	const project = (await loadProjects())?.find((item) => item.id === id);
	if (!project) return {};
	const title = `${project.name} — Vibe Coding 作品馆`;
	const ogImages = project.coverUrl ? [{ url: project.coverUrl, alt: project.name }] : [DEFAULT_OG_IMAGE];
	const twitterImage = project.coverUrl || DEFAULT_OG_IMAGE_URL;
	return {
		metadataBase: new URL(SITE_URL),
		title,
		description: project.summary,
		alternates: { canonical: `/showcase/${id}` },
		openGraph: {
			siteName: SITE_NAME,
			title,
			description: project.summary,
			url: `${SITE_URL}/showcase/${id}`,
			images: ogImages,
			locale: 'zh_CN',
			type: 'website',
		},
		twitter: {
			card: 'summary_large_image',
			site: '@Sealos_io',
			title,
			description: project.summary,
			images: [twitterImage],
		},
		robots: {
			index: false,
			follow: true,
		},
	};
}

export default async function ShowcaseProjectPage({ params }: PageProps) {
	const { id } = await params;
	const cookieStore = await cookies();
	const votingDisabled = process.env['SHOWCASE_VOTING_DISABLED'] === '1';
	const auth = parseAuthConfig(process.env);
	const session = auth
		? readSessionAccount(cookieStore.get(SESSION_COOKIE)?.value, auth.secret, Math.floor(Date.now() / 1000))
		: null;
	const [projects, voting] = await Promise.all([
		loadProjects(),
		votingDisabled ? null : loadVoting(session?.uid ?? null, Boolean(auth), session?.name ?? null),
	]);
	if (!projects) throw new Error('作品目录暂时无法读取');
	const project = projects.find((item) => item.id === id);
	if (!project) notFound();
	const images = [project.coverUrl, ...project.imageUrls];
	const pageUrl = `${SITE_URL}/showcase/${id}`;
	const jsonLd = {
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'CreativeWork',
				name: project.name,
				description: project.summary,
				url: pageUrl,
				inLanguage: 'zh-CN',
				image: project.coverUrl || DEFAULT_OG_IMAGE_URL,
				...(project.author.trim() ? { author: { '@type': 'Person', name: project.author.trim() } } : {}),
				publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
			},
			{
				'@type': 'BreadcrumbList',
				itemListElement: [
					{ '@type': 'ListItem', position: 1, name: '首页', item: SITE_URL },
					{ '@type': 'ListItem', position: 2, name: '作品馆', item: `${SITE_URL}/showcase` },
					{ '@type': 'ListItem', position: 3, name: project.name, item: pageUrl },
				],
			},
		],
	};

	return (
		<>
			<script
				type='application/ld+json'
				// biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD structured data requires raw HTML injection
				dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
			/>
			<section className='relative overflow-hidden bg-linear-to-b from-zinc-50 via-blue-50 to-indigo-50'>
				<div
					className={heroStyles['grid']}
					aria-hidden='true'
				/>
				<div className='container relative mx-auto px-6 pt-12 pb-16 sm:pt-16 sm:pb-20'>
					<nav
						aria-label='面包屑'
						className='text-muted-foreground flex items-center gap-2 text-sm'
					>
						<Link
							href='/showcase'
							className='hover:text-foreground transition-colors'
						>
							作品馆
						</Link>
						<Icon
							src={ChevronRightIcon}
							className='size-4 shrink-0'
							alt=''
						/>
						<span
							className='text-foreground truncate'
							aria-current='page'
						>
							{project.name}
						</span>
					</nav>
					<div className='mt-10 grid items-start gap-8 lg:grid-cols-3 lg:gap-10'>
						<div className='min-w-0 lg:col-span-2'>
							<h1 className='text-4xl leading-tight font-semibold sm:text-5xl'>{project.name}</h1>
							<p className='text-muted-foreground mt-6 text-lg leading-relaxed'>{project.summary}</p>
							<div className='mt-5 text-sm lg:hidden'>
								<p className='break-words font-medium'>@{project.author}</p>
								{project.role && <p className='text-muted-foreground mt-1'>{project.role}</p>}
							</div>
							<div className='mt-8 flex flex-wrap gap-3'>
								<Button
									asChild
									className='h-11 bg-[#171717] px-5 hover:bg-black active:bg-black'
								>
									<Link
										href={`/downloads?from=/showcase/${id}`}
										data-track='cta_click'
										data-track-label='showcase_detail_download'
									>
										下载 Sealos
									</Link>
								</Button>
								<Button
									asChild
									variant='outline'
									className='h-11 px-5'
								>
									<a
										href={project.url}
										target='_blank'
										rel='noopener noreferrer'
									>
										打开线上产品
										<Icon
											src={ArrowUpRightIcon}
											className='size-4'
											alt=''
										/>
									</a>
								</Button>
								<Button
									asChild
									variant='outline'
									className='h-11 px-5'
								>
									<a href='#launch-your-product'>
										上线你的产品
										<Icon
											src={ChevronDownIcon}
											className='size-4'
											alt=''
										/>
									</a>
								</Button>
							</div>
							<p className='text-muted-foreground mt-3 text-xs'>首次下载登录并完成实名，赠 ¥10 余额</p>
							<ProjectGallery
								key={JSON.stringify(images)}
								name={project.name}
								urls={images}
							/>
						</div>
						<div className='self-start lg:sticky lg:top-24'>
							<ProjectVotePanel
								projectId={id}
								author={project.author}
								role={project.role}
								socialLinks={project.socialLinks}
								standing={standingOf(projects, voting?.counts ?? null, id)}
								voting={voting}
								votingDisabled={votingDisabled}
								phoneLogin={parsePhoneLoginConfig(process.env)}
							/>
						</div>
					</div>
				</div>
			</section>

			<section
				id='launch-your-product'
				className='bg-muted relative isolate scroll-mt-24 overflow-hidden px-6 py-20 text-center sm:py-28'
			>
				<div
					className='pointer-events-none absolute inset-0 -z-10 flex flex-wrap gap-5 overflow-hidden opacity-20 blur-sm'
					aria-hidden='true'
				>
					{[ctaNginx, ctaN8n, ctaNginx, ctaNginx, ctaN8n, ctaNginx].map((image, index) => (
						<Image
							key={`${image.src}-${index}`}
							src={image}
							alt=''
							className='w-80 shrink-0'
						/>
					))}
				</div>
				<div className='mx-auto max-w-3xl'>
					<h2 className='text-3xl font-semibold sm:text-4xl'>你的下一个业务，一句话上线</h2>
					<p className='mt-6 text-lg leading-relaxed'>
						下载 Sealos，让 Agent 负责上线与运维，你专注业务本身。
					</p>
					<div className='mt-8 flex flex-col items-center gap-3'>
						<Button
							asChild
							className='h-11 bg-[#171717] px-6 hover:bg-black active:bg-black'
						>
							<Link
								href={`/downloads?from=/showcase/${id}`}
								data-track='cta_click'
								data-track-label='showcase_detail_bottom_download'
							>
								下载 Sealos
							</Link>
						</Button>
						<p className='text-muted-foreground text-xs'>首次下载登录并完成实名，赠 ¥10 余额</p>
					</div>
				</div>
			</section>
		</>
	);
}
