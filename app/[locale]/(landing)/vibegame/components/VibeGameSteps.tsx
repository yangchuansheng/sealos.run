'use client';

import { Sparkles, Trophy } from 'lucide-react';
import { useInView } from 'motion/react';
import React from 'react';
import { ChevronDownIcon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { DeploymentScene } from '../../showcase/components/ParticipationScenes';
import css from '../../showcase/components/ParticipationSteps.module.css';
import { vibegameLinks } from '../utils/vibegame.config';

function PromptGameScene() {
	return (
		<div className='flex h-full flex-col justify-center gap-2.5'>
			<div className='rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs text-zinc-700'>
				<div className='mb-1 flex items-center gap-1.5 font-medium text-[#005bff]'>
					<Sparkles className='size-3.5' />
					<span>任意 AI 工具生成网页游戏</span>
				</div>
				<p className='text-zinc-500'>“做一个支持键鼠操作的单键星轨擦弹游戏，要有连击音效和排行榜”</p>
			</div>
			<div className='flex flex-wrap gap-1.5'>
				{['DeepSeek', 'Claude', 'Cursor', 'TRAE', 'Godot', 'Three.js'].map((tool) => (
					<span
						key={tool}
						className='rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-600'
					>
						{tool}
					</span>
				))}
			</div>
		</div>
	);
}

function RewardPlayScene() {
	return (
		<div className='flex h-full flex-col justify-center gap-2'>
			<div className='flex items-center justify-between rounded-xl border border-blue-100 bg-[#edf3ff] px-3.5 py-2.5'>
				<div>
					<p className='text-xs font-semibold text-zinc-900'>零成本参赛算力补贴</p>
					<p className='mt-0.5 text-[11px] text-zinc-500'>首次实名 ¥10 + 有效过审 ¥10</p>
				</div>
				<span className='text-lg font-bold text-[#005bff] tabular-nums'>¥20</span>
			</div>
			<div className='grid grid-cols-2 gap-2'>
				<div className='rounded-xl border border-zinc-200 bg-white px-3 py-2'>
					<div className='flex items-center gap-1 text-[11px] text-zinc-500'>
						<Trophy className='size-3 text-amber-500' />
						<span>人气试玩榜</span>
					</div>
					<p className='mt-1 text-sm font-semibold text-zinc-900'>现金大奖 · 金额待公布</p>
				</div>
				<div className='rounded-xl border border-zinc-200 bg-white px-3 py-2'>
					<div className='text-[11px] text-zinc-500'>官方创意评审奖</div>
					<p className='mt-1 text-sm font-semibold text-zinc-900'>现金大奖 + B站露脸</p>
				</div>
			</div>
		</div>
	);
}

const steps = [
	{
		title: '用任意 AI 做出网页小游戏',
		description: '零代码也能参加，DeepSeek、Claude、Cursor、TRAE 等工具均可。',
		render: () => <PromptGameScene />,
	},
	{
		title: '交给 Sealos 一句话部署上线',
		description: '拿到公网 HTTPS 试玩链接，好友点开 3 秒就能直接玩。',
		render: (active: boolean) => <DeploymentScene active={active} />,
	},
	{
		title: '提交作品进广场，赢补贴与大奖',
		description: '有效过审即领 ¥20 算力补贴，冲人气榜与创意奖赢现金大奖。',
		render: () => <RewardPlayScene />,
	},
];

export function VibeGameSteps() {
	const [playback, setPlayback] = React.useState({ step: 1, replay: 0 });
	const [manuallyPaused, setManuallyPaused] = React.useState(false);
	const [pageVisible, setPageVisible] = React.useState(true);
	const [reducedMotion, setReducedMotion] = React.useState(true);
	const root = React.useRef<HTMLDivElement>(null);
	const visible = useInView(root, { amount: 0.35 });
	const id = 'vibegame-participation';
	const suspended = !visible || !pageVisible || reducedMotion;
	const paused = manuallyPaused || suspended;

	React.useEffect(() => {
		const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
		const updateVisibility = () => setPageVisible(document.visibilityState === 'visible');
		const updateMotion = () => setReducedMotion(preference.matches);
		updateVisibility();
		updateMotion();
		document.addEventListener('visibilitychange', updateVisibility);
		preference.addEventListener('change', updateMotion);
		return () => {
			document.removeEventListener('visibilitychange', updateVisibility);
			preference.removeEventListener('change', updateMotion);
		};
	}, []);

	const select = (step: number) => setPlayback((previous) => ({ step, replay: previous.replay + 1 }));

	return (
		<div
			ref={root}
			className={css['wrapper']}
			data-paused={paused}
			data-suspended={suspended}
		>
			<ol
				id={`${id}-steps`}
				className={css['steps']}
				aria-label='参赛三个步骤'
			>
				{steps.map((step, index) => {
					const active = playback.step === index;
					return (
						<li
							key={step.title}
							className={css['step']}
							data-active={active}
						>
							<div className={css['line']}>
								<button
									type='button'
									id={`${id}-step-${index}`}
									className={css['trigger']}
									aria-expanded={active}
									aria-controls={`${id}-scene-${index}`}
									onClick={() => select(index)}
								>
									<span className={css['number']}>0{index + 1}</span>
									<span className={css['copy']}>
										<span className={css['title']}>{step.title}</span>
										<span className={css['description']}>{step.description}</span>
									</span>
								</button>
								{index === 1 ? (
									<Link
										href={vibegameLinks.download}
										className={css['action']}
									>
										下载桌面端
									</Link>
								) : (
									<Icon
										src={ChevronDownIcon}
										className={css['chevron']}
										aria-hidden='true'
									/>
								)}
							</div>
							<section
								id={`${id}-scene-${index}`}
								className={css['panel']}
								aria-labelledby={`${id}-step-${index}`}
								aria-hidden={!active}
								inert={!active}
							>
								<div className={css['panelClip']}>
									<div
										key={active ? playback.replay : 'idle'}
										className={css['stage']}
										aria-hidden='true'
									>
										{step.render(active)}
									</div>
								</div>
							</section>
							<div
								className={css['progress']}
								aria-hidden='true'
							>
								<span
									key={playback.replay}
									onAnimationEnd={() => {
										if (active) {
											setPlayback((previous) => ({
												step: (previous.step + 1) % steps.length,
												replay: previous.replay + 1,
											}));
										}
									}}
								/>
							</div>
						</li>
					);
				})}
			</ol>
			<div className={css['playback']}>
				<button
					type='button'
					aria-label={manuallyPaused ? '继续自动播放步骤' : '暂停自动播放步骤'}
					aria-controls={`${id}-steps`}
					onClick={() => setManuallyPaused((previous) => !previous)}
				>
					<span aria-hidden='true'>{manuallyPaused ? '▶' : 'Ⅱ'}</span>
				</button>
			</div>
		</div>
	);
}
