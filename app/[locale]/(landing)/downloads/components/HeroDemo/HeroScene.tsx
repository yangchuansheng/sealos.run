'use client';

import {
	ArrowLeft,
	ArrowRight,
	ArrowUp,
	ArrowUpRight,
	Bell,
	Blocks,
	ChartLine,
	ChevronDown,
	ChevronLeft,
	ChevronRight,
	CircleCheck,
	Database,
	FileSearch,
	Folder,
	FolderOpen,
	Globe,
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
	Store,
	Waypoints,
	X,
} from 'lucide-react';
import Image from 'next/image';
import React from 'react';
import SealosLogo from '@/assets/sealos.svg';
import { Icon } from '@/libs/components/ui/icon';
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
import {
	dockerLogo,
	methodDatabase,
	methodDocker,
	methodGithub,
	methodTemplate,
	postgresLogo,
	redisLogo,
} from '../../assets/hero';
import './hero-demo.css';
import { getHeroCameraFocusPoint, getHeroCameraTarget, type HeroCameraTarget } from './hero-camera';

export type HeroCameraFocus = { target: HeroCameraTarget; x: number; y: number };
type HeroSceneProps = { onCameraFocus?: (focus: HeroCameraFocus) => void };

// The Sealos desktop app deploying a local project from one sentence. One loop:
// the request is typed on the New task page and sent; the typed line flies out
// of the composer and lands as the message while the page becomes the session
// (conversation beside the Architecture canvas); the Agent's steps arrive
// while the app, PostgreSQL and Redis land on the canvas and are wired up;
// everything turns Running, the Agent answers with the public address and the
// pointer goes to it. Closing the tab opens a fresh New task tab, which is the
// loop's reset.
//
// Chrome, tokens, icons (lucide) and service logos are the app's own, read
// from sealox/packages/ui. The session's composer and the canvas' "Add
// service" pill sit below the crop, so they are left out rather than sliced.

const PROJECT = 'shop';
const PROMPT = '把这个项目部署上线';
const ADDRESS = 'shop-kzxp.sealos.run';
const REPLY = '部署完成，应用和依赖均已运行，可以访问了：';
// The reply streams in short runs with every run already in its final place.
const REPLY_RUNS = REPLY.match(/[A-Za-z]+\s?|[一-鿿]{1,2}\s?|\S\s?/g) ?? [REPLY];
const STREAMED = REPLY_RUNS.length + 1;

const STEPS = [
	{ icon: FileSearch, label: '分析代码', detail: 'Next.js · Prisma' },
	{ icon: Database, label: '创建依赖', detail: 'PostgreSQL · Redis' },
	{ icon: Hammer, label: '构建镜像', detail: `${PROJECT}:1127` },
	{ icon: Rocket, label: '部署应用', detail: '1 核 · 2 GiB' },
	{ icon: CircleCheck, label: '验证访问', detail: '200 OK' },
] as const;

type S = {
	view: 'new' | 'session';
	/** What the tab is titled; it follows the view, except while the closed tab is out of sight. */
	tab: 'new' | 'session';
	tabOut: boolean;
	focus: boolean;
	draft: string;
	/** The request has left the composer: in flight, then landed as the message. */
	sent: boolean;
	fly: boolean;
	asked: boolean;
	steps: number;
	/** 0 not there yet, 1 queued, 2 building, 3 starting, 4 running */
	app: 0 | 1 | 2 | 3 | 4;
	/** 0 not there yet, 1 creating, 2 running */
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

// Where the pointer rests between loops, in stage pixels: empty page under the chips, right of center.
const REST = { wide: { x: 880, y: 620 }, compact: { x: 286, y: 288 } };

/** True once the draft's scripted click point is inside the visible demo viewport. */
function composerOnScreen() {
	const draft = document.querySelector('.shd-host [data-target="draft"]');
	const host = document.querySelector('.shd-host');
	if (!draft || !host) return false;
	const box = draft.getBoundingClientRect();
	const hostBox = host.getBoundingClientRect();
	const mobile = window.matchMedia('(max-width: 639px)').matches;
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

async function script(a: Act<S>) {
	const compact = a.layout === 'compact';
	await a.wait(700);
	while (!composerOnScreen()) await a.wait(240);

	// 1. The request, typed where a task starts
	a.mark('type');
	const draftClickX = window.matchMedia('(max-width: 639px)').matches ? 0.2 : 0.42;
	await a.click({ at: 'draft', x: draftClickX, y: 0.5 });
	await a.set({ focus: true });
	await a.wait(260);
	await a.type('draft', PROMPT, { interval: 95 });
	await a.wait(420);

	// 2. Send: the typed line lands as the message while the page becomes the
	// session, and the app's Service is on the canvas from the first frame
	a.mark('send');
	await a.click('send');
	await a.set({ view: 'session', tab: 'session', sent: true, fly: !compact, focus: false, app: 1 });
	void a.move({ at: 'park', x: 0.5, y: 0.5 });
	await a.wait(compact ? 420 : 780);
	await a.set({ asked: true, fly: false });
	await a.snap({ draft: '' }, 'new');

	// 3. The Agent works; the canvas fills as each step lands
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

	// 4. Live: the app is Running on its address, the Agent says so, and the
	// pointer goes to the address
	a.mark('live');
	await a.set({ app: 4 });
	await a.wait(320);
	await a.set({ done: true, streamed: 1 });
	for (let i = 2; i <= STREAMED; i++) {
		a.put({ streamed: i });
		await a.wait(42);
	}
	await a.move({ at: 'address', x: 0.8, y: 0.5 });
	await a.wait(2300);

	// 5. Closing the tab: it goes, and a fresh New task tab opens in its place
	a.mark('reset');
	await a.click({ at: 'close', x: 0.5, y: 0.5 });
	await a.set({ tabOut: true, view: 'new' });
	await a.wait(300);
	await a.snap({ ...initial, tabOut: true });
	await a.set({ tabOut: false });
	await a.move(REST);
	await a.wait(300);
}

export const lucide = { size: 16, strokeWidth: 1.6, 'aria-hidden': true } as const;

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
				<Roll variant='fade'>{session ? `部署 ${PROJECT}` : '新建任务'}</Roll>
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

export function Rail() {
	const nav = [House, Blocks, Bell, Store, Folder, Waypoints];
	return (
		<div className='shd-rail'>
			{nav.map((Glyph, index) => (
				<span
					key={Glyph.displayName}
					className='shd-rail__item'
					data-active={index === 0 || undefined}
				>
					<Glyph
						{...lucide}
						size={18}
					/>
				</span>
			))}
			<span className='shd-rail__gap' />
			<span className='shd-rail__item'>
				<Settings
					{...lucide}
					size={18}
				/>
			</span>
			<span className='shd-rail__me'>S</span>
		</div>
	);
}

const METHODS = [
	{ label: '本地文件夹', glyph: <FolderOpen {...lucide} /> },
	{ label: '代码仓库', glyph: <Icon src={methodGithub} /> },
	{ label: '模板', glyph: <Icon src={methodTemplate} /> },
	{ label: '数据库', glyph: <Icon src={methodDatabase} /> },
	{ label: 'Docker 镜像', glyph: <Icon src={methodDocker} /> },
	{ label: '智能体沙箱', glyph: <SquareTerminal {...lucide} /> },
];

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
			<div className='shd-new__hint'>描述你的想法，或选择下面的创建方式。</div>
			<div
				className='shd-composer'
				data-focus={s.focus || undefined}
				data-sent={s.sent || undefined}
			>
				<Field
					className='shd-composer__draft'
					value={s.draft}
					placeholder='描述你想部署的应用…'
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
							自动确认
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
	// The phone column has no room for the step list: the step in hand is the status line.
	const step = STEPS[Math.min(s.steps, STEPS.length) - 1];
	const label = s.done ? '已处理' : compact && step ? step.label : '正在处理';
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
				<span className='shd-chat__title'>部署 {PROJECT}</span>
				<ChevronDown
					{...lucide}
					size={14}
				/>
				<span className='shd-composer__gap' />
				<ChevronLeft {...lucide} />
			</div>
			<div className='shd-thread'>
				{/* The message's place is there from the start, so the typed line has somewhere to land. */}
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
				<div className='shd-follow__hint'>提出后续修改要求</div>
				<div className='shd-composer__tools'>
					<span className='shd-tool shd-tool--icon'>
						<Plus {...lucide} />
					</span>
					<span className='shd-tool'>
						<ShieldCheck {...lucide} />
						自动确认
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

const APP_STATUS = ['准备中', '准备中', '构建中', '启动中', '运行中'] as const;

export type NodeProps = {
	name: string;
	source: string;
	logo: React.ReactNode;
	on: boolean;
	tone: 'busy' | 'ok';
	status: string;
	address?: string;
	live?: boolean;
	target?: string;
	className: string;
};

export function ServiceNode({ name, source, logo, on, tone, status, address, live, target, className }: NodeProps) {
	return (
		<div
			className={`shd-node ${className}`}
			data-target={target}
			data-on={on || undefined}
		>
			<div className='shd-node__main'>
				<span className='shd-node__logo'>{logo}</span>
				<div className='shd-node__name'>{name}</div>
				<div className='shd-node__source'>{source}</div>
				<span className='shd-node__slot'>
					<i
						className='shd-dot'
						data-tone={tone}
					/>
				</span>
				<div className='shd-node__status'>
					<Roll>{status}</Roll>
				</div>
			</div>
			{address && (
				<div
					className='shd-node__address'
					data-target='address'
					data-cursor='pointer'
					data-live={live || undefined}
				>
					<span className='shd-node__slot'>
						<Globe {...lucide} />
					</span>
					<span className='shd-node__host'>{address}</span>
					<ArrowUpRight
						{...lucide}
						size={14}
						className='shd-node__open'
					/>
				</div>
			)}
		</div>
	);
}

// Where the wires leave and land, in the canvas' own pixels (the nodes are
// placed by the same numbers in hero-demo.css).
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

function Canvas({ s, compact }: { s: S; compact: boolean }) {
	const wires = compact ? WIRES.compact : WIRES.wide;
	return (
		<div className='shd-arch'>
			{compact ? (
				<div className='shd-pane-head shd-arch__head'>
					<span className='shd-chat__title'>部署 {PROJECT}</span>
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
					name={PROJECT}
					source={`${PROJECT}:1127`}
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
					name={`${PROJECT}-pg`}
					source='postgresql'
					logo={<Icon src={postgresLogo} />}
					on={s.pg > 0}
					tone={s.pg === 2 ? 'ok' : 'busy'}
					status={s.pg === 2 ? '运行中' : '创建中'}
				/>
				<ServiceNode
					className='shd-node--redis'
					target='redis'
					name={`${PROJECT}-redis`}
					source='redis'
					logo={<Icon src={redisLogo} />}
					on={s.redis > 0}
					tone={s.redis === 2 ? 'ok' : 'busy'}
					status={s.redis === 2 ? '运行中' : '创建中'}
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

// The typed line on its way from the composer to the thread. The flyer is the
// message bubble itself, drawn where the typed line sits: the draft's text
// starts 11px into its 24px box, the bubble's own text 16px and 9px in.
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

function CameraFocus({
	s,
	measure,
	onCameraFocus,
}: {
	s: S;
	measure: (name: string) => Rect;
	onCameraFocus?: HeroSceneProps['onCameraFocus'];
}) {
	React.useLayoutEffect(() => {
		if (!onCameraFocus) return;
		const target = getHeroCameraTarget(s);
		const rect = measure(target);
		if (!rect.width || !rect.height) return;
		onCameraFocus({ target, ...getHeroCameraFocusPoint(rect, target) });
	});
	return null;
}

function Scene({
	s,
	rect,
	layout,
	onCameraFocus,
}: HeroSceneProps & { s: S; rect: (name: string) => Rect; layout: Layout }) {
	const compact = layout === 'compact';
	return (
		<>
			<CameraFocus
				s={s}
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

export function HeroScene({ onCameraFocus }: HeroSceneProps = {}) {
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
			script={script}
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
