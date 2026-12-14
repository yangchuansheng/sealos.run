'use client';

import {
	ArrowLeft,
	ArrowRight,
	ArrowUp,
	ChartLine,
	ChevronDown,
	ChevronLeft,
	ChevronRight,
	CircleCheck,
	Database,
	FileSearch,
	Folder,
	FolderOpen,
	Hammer,
	House,
	List,
	Network,
	PanelLeft,
	Plus,
	Rocket,
	Settings,
	ShieldCheck,
	SquareTerminal,
	X,
} from 'lucide-react';
import Image from 'next/image';
import React from 'react';
import {
	dockerLogo,
	methodDatabase,
	methodDocker,
	methodGithub,
	methodTemplate,
	postgresLogo,
	redisLogo,
} from '@/app/[locale]/(landing)/downloads/assets/hero';
import { lucide, Rail, ServiceNode } from '@/app/[locale]/(landing)/downloads/components/HeroDemo/HeroScene';
import '@/app/[locale]/(landing)/downloads/components/HeroDemo/hero-demo.css';
import SealosLogo from '@/assets/sealos.svg';
import { Icon } from '@/libs/components/ui/icon';
import type { HeroCameraFocus } from '@/libs/hero-camera/camera';
import { HeroCameraFocusReporter } from '@/libs/hero-camera/HeroCameraFocusReporter';
import { getHeroCameraFocusXFraction, getHeroCameraTarget } from '@/libs/hero-camera/story';
import type { Act } from '@/libs/stageshow/kit/act';
import { Field } from '@/libs/stageshow/kit/controls/Field';
import type { Layout } from '@/libs/stageshow/kit/looks';
import type { Rect } from '@/libs/stageshow/kit/measure';
import { Collapse } from '@/libs/stageshow/kit/motion/Collapse';
import { Connector } from '@/libs/stageshow/kit/motion/Connector';
import { Fly } from '@/libs/stageshow/kit/motion/Fly';
import { Roll } from '@/libs/stageshow/kit/motion/Roll';
import { Spinner } from '@/libs/stageshow/kit/parts/Spinner';
import { Stage } from '@/libs/stageshow/kit/stage';
import { Window } from '@/libs/stageshow/kit/window';
import './zeabur-hero-demo.css';

type ZeaburHeroSceneProps = { hostId: string; onCameraFocus?: (focus: HeroCameraFocus) => void };

const PROJECT = 'shop-prod';
const PROMPT = '把 Zeabur 的 shop-prod 迁到 Sealos';
const ADDRESS = 'shop-prod.sealos.run';
const REPLY = '迁移验收已通过，原 Zeabur 服务保持在线，核对无误后再切域名 CNAME：';
const REPLY_RUNS = Array.from(REPLY.matchAll(/[A-Za-z]+\s?|[一-鿿]{1,2}\s?|\S\s?/g), (match) => match[0]);
const STREAMED = REPLY_RUNS.length + 1;

const STEPS = [
	{ icon: FileSearch, label: '盘点拓扑', detail: 'Next.js · PG 16 · Redis 7' },
	{ icon: Database, label: '创建依赖', detail: '托管库 · 替换内网地址' },
	{ icon: Hammer, label: '重打镜像', detail: 'BuildKit → 私有镜像库' },
	{ icon: Rocket, label: '无损迁库', detail: '内网隧道导入 · 行数一致' },
	{ icon: CircleCheck, label: '验证上线', detail: '200 OK · 临时 HTTPS 就绪' },
] as const;

type S = {
	view: 'new' | 'session';
	tab: 'new' | 'session';
	tabOut: boolean;
	focus: boolean;
	draft: string;
	sent: boolean;
	fly: boolean;
	asked: boolean;
	steps: number;
	app: 0 | 1 | 2 | 3 | 4;
	pg: 0 | 1 | 2;
	redis: 0 | 1 | 2;
	wired: 0 | 1 | 2;
	done: boolean;
	streamed: number;
};

const initial: S = {
	view: 'new',
	tab: 'new',
	tabOut: false,
	focus: false,
	draft: '',
	sent: false,
	fly: false,
	asked: false,
	steps: 0,
	app: 0,
	pg: 0,
	redis: 0,
	wired: 0,
	done: false,
	streamed: 0,
};

const poster: S = {
	view: 'session',
	tab: 'session',
	tabOut: false,
	focus: false,
	draft: '',
	sent: true,
	fly: false,
	asked: true,
	steps: STEPS.length,
	app: 4,
	pg: 2,
	redis: 2,
	wired: 2,
	done: true,
	streamed: STREAMED,
};

const REST = { wide: { x: 880, y: 620 }, compact: { x: 286, y: 288 } };

function composerOnScreen(hostId: string) {
	const host = document.querySelector(`[data-hero-host="${CSS.escape(hostId)}"]`);
	const draft = host?.querySelector('[data-target="draft"]');
	if (!draft || !host) return false;
	const box = draft.getBoundingClientRect();
	const hostBox = host.getBoundingClientRect();
	const mobile = window.matchMedia('(width < 640px)').matches;
	const x = box.left + box.width * (mobile ? 0.2 : 0.42);
	const y = box.top + box.height * 0.5;
	return (
		x >= hostBox.left &&
		x <= hostBox.right &&
		x >= 0 &&
		x <= window.innerWidth &&
		y >= hostBox.top &&
		y <= hostBox.bottom &&
		y >= 0 &&
		y <= window.innerHeight
	);
}

function createScript(hostId: string) {
	return async function script(a: Act<S>) {
		const compact = a.layout === 'compact';
		await a.wait(700);
		while (!composerOnScreen(hostId)) await a.wait(240);

		a.mark('type');
		const draftClickX = window.matchMedia('(width < 640px)').matches ? 0.2 : 0.42;
		await a.click({ at: 'draft', x: draftClickX, y: 0.5 });
		await a.set({ focus: true });
		await a.wait(260);
		await a.type('draft', PROMPT, { interval: 72 });
		await a.wait(420);

		a.mark('send');
		await a.click('send');
		await a.set({ view: 'session', tab: 'session', sent: true, fly: !compact, focus: false, app: 1 });
		void a.move({ at: 'park', x: 0.5, y: 0.5 });
		await a.wait(compact ? 420 : 780);
		await a.set({ asked: true, fly: false });
		await a.snap({ draft: '' }, 'new');

		a.mark('work');
		await a.set({ steps: 1 });
		await a.wait(700);
		await a.set({ steps: 2, pg: 1 });
		await a.wait(240);
		await a.set({ redis: 1 });
		await a.wait(420);
		await a.set({ wired: 1 });
		await a.wait(200);
		await a.set({ wired: 2 });
		await a.wait(700);
		await a.set({ steps: 3, app: 2 });
		await a.wait(860);
		await a.set({ pg: 2 });
		await a.wait(180);
		await a.set({ redis: 2 });
		await a.wait(420);
		await a.set({ steps: 4, app: 3 });
		await a.wait(800);
		await a.set({ steps: 5 });
		await a.wait(560);

		a.mark('live');
		await a.set({ app: 4 });
		await a.wait(320);
		await a.set({ done: true, streamed: 1 });
		for (let i = 2; i <= STREAMED; i++) {
			a.put({ streamed: i });
			await a.wait(38);
		}
		await a.move({ at: 'address', x: 0.8, y: 0.5 });
		await a.wait(2600);

		a.mark('reset');
		await a.click({ at: 'close', x: 0.5, y: 0.5 });
		await a.set({ tabOut: true, view: 'new' });
		await a.wait(300);
		await a.snap({ ...initial, tabOut: true });
		await a.set({ tabOut: false });
		await a.move(REST);
		await a.wait(300);
	};
}

const METHODS = [
	{ label: '本地文件夹', glyph: <FolderOpen {...lucide} /> },
	{ label: '代码仓库', glyph: <Icon src={methodGithub} /> },
	{ label: '模板', glyph: <Icon src={methodTemplate} /> },
	{ label: '数据库', glyph: <Icon src={methodDatabase} /> },
	{ label: 'Docker 镜像', glyph: <Icon src={methodDocker} /> },
	{ label: '智能体沙箱', glyph: <SquareTerminal {...lucide} /> },
];

const APP_STATUS = ['盘点中', '盘点中', '重打镜像中', '启动中', '运行中'] as const;

const WIRES = {
	wide: [
		{ from: { x: 282, y: 289.5 }, to: { x: 359, y: 227 } },
		{ from: { x: 282, y: 289.5 }, to: { x: 359, y: 352 } },
	],
	compact: [
		{ from: { x: 83, y: 135 }, to: { x: 83, y: 158 } },
		{ from: { x: 235, y: 135 }, to: { x: 235, y: 158 } },
	],
} as const;

function TitleBar({ s, compact }: { s: S; compact: boolean }) {
	const session = s.tab === 'session';
	return (
		<div className='shd-titlebar'>
			{!compact && (
				<span className='shd-titlebar__nav'>
					<PanelLeft {...lucide} />
					<ArrowLeft {...lucide} />
					<ArrowRight
						{...lucide}
						className='shd-dim'
					/>
				</span>
			)}
			<span
				className='shd-tab'
				data-out={s.tabOut || undefined}
			>
				<span
					className='shd-tab__mark'
					data-session={session || undefined}
				>
					<House
						{...lucide}
						size={14}
					/>
					<i data-done={s.done || undefined} />
				</span>
				<Roll variant='fade'>{session ? `迁移 ${PROJECT}` : '新建任务'}</Roll>
				<span
					className='shd-tab__close'
					data-target='close'
				>
					<X
						{...lucide}
						size={13}
					/>
				</span>
			</span>
			<Plus
				{...lucide}
				className='shd-titlebar__add'
			/>
		</div>
	);
}

function NewTask({ s, compact }: { s: S; compact: boolean }) {
	return (
		<div className='shd-new'>
			<div className='shd-new__title'>
				<Image
					src={SealosLogo}
					alt=''
					width={26}
					height={26}
				/>
				部署新的应用
			</div>
			<div className='shd-new__hint'>粘贴迁移指令，或直接描述你的部署需求。</div>
			<div
				className='shd-composer'
				data-focus={s.focus || undefined}
				data-sent={s.sent || undefined}
			>
				<Field
					className='shd-composer__draft'
					value={s.draft}
					placeholder='粘贴 Zeabur 迁移 Prompt…'
					focused={s.focus}
					box={{ 'data-target': 'draft' }}
				/>
				<div className='shd-composer__tools'>
					<span className='shd-tool shd-tool--icon'>
						<Plus {...lucide} />
					</span>
					<span className='shd-tool'>
						<Folder {...lucide} />
						{PROJECT}
						<ChevronDown
							{...lucide}
							size={13}
						/>
					</span>
					{!compact && (
						<span className='shd-tool'>
							<ShieldCheck {...lucide} />
							变更前确认
							<ChevronDown
								{...lucide}
								size={13}
							/>
						</span>
					)}
					<span className='shd-composer__gap' />
					{!compact && (
						<span className='shd-tool shd-tool--model'>
							deepseek-v4.1-flash
							<ChevronDown
								{...lucide}
								size={13}
							/>
						</span>
					)}
					<span
						className='shd-send'
						data-target='send'
						data-ready={s.draft.length > 0 || undefined}
					>
						<ArrowUp
							{...lucide}
							strokeWidth={2}
						/>
					</span>
				</div>
			</div>
			<div className='shd-methods'>
				{(compact ? METHODS.slice(0, 3) : METHODS).map((method) => (
					<span
						key={method.label}
						className='shd-method'
					>
						{method.glyph}
						{method.label}
					</span>
				))}
			</div>
		</div>
	);
}

function Working({ s, compact }: { s: S; compact: boolean }) {
	const step = STEPS[Math.min(s.steps, STEPS.length) - 1];
	const label = s.done ? '已处理' : compact && step ? step.label : '正在迁移';
	return (
		<>
			<Roll align={compact ? 'end' : 'start'}>{label}</Roll>
			<span
				className='shd-worked__mark'
				data-done={s.done || undefined}
			>
				<Spinner size={14} />
				<ChevronRight
					{...lucide}
					size={14}
				/>
			</span>
		</>
	);
}

function Thread({ s }: { s: S }) {
	return (
		<div
			className='shd-chat'
			data-target='conversation'
		>
			<div className='shd-pane-head'>
				<span className='shd-chat__title'>迁移 {PROJECT}</span>
				<ChevronDown
					{...lucide}
					size={14}
				/>
				<span className='shd-composer__gap' />
				<ChevronLeft {...lucide} />
			</div>
			<div className='shd-thread'>
				<div className='shd-ask'>
					<span
						className='shd-bubble'
						data-target='ask'
						data-on={s.asked || undefined}
					>
						{PROMPT}
					</span>
				</div>
				<Collapse open={s.sent}>
					<div className='shd-worked'>
						<Working
							s={s}
							compact={false}
						/>
					</div>
				</Collapse>
				{STEPS.map((item, index) => (
					<Collapse
						key={item.label}
						open={s.steps > index}
					>
						<div className='shd-step'>
							<item.icon {...lucide} />
							<span className='shd-step__label'>{item.label}</span>
							<span className='shd-step__detail'>{item.detail}</span>
						</div>
					</Collapse>
				))}
				<Collapse open={s.streamed > 0}>
					<div className='shd-reply'>
						{REPLY_RUNS.map((run, index) => (
							<span
								// biome-ignore lint/suspicious/noArrayIndexKey: runs of one fixed sentence, never reordered.
								key={index}
								className='shd-run'
								data-on={s.streamed > index || undefined}
							>
								{run}
							</span>
						))}
						<span
							className='shd-run shd-reply__link'
							data-on={s.streamed > REPLY_RUNS.length || undefined}
						>
							https://{ADDRESS}
						</span>
					</div>
				</Collapse>
			</div>
			<div className='shd-composer shd-follow'>
				<div className='shd-follow__hint'>提出后续修改要求，如「开启每日备份」</div>
				<div className='shd-composer__tools'>
					<span className='shd-tool shd-tool--icon'>
						<Plus {...lucide} />
					</span>
					<span className='shd-tool'>
						<ShieldCheck {...lucide} />
						变更前确认
						<ChevronDown
							{...lucide}
							size={13}
						/>
					</span>
					<span className='shd-composer__gap' />
					<span className='shd-send'>
						<ArrowUp
							{...lucide}
							strokeWidth={2}
						/>
					</span>
				</div>
			</div>
		</div>
	);
}

function Canvas({ s, compact }: { s: S; compact: boolean }) {
	const wires = compact ? WIRES.compact : WIRES.wide;
	return (
		<div className='shd-arch'>
			{compact ? (
				<div className='shd-pane-head shd-arch__head'>
					<span className='shd-chat__title'>迁移 {PROJECT}</span>
					<span className='shd-composer__gap' />
					<Working
						s={s}
						compact
					/>
				</div>
			) : (
				<div className='shd-pane-head shd-arch__head'>
					<span className='shd-view-tab'>
						<Network {...lucide} />
						架构
					</span>
					<ChartLine {...lucide} />
					<List {...lucide} />
					<Settings {...lucide} />
					<i className='shd-arch__rule' />
					<Plus {...lucide} />
				</div>
			)}
			<div className='shd-canvas'>
				<ServiceNode
					className='shd-node--app'
					target='app'
					name='shop-web'
					source='私有镜像 · linux/amd64'
					logo={<Icon src={dockerLogo} />}
					on={s.app > 0}
					tone={s.app === 4 ? 'ok' : 'busy'}
					status={APP_STATUS[s.app]}
					address={ADDRESS}
					live={s.app === 4}
				/>
				<ServiceNode
					className='shd-node--pg'
					target='pg'
					name={compact ? 'shop-pg' : 'shop-postgres'}
					source='PostgreSQL 16 · 每日备份'
					logo={<Icon src={postgresLogo} />}
					on={s.pg > 0}
					tone={s.pg === 2 ? 'ok' : 'busy'}
					status={
						compact ? (s.pg === 2 ? '已核验' : '建库中') : s.pg === 2 ? '运行中 · 数据已核验' : '创建托管库'
					}
				/>
				<ServiceNode
					className='shd-node--redis'
					target='redis'
					name={compact ? 'redis' : 'shop-redis'}
					source='Redis 7 · 内网直连 ¥0'
					logo={<Icon src={redisLogo} />}
					on={s.redis > 0}
					tone={s.redis === 2 ? 'ok' : 'busy'}
					status={compact ? (s.redis === 2 ? '运行中' : '创建中') : s.redis === 2 ? '运行中' : '创建缓存中'}
				/>
				{!compact && (
					<span className='shd-add'>
						<Plus {...lucide} />
						添加服务
					</span>
				)}
				<div className='shd-wires'>
					{wires.map((wire, index) => (
						<Connector
							key={`${wire.to.x}-${wire.to.y}`}
							className='shd-wire'
							from={wire.from}
							to={wire.to}
							route={compact ? 'straight' : 'curve'}
							show={s.wired > index}
							arrow
						/>
					))}
				</div>
			</div>
		</div>
	);
}

function SentLine({ rect, go }: { rect: (name: string) => Rect; go: boolean }) {
	const draft = rect('draft');
	const ask = rect('ask');
	const takeoff = { x: draft.x + 11 - 16, y: draft.y + 12 - 20, width: ask.width, height: ask.height };
	return (
		<Fly
			from={takeoff}
			to={ask}
			go={go}
			duration={720}
		>
			<span className='shd-bubble shd-bubble--fly'>{PROMPT}</span>
		</Fly>
	);
}

function Scene({
	s,
	rect,
	layout,
	onCameraFocus,
}: {
	s: S;
	rect: (name: string) => Rect;
	layout: Layout;
	onCameraFocus?: ZeaburHeroSceneProps['onCameraFocus'];
}) {
	const compact = layout === 'compact';
	return (
		<>
			<HeroCameraFocusReporter
				target={getHeroCameraTarget(s)}
				xFraction={getHeroCameraFocusXFraction(getHeroCameraTarget(s))}
				measure={rect}
				onCameraFocus={onCameraFocus}
			/>
			<Window
				className='shd-window'
				lead={
					<TitleBar
						s={s}
						compact={compact}
					/>
				}
				body={{ className: 'shd-body', 'data-crop': true }}
			>
				{!compact && <Rail />}
				<div className='shd-page'>
					<div
						className='shd-view'
						data-target='new'
						data-show={s.view === 'new' || undefined}
					>
						<NewTask
							s={s}
							compact={compact}
						/>
					</div>
					<div
						className='shd-view shd-session'
						data-target='session'
						data-show={s.view === 'session' || undefined}
					>
						{!compact && <Thread s={s} />}
						<Canvas
							s={s}
							compact={compact}
						/>
						<span
							className='shd-park'
							data-target='park'
						/>
					</div>
				</div>
			</Window>
			{!compact && (
				<SentLine
					rect={rect}
					go={s.fly}
				/>
			)}
		</>
	);
}

export function ZeaburHeroScene({ hostId, onCameraFocus }: ZeaburHeroSceneProps) {
	const runScript = React.useMemo(() => createScript(hostId), [hostId]);

	return (
		<Stage
			className='shd'
			width={1180}
			height={768}
			compact={{ below: 600, width: 358, height: 364 }}
			fill
			unframed
			fidelity='realistic'
			accent='#0a84ff'
			initial={initial}
			poster={poster}
			script={runScript}
			cursor={{ at: REST }}
		>
			{(s, rect, layout) => (
				<Scene
					s={s}
					rect={rect}
					layout={layout}
					onCameraFocus={onCameraFocus}
				/>
			)}
		</Stage>
	);
}
