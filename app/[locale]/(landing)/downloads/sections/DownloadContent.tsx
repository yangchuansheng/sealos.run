import type React from 'react';
import {
	AppLaunchpadIcon,
	CheckOverFrameIcon,
	ChevronDownIcon,
	FramedClockIcon,
	FramedPrivateIcon,
	MonitorIcon,
	Number01Icon,
	Number02Icon,
	Number03Icon,
	Number04Icon,
	Number05Icon,
	PricetagIcon,
	ToolIcon,
	TrendIcon,
	TrendingDownIcon,
} from '@/assets/icons';
import { getAppStoreTemplates } from '@/libs/appstore/utils';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { getDesktopDownloads } from '@/libs/utils/desktop-downloads';
import { cn } from '@/libs/utils/styling';
import { downloadAssets, puzzleHoverStates, puzzleLogo, valueCardPattern } from '../assets';
import { DownloadButtons } from '../components/DownloadButtons';
import { DownloadCtaBackdrop } from '../components/DownloadCtaBackdrop';
import { DownloadCostComparisonCard, DownloadDeepseekBanner } from '../components/DownloadPricingBlocks';
import { FeatureItem } from '../components/FeatureItem';
import { HeroDemo } from '../components/HeroDemo/HeroDemo';
import { MarketplaceShowcase } from '../components/MarketplaceShowcase';
import { MobileScenarioPuzzle } from '../components/MobileScenarioPuzzle';
import { WorkflowDiagram } from '../components/WorkflowDiagram';
import {
	appDownloadsEnabled,
	desktopBenefits,
	faqs,
	features,
	milestones,
	scenarios,
	specialistBenefits,
	values,
	workflows,
} from '../utils/download.config';
import styles from './DownloadContent.module.css';

const featureIcons = [Number01Icon, Number02Icon, Number03Icon, Number04Icon, Number05Icon];

const asset = (name: keyof typeof downloadAssets) => downloadAssets[name];

function SectionTitle({ title, children }: { title: React.ReactNode; children?: React.ReactNode }) {
	return (
		<div className={styles['sectionTitle']}>
			<h2>{title}</h2>
			{children && <p>{children}</p>}
		</div>
	);
}

export async function DownloadContent() {
	const downloads = appDownloadsEnabled ? await getDesktopDownloads() : {};
	const appStoreCount = getAppStoreTemplates('zh').length;
	const valueIcons = [CheckOverFrameIcon, TrendingDownIcon, PricetagIcon, FramedClockIcon, FramedPrivateIcon];
	const specialistIcons = [AppLaunchpadIcon, ToolIcon, MonitorIcon];
	return (
		<div className={styles['page']}>
			<section
				className={styles['hero']}
				id='download'
				aria-labelledby='download-title'
			>
				<div
					className={styles['heroGrid']}
					aria-hidden='true'
				/>
				<div className={styles['heroContent']}>
					<h1 id='download-title'>
						Sealos 智能云平台
						<br />让 AI Agent 接管上线与运维
					</h1>
					<p>
						用<strong>自然语言</strong>告诉 <strong>Sealos Agent</strong>，
						<strong>代码上线、数据库与依赖创建、持续运维</strong>一站搞定。
					</p>
					<DownloadButtons
						downloads={downloads}
						enabled={appDownloadsEnabled}
						showReward
						trackLabelPrefix='download_btn'
					/>
				</div>
				<HeroDemo />
			</section>

			<section className={cn(styles['section'], styles['whiteSection'], styles['scenariosSection'])}>
				<SectionTitle title='这些时刻你需要 Sealos Agent' />
				<div className={styles['scenarios']}>
					<MobileScenarioPuzzle />
					{puzzleHoverStates.map((src, index) => (
						<img
							key={src.src}
							src={src.src}
							alt=''
							width={894}
							height={597}
							loading='lazy'
							decoding='async'
							className={styles['puzzleHighlight']}
							data-scenario={index + 1}
							aria-hidden='true'
						/>
					))}
					<img
						src={puzzleLogo.src}
						alt=''
						className={styles['puzzleLogo']}
						width={500}
						height={500}
						loading='lazy'
						decoding='async'
						aria-hidden='true'
					/>
					{scenarios.map((text, index) => (
						<div
							className={styles['scenario']}
							key={text}
						>
							<span className={styles['scenarioNumber']}>0{index + 1}</span>
							<p>{text}</p>
						</div>
					))}
					<div className={cn(styles['scenario'], styles['scenarioSummary'])}>
						<p>
							来用 Sealos <strong>自然语言描述，直接上线，以及后续的一切运维。</strong> Agent
							会自动创建项目依赖的所有资源—模型的 API
							Key、数据库、缓存、对象存储，帮你一键上线、持续运维。
						</p>
					</div>
				</div>
			</section>

			<DownloadDeepseekBanner />

			<section className={cn(styles['section'], styles['container'])}>
				<SectionTitle title='为什么选择 Sealos？'>
					想把项目直接交给平台托管上线与运维，用 Sealos 内置 Agent；想留在 Claude Code、Cursor
					里边写代码边部署，就通过 Sealos Skills 让你的 Agent 接入。两条路现在都能选，不必换工作习惯。
				</SectionTitle>
				<div className={cn(styles['threeColumns'], styles['desktopColumns'])}>
					{desktopBenefits.map((item) => (
						<article
							className={styles['desktopBenefit']}
							key={item.title}
						>
							<img
								src={asset(item.image).src}
								alt={`${item.title}示意图`}
								loading='lazy'
								decoding='async'
								width={406}
								height={234}
							/>
							<h3>{item.title}</h3>
							<p>{item.description}</p>
						</article>
					))}
				</div>
			</section>

			<section
				className={cn(styles['section'], styles['whiteSection'])}
				id='features'
			>
				<SectionTitle title='以 Agent 为中心，重新定义智能云'>
					以往需要复杂产品功能才能实现的逻辑，现在都收口到自然语言。Sealos 又变得更简单了。
				</SectionTitle>
				<div className={styles['featureTimeline']}>
					{features.map((item, index) => (
						<FeatureItem
							key={item.title}
							id={item.image === 'marketplace' ? 'marketplace' : undefined}
						>
							<div
								className={styles['featureConnector']}
								aria-hidden='true'
							>
								<span className={styles['featureDash']} />
								<span className={styles['featureMarkers']}>
									{[0, 1, 2].map((marker) => (
										<span
											key={marker}
											className={styles['hexDot']}
											aria-hidden='true'
										/>
									))}
								</span>
							</div>
							<div className={styles['featureCopy']}>
								<div className={styles['featureHeading']}>
									<h3>{item.title}</h3>
									<Icon
										src={featureIcons[index] ?? Number01Icon}
										className='size-6'
										aria-hidden
									/>
								</div>
								<p>{item.description}</p>
							</div>
							{item.image === 'marketplace' ? (
								<MarketplaceShowcase className={styles['featureMedia']} />
							) : (
								<img
									className={styles['featureMedia']}
									src={asset(item.image).src}
									alt={`${item.title}功能界面`}
									width={asset(item.image).width}
									height={asset(item.image).height}
									loading='lazy'
									decoding='async'
								/>
							)}
						</FeatureItem>
					))}
				</div>
			</section>

			<section className={cn(styles['section'], styles['container'], styles['specialistSection'])}>
				<SectionTitle title='为什么不直接用通用 Agent？'>
					Codex、Claude Code、千问办公、豆包工作，它们是优秀的通用 Agent，但 Sealos 做的是另一件事。
				</SectionTitle>
				<div className={cn(styles['threeColumns'], styles['specialistColumns'])}>
					{specialistBenefits.map((item, index) => {
						const icon = specialistIcons[index] ?? ToolIcon;
						return (
							<article
								className={styles['specialist']}
								key={item.title}
							>
								<Icon
									src={icon}
									className='size-8'
									aria-hidden
								/>
								<div className={styles['specialistCopy']}>
									<h3>{item.title}</h3>
									<p>{item.description}</p>
								</div>
							</article>
						);
					})}
				</div>
			</section>

			<section className={cn(styles['section'], styles['whiteSection'], styles['workflowSection'])}>
				<SectionTitle title='从源代码到线上，只需一句话' />
				<div className={styles['workflows']}>
					{workflows.map((item, index) => (
						<article
							className={styles['workflow']}
							key={item.title}
						>
							<div className={styles['workflowText']}>
								<h3>{item.title}</h3>
								<p>{item.description}</p>
								{'detail' in item && <p>{item.detail}</p>}
								{index === 0 && (
									<div className='mt-2 flex flex-col items-start gap-2'>
										<Link
											href='/downloads'
											data-track='cta_click'
											data-track-label='home_workflow_downloads'
											className={styles['heroPrimaryDownload']}
										>
											下载 Sealos
										</Link>
										<p className='text-muted-foreground text-xs'>
											首次下载登录并完成实名，赠 ¥10 余额
										</p>
									</div>
								)}
							</div>
							<WorkflowDiagram
								kind={item.image}
								label={item.alt}
							/>
						</article>
					))}
				</div>
			</section>

			<section
				className={cn(styles['section'], styles['container'])}
				id='value'
			>
				<SectionTitle title='Sealos 的整体价值'>
					把复杂的事情变简单，业务全生命周期，几乎无需人为干预。
				</SectionTitle>
				<div className={styles['valueStrip']}>
					{values.map(([title, description], index) => {
						const icon = valueIcons[index] ?? CheckOverFrameIcon;
						return (
							<article key={title}>
								<Icon
									src={icon}
									className='size-8'
									aria-hidden
								/>
								<h3>{title}</h3>
								<p>{description}</p>
							</article>
						);
					})}
				</div>
				<div className={styles['costCards']}>
					<DownloadCostComparisonCard />
					<article className={styles['valueCard']}>
						<div className={styles['valueCardHeader']}>
							<Icon
								src={TrendIcon}
								className='size-8'
								aria-hidden
							/>
							<span className={styles['valueBadge']}>
								<span
									className={styles['hexDot']}
									aria-hidden='true'
								/>
								选型对比中心
							</span>
						</div>
						<div className={styles['valueCardCopy']}>
							<h3>先选平台，再算成本</h3>
							<p>
								按真实月账单、国内访问、托管数据库与运维边界，对照轻量服务器、CloudBase、海外 PaaS
								与自建面板。
							</p>
						</div>
						<Link
							href='/compare'
							className='text-brand inline-flex text-sm font-medium underline-offset-4 hover:underline'
						>
							打开平台对比中心 →
						</Link>
						<Icon
							src={valueCardPattern}
							className={styles['valueCardPattern']}
							aria-hidden
						/>
					</article>
					<article className={styles['valueCard']}>
						<div className={styles['valueCardHeader']}>
							<Icon
								src={PricetagIcon}
								className='size-8'
								aria-hidden
							/>
							<span className={styles['valueBadge']}>
								<span
									className={styles['hexDot']}
									aria-hidden='true'
								/>
								人力成本省 1~3 个岗位
							</span>
						</div>
						<div className={styles['valueCardCopy']}>
							<h3>人力成本</h3>
							<p>
								使用 Sealos 的团队<strong>无需任何运维人员</strong>，只需专注业务开发。Sealos
								的全部成员，就是你的基础设施团队。
							</p>
							<p>
								上线过程完全自动化，至少为小企业节省 <strong>1~3 名</strong>
								运维、DBA、架构师等专业岗位，对应<strong>几十万到百万级</strong>的年度支出。
							</p>
							<p>
								Sealos 本身具备横向扩展能力，业务团队即使没有专业能力，也能支撑业务高速发展所需的扩展。
							</p>
						</div>
						<Icon
							src={valueCardPattern}
							className={styles['valueCardPattern']}
							aria-hidden
						/>
					</article>
					<article className={styles['valueCard']}>
						<div className={styles['valueCardHeader']}>
							<Icon
								src={FramedClockIcon}
								className='size-8'
								aria-hidden
							/>
							<span className={styles['valueBadge']}>
								<span
									className={styles['hexDot']}
									aria-hidden='true'
								/>
								时间成本分钟级上线
							</span>
						</div>
						<div className={styles['valueCardCopy']}>
							<h3>时间成本</h3>
							<p>
								企业业务从源代码到上线，全程压缩到<strong>分钟级</strong>，完全自动化。
							</p>
							<p>对比传统数天、数小时的上线周期，为业务迭代赢得最宝贵的时间。</p>
						</div>
						<Icon
							src={valueCardPattern}
							className={styles['valueCardPattern']}
							aria-hidden
						/>
					</article>
				</div>
			</section>

			<section
				className={cn(styles['section'], styles['whiteSection'])}
				id='story'
			>
				<SectionTitle title='八年，只为拼上最后一块拼图'>
					把复杂的事情变简单，业务全生命周期，几乎无需人为干预。
				</SectionTitle>
				<ol className={styles['story']}>
					{milestones.map((item) => (
						<li key={item.stage}>
							<span className={styles['stage']}>
								<span
									className={styles['hexDot']}
									aria-hidden='true'
								/>
								{item.stage}
							</span>
							<div>
								<h3>{item.title}</h3>
								<p>{item.description}</p>
							</div>
						</li>
					))}
				</ol>
			</section>

			<section className={styles['finalCta']}>
				<DownloadCtaBackdrop />
				<div
					className={styles['ctaVeil']}
					aria-hidden='true'
				/>
				<SectionTitle title='你的下一个业务，一句话上线'>
					下载 Sealos，让 Agent 负责上线与运维，你专注业务本身。
				</SectionTitle>
				<div className='relative z-10 flex flex-col items-center gap-2.5'>
					<Link
						href='/downloads'
						data-track='cta_click'
						data-track-label='home_final_downloads'
						className={styles['heroPrimaryDownload']}
					>
						下载 Sealos
					</Link>
					<p className='text-muted-foreground text-xs'>首次下载登录并完成实名，赠 ¥10 余额</p>
				</div>
			</section>

			<section className={cn(styles['section'], styles['container'])}>
				<div className='mb-8 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end'>
					<div>
						<h2 className='text-foreground text-2xl font-semibold sm:text-3xl'>实战方案与技术博客</h2>
						<p className='text-muted-foreground mt-2 text-sm sm:text-base'>
							从一键部署开源项目、平滑迁移业务到按量付费成本拆解，直达团队验证过的实战教程。
						</p>
					</div>
					<Link
						href='/blog'
						className='text-brand shrink-0 text-sm font-medium hover:underline'
					>
						查看全部技术博客 →
					</Link>
				</div>
				<div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
					{[
						{
							tag: '平滑迁移',
							title: '从 Zeabur 迁移到 Sealos',
							summary: '用内置 Agent 一句 Prompt 迁移容器与数据库，按量计费更省心。',
							href: '/use-cases/migrate-from-zeabur',
						},
						{
							tag: '开源模板',
							title: `应用商店 ${appStoreCount} 款项目一键部署`,
							summary: '覆盖 AI、数据库、自动化与开发工具，免写 YAML 几分钟上线。',
							href: '/products/app-store',
						},
						{
							tag: 'AI 实战',
							title: 'DeepSeek AI 机器人 24 小时云端托管',
							summary: '覆盖 OpenClaw、AstrBot 与 DeepSeek Harness，免挂本地电脑持久化运行。',
							href: '/use-cases/deepseek-harness',
						},
						{
							tag: '成本测算',
							title: '按量付费实时算价器',
							summary: '按 CPU、内存与存储算清北京/广东/杭州区按小时账单，用多少付多少。',
							href: '/pricing/payg',
						},
					].map((guide) => (
						<Link
							key={guide.href}
							href={guide.href}
							className='border-border hover:border-brand flex flex-col justify-between gap-3 rounded-xl border bg-white p-5 transition-colors'
						>
							<div className='flex flex-col gap-2'>
								<span className='text-brand text-xs font-medium'>{guide.tag}</span>
								<h3 className='text-foreground text-base font-semibold leading-snug'>{guide.title}</h3>
								<p className='text-muted-foreground text-sm leading-relaxed'>{guide.summary}</p>
							</div>
							<span className='text-brand text-xs font-medium'>阅读详情 →</span>
						</Link>
					))}
				</div>
				<div className='text-muted-foreground mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm'>
					<span>更多热门指南：</span>
					<Link
						href='/compare/vercel'
						className='text-brand hover:underline'
					>
						Vercel 与 Sealos 部署对比
					</Link>
					<Link
						href='/products/app-store/rustdesk'
						className='text-brand hover:underline'
					>
						RustDesk 远程桌面一键部署
					</Link>
					<Link
						href='/blog/rustdesk-self-host-server-port-key-acceptance'
						className='text-brand hover:underline'
					>
						RustDesk 端口与密钥验收教程
					</Link>
				</div>
			</section>

			<section className={cn(styles['section'], styles['container'], styles['faq'])}>
				<SectionTitle title='常见 FAQ' />
				<div className={styles['faqList']}>
					{faqs.map(([question, answer], index) => (
						<details
							key={question}
							className='border-b-hairline'
							open={index === 0}
						>
							<summary>
								<Icon
									src={featureIcons[index] ?? Number01Icon}
									className={styles['faqNumber']}
									aria-hidden
								/>
								<span>{question}</span>
								<Icon
									src={ChevronDownIcon}
									strokeWidth={2}
									className={styles['faqChevron']}
									aria-hidden
								/>
							</summary>
							<p>{answer}</p>
						</details>
					))}
				</div>
			</section>
		</div>
	);
}
