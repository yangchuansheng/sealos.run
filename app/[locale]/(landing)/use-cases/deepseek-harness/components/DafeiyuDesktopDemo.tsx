'use client';

import { cjk } from '@streamdown/cjk';
import { useInView, useReducedMotion } from 'motion/react';
import Image from 'next/image';
import React from 'react';
import { Streamdown } from 'streamdown';
import { useStickToBottom } from 'use-stick-to-bottom';
import {
	demoIcons,
	methodDatabase,
	methodDocker,
	methodGithub,
	methodTemplate,
} from '@/app/[locale]/(landing)/downloads/assets/demo';
import convStyles from '@/app/[locale]/(landing)/downloads/components/DemoConversation.module.css';
import demoStyles from '@/app/[locale]/(landing)/downloads/components/DesktopDemo.module.css';
import { DemoGateway, DemoProjects, DemoStorage } from '@/app/[locale]/(landing)/downloads/components/DesktopDemoPages';
import { Icon } from '@/libs/components/ui/icon';
import { cn } from '@/libs/utils/styling';
import {
	ACTIVITY_STEP_MS,
	buildSolutionTimeline,
	CHAR_MS,
	type CursorStop,
	DAFEIYU_SOLUTIONS,
	type DafeiyuSolutionConfig,
	type DafeiyuSolutionKey,
	DEPLOY_STEP_MS,
	INTRO_TIMINGS,
	SOLUTION_KEYS,
	TEMPLATE_GALLERY,
} from '../utils/solutions.config';
import extraStyles from './DafeiyuDesktopDemo.module.css';

const MENUS = [
	{ id: 'task', label: '新建任务', icon: demoIcons.plus },
	{ id: 'projects', label: '全部项目', icon: demoIcons.projects },
	{ id: 'storage', label: '对象存储', icon: demoIcons.storage },
	{ id: 'gateway', label: 'AI 网关', icon: demoIcons.gateway },
] as const;

const METHODS = [
	{ name: '本地代码上线', description: '选择本地源码目录', icon: demoIcons.folder },
	{ name: '代码仓库', description: '从源码构建并部署', image: methodGithub },
	{ name: '模板', description: '从模板库一键创建应用', image: methodTemplate },
	{ name: '数据库', description: 'PostgreSQL、Redis、MySQL', image: methodDatabase },
	{ name: '部署 Docker', description: '运行任意容器镜像', image: methodDocker },
];

type SidebarMenuId = (typeof MENUS)[number]['id'];
type DemoView = SidebarMenuId | DafeiyuSolutionKey;

const DEMO_DOWNLOADS_HREF = '/downloads?from=/use-cases/deepseek-harness';

const markdownComponents = {
	a: ({ href, children }: React.ComponentProps<'a'>) => (
		<a
			href={href ?? DEMO_DOWNLOADS_HREF}
			target={href?.startsWith('http') ? '_blank' : undefined}
			rel={href?.startsWith('http') ? 'noopener noreferrer' : undefined}
		>
			{children}
		</a>
	),
};
const markdownPlugins = { cjk };

function ReplayCursor({
	elapsed,
	stops,
	surface,
}: {
	elapsed: number;
	stops: readonly CursorStop[];
	surface: React.RefObject<HTMLDivElement | null>;
}) {
	const firstStop = stops[0];
	const stop = stops.findLast((item) => elapsed >= item.at) ?? firstStop;
	const visible = Boolean(stop && elapsed < (stop.hide ?? Infinity));
	const lastPosition = React.useRef({ x: 0, y: 0 });
	const [path, setPath] = React.useState<{
		at: number;
		from: { x: number; y: number };
		to: { x: number; y: number };
	} | null>(null);

	React.useEffect(() => {
		if (!visible || !stop) return;
		const root = surface.current;
		const target = root?.querySelector<HTMLElement>(`[data-demo-target="${stop.target}"]`);
		if (!root || !target) {
			setPath(null);
			return;
		}
		const previous = lastPosition.current;
		const update = () => {
			const bounds = target.getBoundingClientRect();
			const container = root.getBoundingClientRect();
			const to = {
				x: Math.max(8, Math.min(container.width - 28, bounds.left - container.left + bounds.width / 2)),
				y: Math.max(8, Math.min(container.height - 28, bounds.top - container.top + bounds.height / 2)),
			};
			const from =
				stop.at === firstStop?.at
					? { x: Math.min(container.width - 28, to.x + 85), y: Math.max(8, to.y - 65) }
					: previous;
			setPath({ at: stop.at, from, to });
		};
		update();
		const observer = new ResizeObserver(update);
		observer.observe(root);
		observer.observe(target);
		root.addEventListener('scroll', update, true);
		return () => {
			observer.disconnect();
			root.removeEventListener('scroll', update, true);
		};
	}, [stop, firstStop, surface, visible]);

	if (!stop || !visible || !path) return null;

	const moveMs = 850;
	const travel = Math.min(1, Math.max(0, (elapsed - stop.at) / moveMs));
	const eased = travel * travel * (3 - 2 * travel);
	const progress = path.at === stop.at ? eased : 1;
	const dx = path.to.x - path.from.x;
	const dy = path.to.y - path.from.y;
	const distance = Math.hypot(dx, dy) || 1;
	const bend = Math.sin(progress * Math.PI) * Math.min(14, distance * 0.08);
	const x = path.from.x + dx * progress - (dy / distance) * bend;
	const y = path.from.y + dy * progress + (dx / distance) * bend;

	lastPosition.current = { x, y };

	const click = (elapsed - stop.click) / 300;
	const clicking = click >= 0 && click < 1;
	const opacity = Math.min(1, Math.max(0, ((stop.hide ?? Infinity) - elapsed) / 220));
	if (opacity === 0) return null;

	return (
		<div
			className={demoStyles['playbackCursor']}
			aria-hidden='true'
			style={{ transform: `translate3d(${x}px, ${y}px, 0)`, opacity }}
		>
			{clicking && (
				<span
					className={demoStyles['clickRing']}
					style={{ transform: `translate(-50%, -50%) scale(${0.35 + click * 1.1})`, opacity: 1 - click }}
				/>
			)}
			<span
				className={demoStyles['cursorShape']}
				style={{
					transform: `translate(-5px, -5px) scale(${clicking ? 1 - Math.sin(click * Math.PI) * 0.16 : 1})`,
				}}
			>
				<Icon
					src={demoIcons.pointer}
					alt=''
				/>
			</span>
		</div>
	);
}

function SolutionNewTaskIntro({
	sol,
	elapsed,
	onPickTemplate,
	onSwitchSolution,
	onDeployNow,
	controls,
}: {
	sol: DafeiyuSolutionConfig;
	elapsed: number;
	onPickTemplate: () => void;
	onSwitchSolution: (key: DafeiyuSolutionKey) => void;
	onDeployNow: () => void;
	controls: React.ReactNode;
}) {
	const planCardVisible = elapsed >= INTRO_TIMINGS.planCardOpen;

	return (
		<>
			<div className={demoStyles['introControls']}>{controls}</div>
			<div className={demoStyles['introPage']}>
				<div
					className={demoStyles['newTask']}
					style={{ paddingTop: 56 }}
				>
					<h3>部署新的应用</h3>
					<p>描述你的想法，或选择下面的创建方式。</p>
					<div className={demoStyles['composer']}>
						<p>描述你想部署的应用…</p>
						<div className={demoStyles['composerToolbar']}>
							<span className={demoStyles['addContext']}>
								<Icon
									src={demoIcons.plus}
									alt=''
								/>
							</span>
							<span>
								<Icon
									src={demoIcons.folder}
									alt=''
								/>
								选择项目
								<Icon
									src={demoIcons.chevron}
									alt=''
								/>
							</span>
							<span className={demoStyles['model']}>
								deepseek-v4.1-flash
								<Icon
									src={demoIcons.chevron}
									alt=''
								/>
							</span>
							<span>
								<Icon
									src={demoIcons.brain}
									alt=''
								/>
								高
								<Icon
									src={demoIcons.chevron}
									alt=''
								/>
							</span>
							<span className={demoStyles['send']}>
								<Icon
									src={demoIcons.arrow}
									alt=''
								/>
							</span>
						</div>
					</div>
					<div className={demoStyles['methods']}>
						{METHODS.map((item) => (
							<div
								key={item.name}
								data-active={item.name === '模板'}
								className={demoStyles['method']}
							>
								{item.image ? (
									<Image
										src={item.image}
										width={22}
										height={22}
										style={{ width: 22, height: 22 }}
										alt=''
									/>
								) : (
									item.icon && (
										<Icon
											src={item.icon}
											alt=''
										/>
									)
								)}
								<strong>{item.name}</strong>
								<p>{item.description}</p>
							</div>
						))}
					</div>
				</div>

				<section
					className={demoStyles['templates']}
					style={{ marginTop: 28 }}
					aria-label='大肥鱼应用模板'
				>
					<div className={demoStyles['templateBar']}>
						<span>全部模板</span>
						<span>AI</span>
						<span>数据库</span>
						<span>网站</span>
						<span>工具</span>
						<span className={demoStyles['search']}>
							<Icon
								src={demoIcons.search}
								alt=''
							/>
							搜索模板…
						</span>
					</div>
					<div className={demoStyles['templateGrid']}>
						{TEMPLATE_GALLERY.map((tpl) => {
							const isTarget = tpl.key === sol.key;
							const isSwitchable = tpl.key === 'astrbot' || tpl.key === 'dsh' || tpl.key === 'maibot';
							return (
								<button
									key={tpl.key}
									type='button'
									data-demo-target={`tpl-${tpl.key}`}
									data-highlighted={isTarget}
									data-interactive={isSwitchable}
									onClick={
										isTarget
											? onPickTemplate
											: isSwitchable
												? () => onSwitchSolution(tpl.key as DafeiyuSolutionKey)
												: undefined
									}
									className={extraStyles['templateCardBtn']}
								>
									<header>
										<span
											className={extraStyles['templateBadge']}
											style={{ background: tpl.color }}
										>
											{tpl.initial}
										</span>
										<strong>{tpl.name}</strong>
									</header>
									<p>{tpl.desc}</p>
								</button>
							);
						})}
					</div>
				</section>
			</div>

			{planCardVisible && (
				<div className={extraStyles['planCardBackdrop']}>
					<section
						className={extraStyles['planCard']}
						aria-label={`${sol.name} 模板部署方案`}
					>
						<header className={extraStyles['planCardHeader']}>
							<span
								className={extraStyles['planCardIcon']}
								style={{ background: sol.color }}
							>
								{sol.initial}
							</span>
							<div>
								<strong>{sol.slug}</strong>
								<p>{sol.planCard.subtitle}</p>
							</div>
						</header>
						<div className={extraStyles['planCardBody']}>
							<div className={extraStyles['planCardRow']}>
								<span>实例规格</span>
								<code>{sol.spec}</code>
							</div>
							<div className={extraStyles['planCardRow']}>
								<span>{sol.planCard.paramKey}</span>
								<code>{sol.planCard.paramValue}</code>
							</div>
						</div>
						<footer className={extraStyles['planCardFooter']}>
							<span className={extraStyles['planCardCost']}>
								北京区 <strong>{sol.monthlyBja}</strong> · HTTPS ¥0
							</span>
							<button
								type='button'
								data-demo-target='plan-deploy'
								onClick={onDeployNow}
								className={extraStyles['planDeployBtn']}
							>
								部署
							</button>
						</footer>
					</section>
				</div>
			)}
		</>
	);
}

function SolutionPlayback({
	sol,
	visible,
	onSwitchSolution,
}: {
	sol: DafeiyuSolutionConfig;
	visible: boolean;
	onSwitchSolution: (key: DafeiyuSolutionKey) => void;
}) {
	const timeline = React.useMemo(() => buildSolutionTimeline(sol), [sol]);
	const reducedMotion = useReducedMotion();
	const surface = React.useRef<HTMLDivElement>(null);
	const [elapsed, setElapsed] = React.useState(0);
	const [paused, setPaused] = React.useState(false);
	const [documentVisible, setDocumentVisible] = React.useState(true);

	React.useEffect(() => {
		setPaused(false);
		setElapsed(reducedMotion ? timeline.duration : 0);
	}, [timeline, reducedMotion]);

	React.useEffect(() => {
		const update = () => setDocumentVisible(!document.hidden);
		update();
		document.addEventListener('visibilitychange', update);
		return () => document.removeEventListener('visibilitychange', update);
	}, []);

	const complete = elapsed >= timeline.duration;
	const introduction = elapsed < INTRO_TIMINGS.end;

	React.useEffect(() => {
		if (reducedMotion || paused || !visible || !documentVisible || complete) return;
		let previous = performance.now();
		const timer = window.setInterval(() => {
			const now = performance.now();
			const delta = now - previous;
			previous = now;
			setElapsed((value) => Math.min(timeline.duration, value + delta));
		}, 40);
		return () => window.clearInterval(timer);
	}, [reducedMotion, paused, visible, documentVisible, complete, timeline.duration]);

	const { scrollRef, contentRef, isAtBottom, scrollToBottom } = useStickToBottom({
		initial: 'instant',
		resize: reducedMotion ? 'instant' : 'smooth',
	});

	const deploy1Range = timeline.partRanges['deploy1'];
	const primaryVisible = Boolean(deploy1Range && elapsed >= deploy1Range.start + DEPLOY_STEP_MS);
	const primaryReady = Boolean(deploy1Range && elapsed >= deploy1Range.end - 120);

	const secondaryRange = timeline.partRanges[sol.canvas.secondary.trigger];
	const secondaryVisible = Boolean(
		secondaryRange &&
			(sol.canvas.secondary.trigger === 'deploy1'
				? elapsed >= secondaryRange.start + DEPLOY_STEP_MS * 2
				: elapsed >= secondaryRange.start + 350),
	);
	const secondaryReady = Boolean(secondaryRange && elapsed >= secondaryRange.end - 120);

	const controls = (
		<div className={demoStyles['playbackControls']}>
			<span>流程演示</span>
			{!reducedMotion && !complete && (
				<button
					type='button'
					onClick={() => setPaused((v) => !v)}
				>
					{paused ? '继续' : '暂停'}
				</button>
			)}
			<button
				type='button'
				onClick={() => {
					setElapsed(0);
					setPaused(false);
				}}
			>
				重播
			</button>
			{!complete && (
				<button
					type='button'
					onClick={() => {
						setElapsed(timeline.duration);
						setPaused(false);
					}}
				>
					看结果
				</button>
			)}
		</div>
	);

	return (
		<div
			ref={surface}
			className={demoStyles['playbackSurface']}
		>
			{introduction ? (
				<SolutionNewTaskIntro
					sol={sol}
					elapsed={elapsed}
					onPickTemplate={() => setElapsed(INTRO_TIMINGS.planCardOpen)}
					onSwitchSolution={onSwitchSolution}
					onDeployNow={() => setElapsed(INTRO_TIMINGS.end)}
					controls={controls}
				/>
			) : (
				<div className={convStyles['workspace']}>
					<div className={convStyles['chat']}>
						<header className={convStyles['chatHeader']}>
							<span>{sol.taskTitle}</span>
							{controls}
						</header>

						<div className={convStyles['historyFrame']}>
							<div
								ref={scrollRef}
								className={convStyles['history']}
							>
								<div
									ref={contentRef}
									className={convStyles['historyContent']}
								>
									{timeline.turns.map(
										(scheduled) =>
											elapsed >= scheduled.start && (
												<React.Fragment key={scheduled.start}>
													<div className={convStyles['userMessage']}>
														<p>{scheduled.turn.prompt}</p>
														{scheduled.turn.params && (
															<dl>
																{scheduled.turn.params.map((item) => (
																	<React.Fragment key={item.k}>
																		<dt>{item.k}</dt>
																		<dd>{item.v}</dd>
																	</React.Fragment>
																))}
															</dl>
														)}
													</div>

													{elapsed >= scheduled.responseStart && (
														<article className={convStyles['response']}>
															<p className={convStyles['workTime']}>
																{elapsed >= scheduled.end
																	? scheduled.turn.work
																	: '正在执行…'}
																<Icon
																	src={demoIcons.chevron}
																	alt=''
																/>
															</p>

															{scheduled.parts.map((sp) => {
																if (elapsed < sp.start) return null;
																const streaming = elapsed < sp.end;
																const part = sp.part;

																if (part.type === 'deployment') {
																	const progress = streaming
																		? Math.min(
																				part.steps.length,
																				Math.floor(
																					(elapsed - sp.start) /
																						DEPLOY_STEP_MS,
																				) + 1,
																			)
																		: part.steps.length;
																	const done =
																		progress >= part.steps.length && !streaming;
																	return (
																		<section
																			key={part.id}
																			className={convStyles['deployment']}
																			aria-label={done ? '部署完成' : '正在部署'}
																			data-complete={done}
																		>
																			<header>
																				<span
																					className={
																						convStyles['successIcon']
																					}
																				>
																					<Icon
																						src={
																							done
																								? demoIcons.check
																								: demoIcons.more
																						}
																						alt=''
																					/>
																				</span>
																				<div>
																					<p>{part.label}</p>
																					<strong>
																						{done
																							? part.complete
																							: part.pending}
																					</strong>
																				</div>
																				<span>
																					{Math.min(
																						progress,
																						part.steps.length,
																					)}{' '}
																					/ {part.steps.length}
																					<br />
																					{done ? part.time : '部署中'}
																				</span>
																			</header>
																			<ol>
																				{part.steps
																					.slice(0, progress)
																					.map((step, idx) => (
																						<li key={step}>
																							<Icon
																								src={demoIcons.check}
																								alt=''
																							/>
																							{part.url &&
																							idx ===
																								part.steps.length -
																									1 ? (
																								<div>
																									{step}
																									<a
																										href={
																											DEMO_DOWNLOADS_HREF
																										}
																									>
																										{part.url}
																									</a>
																								</div>
																							) : (
																								<span>{step}</span>
																							)}
																						</li>
																					))}
																			</ol>
																		</section>
																	);
																}

																if (part.type === 'activity') {
																	const step = Math.min(
																		part.steps.length - 1,
																		Math.floor(
																			(elapsed - sp.start) / ACTIVITY_STEP_MS,
																		),
																	);
																	return (
																		<section
																			key={part.id}
																			className={convStyles['activity']}
																			aria-label={part.title}
																		>
																			<header>
																				<Icon
																					src={
																						streaming
																							? demoIcons.more
																							: demoIcons.check
																					}
																					alt=''
																				/>
																				<strong>
																					{part.title}
																					{!streaming && '完成'}
																				</strong>
																				<span>
																					{Math.min(
																						step + 1,
																						part.steps.length,
																					)}{' '}
																					/ {part.steps.length}
																				</span>
																			</header>
																			<p>{part.steps[step]}</p>
																			{part.approveLabel && (
																				<button
																					type='button'
																					className={convStyles['approve']}
																					data-demo-target={`approve-${part.id}`}
																					disabled={!streaming}
																					onClick={() => setElapsed(sp.end)}
																				>
																					{streaming
																						? part.approveLabel
																						: (part.approvedLabel ??
																							'已允许')}
																				</button>
																			)}
																			<progress
																				value={
																					streaming
																						? step + 0.5
																						: part.steps.length
																				}
																				max={part.steps.length}
																				aria-label={`${part.title}进度`}
																			/>
																		</section>
																	);
																}

																const text = streaming
																	? Array.from(part.text)
																			.slice(
																				0,
																				Math.floor(
																					(elapsed - sp.start) / CHAR_MS,
																				),
																			)
																			.join('')
																	: part.text;

																return (
																	<Streamdown
																		key={sp.start}
																		components={markdownComponents}
																		plugins={markdownPlugins}
																		controls={false}
																		mode={streaming ? 'streaming' : 'static'}
																		isAnimating={streaming}
																		animated={false}
																		parseIncompleteMarkdown={streaming}
																		className={convStyles['markdown']}
																	>
																		{text}
																	</Streamdown>
																);
															})}

															{elapsed >= scheduled.end && (
																<footer className={convStyles['messageFooter']}>
																	<Icon
																		src={demoIcons.copy}
																		alt=''
																	/>
																	<time>{scheduled.turn.time}</time>
																</footer>
															)}
														</article>
													)}
												</React.Fragment>
											),
									)}
								</div>
							</div>

							{!isAtBottom && (
								<button
									type='button'
									className={convStyles['latest']}
									onClick={() => void scrollToBottom({ animation: 'instant' })}
								>
									↓ 最新输出
								</button>
							)}
						</div>

						<div className={convStyles['composer']}>
							<p>{!complete ? '继续输入以排队后续修改' : '提出后续修改要求'}</p>
							<div>
								<span>
									<Icon
										src={demoIcons.plus}
										alt=''
									/>
									<Icon
										src={demoIcons.hand}
										alt=''
									/>
								</span>
								<span>
									deepseek-v4.1-flash
									<Icon
										src={demoIcons.chevron}
										alt=''
									/>
									<Icon
										src={demoIcons.brain}
										alt=''
									/>
									<span>高</span>
									<i>
										<Icon
											src={demoIcons.arrow}
											alt=''
										/>
									</i>
								</span>
							</div>
						</div>
					</div>

					<section
						className={convStyles['architecture']}
						aria-label={`${sol.projectLabel} 项目架构`}
					>
						<header>
							<span>
								<Icon
									src={demoIcons.gateway}
									alt=''
								/>
								架构
							</span>
							<span>监控</span>
							<span>日志</span>
							<span>设置</span>
							<Icon
								src={demoIcons.plus}
								alt=''
							/>
						</header>

						<div className={convStyles['canvas']}>
							{!primaryVisible ? (
								<p className={convStyles['emptyCanvas']}>准备部署 · 暂无服务</p>
							) : (
								<div className={extraStyles['serviceStack']}>
									<article className={convStyles['service']}>
										<header>
											<span
												className={convStyles['teableIcon']}
												style={{ background: sol.canvas.primary.color }}
											>
												{sol.canvas.primary.initial}
											</span>
											<div>
												<strong>{sol.canvas.primary.name}</strong>
												<p>{sol.canvas.primary.image}</p>
											</div>
										</header>
										<p
											className={convStyles['status']}
											data-pending={!primaryReady}
										>
											<i />
											{primaryReady ? '运行中 · 1/1 就绪' : '部署中'}
										</p>
										{primaryReady && sol.canvas.primary.url && (
											<footer>
												<Icon
													src={demoIcons.globe}
													alt=''
												/>
												<a href={DEMO_DOWNLOADS_HREF}>{sol.canvas.primary.url}</a>
											</footer>
										)}
									</article>

									{secondaryVisible && (
										<div className={extraStyles['serviceConnector']}>
											<article className={convStyles['service']}>
												<header>
													<span
														className={convStyles['teableIcon']}
														style={{ background: sol.canvas.secondary.color }}
													>
														{sol.canvas.secondary.initial}
													</span>
													<div>
														<strong>{sol.canvas.secondary.name}</strong>
														<p>{sol.canvas.secondary.image}</p>
													</div>
												</header>
												<p
													className={convStyles['status']}
													data-pending={!secondaryReady}
												>
													<i />
													{secondaryReady ? sol.canvas.secondary.readyText : '创建中'}
												</p>
												{secondaryReady && sol.key === 'dsh' && (
													<footer>
														<Icon
															src={demoIcons.globe}
															alt=''
														/>
														<a href={DEMO_DOWNLOADS_HREF}>{sol.domain}</a>
													</footer>
												)}
											</article>
										</div>
									)}
								</div>
							)}

							<span className={convStyles['addService']}>
								<Icon
									src={demoIcons.plus}
									alt=''
								/>
								添加服务
							</span>
						</div>
					</section>
				</div>
			)}

			{!reducedMotion && (
				<ReplayCursor
					elapsed={elapsed}
					stops={timeline.stops}
					surface={surface}
				/>
			)}
		</div>
	);
}

export interface DafeiyuDesktopDemoProps {
	activeSolution: DafeiyuSolutionKey;
	onSelectSolution: (solution: DafeiyuSolutionKey) => void;
}

export function DafeiyuDesktopDemo({ activeSolution, onSelectSolution }: DafeiyuDesktopDemoProps) {
	const [view, setView] = React.useState<DemoView>(activeSolution);
	const [replayKey, setReplayKey] = React.useState(0);
	const demoRef = React.useRef<HTMLElement>(null);
	const visible = useInView(demoRef, { amount: 0.25 });
	const id = React.useId();

	React.useEffect(() => {
		setView(activeSolution);
		setReplayKey((v) => v + 1);
	}, [activeSolution]);

	const isSolutionView = view === 'astrbot' || view === 'dsh' || view === 'maibot';

	return (
		<div
			id='tutorial'
			className={extraStyles['stage']}
		>
			<div className={extraStyles['switcherWrap']}>
				<div
					role='tablist'
					aria-label='选择大肥鱼部署方案'
					className={extraStyles['switcher']}
				>
					{SOLUTION_KEYS.map((key) => {
						const item = DAFEIYU_SOLUTIONS[key];
						const selected = key === activeSolution;
						return (
							<button
								key={key}
								type='button'
								role='tab'
								aria-selected={selected}
								onClick={() => {
									onSelectSolution(key);
									setView(key);
									setReplayKey((v) => v + 1);
								}}
								className={extraStyles['switcherBtn']}
							>
								<span
									aria-hidden='true'
									className={extraStyles['switcherDot']}
									style={{ background: item.color }}
								/>
								<span>{item.name}</span>
								<span className={extraStyles['switcherPrice']}>{item.monthlyBja}</span>
							</button>
						);
					})}
				</div>
			</div>

			<section
				className={demoStyles['demo']}
				ref={demoRef}
				aria-label='Sealos 大肥鱼部署演示'
			>
				<aside className={demoStyles['sidebar']}>
					<div
						className={demoStyles['windowBar']}
						aria-hidden='true'
					>
						<div className={demoStyles['trafficLights']}>
							<i />
							<i />
							<i />
						</div>
						<Icon
							src={demoIcons.sidebar}
							alt=''
						/>
					</div>

					<div className={demoStyles['brand']}>
						<Icon
							src={demoIcons.sealos}
							alt=''
						/>
						<strong>Sealos</strong>
					</div>

					<nav
						className={demoStyles['navigation']}
						aria-label='主导航'
					>
						{MENUS.map((menu) => (
							<button
								key={menu.id}
								type='button'
								id={`${id}-${menu.id}`}
								aria-pressed={view === menu.id}
								aria-controls={`${id}-panel`}
								onClick={() => {
									if (menu.id === 'task') {
										setView(activeSolution);
										setReplayKey((v) => v + 1);
									} else {
										setView(menu.id);
									}
								}}
							>
								<Icon
									src={menu.icon}
									alt=''
								/>
								<span>{menu.label}</span>
							</button>
						))}
					</nav>

					<div className={demoStyles['sidebarProjects']}>
						<p>项目</p>
						{SOLUTION_KEYS.map((key) => {
							const item = DAFEIYU_SOLUTIONS[key];
							const active = view === key;
							return (
								<div
									key={key}
									className={demoStyles['conversationEntry']}
								>
									<div className={demoStyles['projectName']}>
										<span
											className={demoStyles['initial']}
											style={{ background: item.color }}
										>
											{item.initial}
										</span>
										<span title={item.projectLabel}>{item.projectLabel}</span>
									</div>
									<button
										type='button'
										id={`${id}-${key}`}
										className={demoStyles['taskName']}
										aria-pressed={active}
										aria-controls={`${id}-panel`}
										title={item.taskTitle}
										onClick={() => {
											onSelectSolution(key);
											setView(key);
											setReplayKey((v) => v + 1);
										}}
									>
										<i />
										<span>{item.taskTitle}</span>
									</button>
								</div>
							);
						})}
					</div>

					<div className={demoStyles['account']}>
						<span>
							S<i />
						</span>
						sealos-user
					</div>
				</aside>

				<section
					key={`${view}-${replayKey}`}
					id={`${id}-panel`}
					aria-labelledby={`${id}-${view}`}
					// biome-ignore lint/a11y/noNoninteractiveTabindex: Keyboard users need focus to scroll the demo content.
					tabIndex={0}
					className={cn(demoStyles['panel'], isSolutionView && demoStyles['conversationPanel'])}
				>
					{isSolutionView && (
						<SolutionPlayback
							sol={DAFEIYU_SOLUTIONS[view]}
							visible={visible}
							onSwitchSolution={(nextKey) => {
								onSelectSolution(nextKey);
								setView(nextKey);
								setReplayKey((v) => v + 1);
							}}
						/>
					)}
					{view === 'projects' && (
						<DemoProjects
							onNewProject={() => {
								setView(activeSolution);
								setReplayKey((v) => v + 1);
							}}
						/>
					)}
					{view === 'storage' && <DemoStorage />}
					{view === 'gateway' && <DemoGateway />}
				</section>
			</section>
		</div>
	);
}
