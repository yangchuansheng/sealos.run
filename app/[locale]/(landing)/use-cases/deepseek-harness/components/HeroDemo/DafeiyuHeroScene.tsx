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
	Folder,
	FolderOpen,
	House,
	KeyRound,
	List,
	Lock,
	Network,
	PanelLeft,
	Play,
	Plus,
	RotateCw,
	Settings,
	ShieldCheck,
	SquareTerminal,
	Terminal,
	Waypoints,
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
} from '@/app/[locale]/(landing)/downloads/assets/hero';
import { lucide, Rail, ServiceNode } from '@/app/[locale]/(landing)/downloads/components/HeroDemo/HeroScene';
import SealosLogo from '@/assets/sealos.svg';
import { Icon } from '@/libs/components/ui/icon';
import type { HeroCameraFocus } from '@/libs/hero-camera/camera';
import { HeroCameraFocusReporter } from '@/libs/hero-camera/HeroCameraFocusReporter';
import type { Act } from '@/libs/stageshow/kit/act';
import { Button } from '@/libs/stageshow/kit/controls/Button';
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
import { deepseekHarnessLogo, hermesAgentLogo, openclawLogo } from '../../assets';
import { getDafeiyuCameraFocusXFraction, getDafeiyuCameraTarget } from './dafeiyu-camera';
import './dafeiyu-hero-demo.css';

type DafeiyuHeroSceneProps = { hostId: string; onCameraFocus?: (focus: HeroCameraFocus) => void };

// The Sealos desktop app giving a 大肥鱼 its home as an Agent sandbox. One loop:
// on the New task page the pointer opens 智能体沙箱; its card rises in with the
// presets, the pointer picks DeepSeek Harness (the name follows, and the model
// key turns to 自动配置 with no pick) and presses 创建沙箱. The card leaves as the
// request, which lands as the message while the page becomes the session; the
// Agent's steps arrive, the sandbox and the AI Gateway key made for it land on
// the canvas and are wired up, the sandbox turns Running and the Agent answers
// with its address. The pointer clicks the link: the side pane opens its
// browser tab on the DeepSeek Harness workbench, which holds. Closing the tab
// opens a fresh New task tab, which is the loop's reset.
//
// The flow, the card, the request and the canvas cards are the app's own
// (sealox/packages/ui/src/sealos-service: SealosSandboxCreateForm,
// SealosRequestCard, SealosProjectCanvasNodes). Two beats run ahead of the app,
// at the owner's call: the key is set up with no pick (the app defaults to
// 暂不绑定), and the address opens in the side pane's browser (the app hands it
// to the system browser). The workbench is drawn after deepseek-ai/deepseek-harness
// (its first screen: sidebar, 探索未至之境, composer). The window, shell,
// conversation and canvas are drawn by the home hero's sheet
// (downloads/components/HeroDemo), so the two pages show one app.

/** The six characters the app appends to a default name; they stay as the preset in front of them changes. */
const SUFFIX = 'x8k2mq';
const NAME = `deepseek-${SUFFIX}`;
/** The AI Gateway key made for the sandbox, named after it. */
const KEY = NAME;
const AUTO_KEY = '自动配置';
/** The model AI Gateway sets as the workbench's default. */
const MODEL = 'DeepSeek-V4-Pro';
const ADDRESS = 'qmxkzt.sealosbja.site';
const TITLE = 'DeepSeek Harness 沙箱';
const REPLY = '沙箱已运行，模型密钥已自动配置，打开即用：';
// The reply streams in short runs with every run already in its final place.
const REPLY_RUNS = REPLY.match(/[A-Za-z]+\s?|[一-鿿]{1,2}\s?|\S\s?/g) ?? [REPLY];
const SAID = REPLY_RUNS.length + 1;

// `short` is the step as the phone's one status line says it: four characters each, so the line keeps its width.
const STEPS = [
	{ icon: SquareTerminal, label: '创建沙箱', short: '创建沙箱', detail: NAME },
	{ icon: KeyRound, label: '配置模型密钥', short: '配置密钥', detail: 'AI Gateway · 自动创建' },
	{ icon: Play, label: '启动程序', short: '启动程序', detail: '端口 3080' },
	{ icon: CircleCheck, label: '验证访问', short: '验证访问', detail: '200 OK' },
] as const;

type PresetId = 'openclaw' | 'hermes' | 'dsh' | 'general' | 'custom';

// The app's five presets, in its order. The one-line descriptions are its own, shortened to a line.
const PRESETS: readonly { id: PresetId; name: string; hint: string; base: string; logo: React.ReactNode }[] = [
	{
		id: 'openclaw',
		name: 'OpenClaw',
		hint: '内置工具链与控制面板',
		base: 'openclaw',
		logo: <Icon src={openclawLogo} />,
	},
	{
		id: 'hermes',
		name: 'Hermes Agent',
		hint: '内置网关服务',
		base: 'hermes',
		logo: (
			<Image
				src={hermesAgentLogo}
				alt=''
				width={20}
				height={20}
			/>
		),
	},
	{
		id: 'dsh',
		name: 'DeepSeek Harness',
		hint: 'Web 工作台，AI 网关自动配置',
		base: 'deepseek',
		logo: <Icon src={deepseekHarnessLogo} />,
	},
	{
		id: 'general',
		name: '通用沙箱',
		hint: 'Ubuntu、Node、Python 与 SSH',
		base: 'sandbox',
		logo: <Terminal {...lucide} />,
	},
	{
		id: 'custom',
		name: '自定义镜像',
		hint: '基于任意容器镜像创建',
		base: 'custom-sandbox',
		logo: <Icon src={dockerLogo} />,
	},
];

type S = {
	view: 'new' | 'session';
	/** What the tab is titled; it follows the view, except while the closed tab is out of sight. */
	tab: 'new' | 'session';
	tabOut: boolean;
	/** The 智能体沙箱 card is open on the New task page. */
	form: boolean;
	preset: PresetId;
	/** The request has left the card: in flight, then landed as the message. */
	sent: boolean;
	fly: boolean;
	asked: boolean;
	steps: number;
	/** 0 not there yet, 1 starting, 2 running */
	box: 0 | 1 | 2;
	gateway: boolean;
	wired: boolean;
	done: boolean;
	said: number;
	/** The side pane's browser: 0 not open (the canvas shows), 1 loading the workbench, 2 loaded */
	web: 0 | 1 | 2;
};

const initial: S = {
	view: 'new',
	tab: 'new',
	tabOut: false,
	form: false,
	preset: 'openclaw',
	sent: false,
	fly: false,
	asked: false,
	steps: 0,
	box: 0,
	gateway: false,
	wired: false,
	done: false,
	said: 0,
	web: 0,
};

const poster: S = {
	...initial,
	view: 'session',
	tab: 'session',
	sent: true,
	asked: true,
	steps: STEPS.length,
	box: 2,
	gateway: true,
	wired: true,
	done: true,
	said: SAID,
	web: 2,
};

// Where the pointer rests between loops, in stage pixels: empty page under the entries, right of center.
const REST = { wide: { x: 880, y: 620 }, compact: { x: 286, y: 288 } };

/** True once the sandbox entry's scripted click point is inside the visible demo viewport. */
function entryOnScreen(hostId: string) {
	const host = document.querySelector(`[data-hero-host="${CSS.escape(hostId)}"]`);
	const entry = host?.querySelector('[data-target="sandbox"]');
	if (!entry || !host) return false;
	const box = entry.getBoundingClientRect();
	const hostBox = host.getBoundingClientRect();
	const x = box.left + box.width * 0.86;
	const y = box.top + box.height * 0.64;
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
		await a.wait(600);
		while (!entryOnScreen(hostId)) await a.wait(240);

		// 1. Where a sandbox starts: its entry on the New task page opens the card
		a.mark('open');
		await a.click({ at: 'sandbox', x: 0.86, y: 0.64 });
		await a.set({ form: true });
		await a.wait(compact ? 560 : 660);

		// 2. The preset; the default name follows it, and the model key sets itself up (no pick)
		a.mark('preset');
		await a.click({ at: 'preset', x: 0.74, y: 0.68 });
		await a.set({ preset: 'dsh' });
		await a.wait(compact ? 420 : 760);

		// 3. Create: the card leaves as the request and lands as the message while
		// the page becomes the session; the sandbox is on the canvas from the first frame
		a.mark('create');
		await a.click({ at: 'create', x: compact ? 0.76 : 0.62, y: 0.66 });
		await a.set({ view: 'session', tab: 'session', sent: true, fly: !compact, box: 1 });
		void a.move({ at: 'park', x: 0.5, y: 0.5 });
		await a.wait(compact ? 420 : 700);
		await a.set({ asked: true, fly: false });
		await a.snap({ form: false, preset: 'openclaw' }, 'new');

		// 4. The Agent works; the key made for the sandbox lands on the canvas and is wired to it
		a.mark('work');
		await a.set({ steps: 1 });
		await a.wait(640);
		await a.set({ steps: 2, gateway: true });
		await a.wait(620);
		await a.set({ wired: true });
		await a.wait(560);
		await a.set({ steps: 3 });
		await a.wait(720);
		await a.set({ steps: 4 });
		await a.wait(500);

		// 5. Live: the sandbox is Running on its address and the Agent says so
		a.mark('live');
		await a.set({ box: 2 });
		await a.wait(320);
		await a.set({ done: true, said: 1 });
		for (let i = 2; i <= SAID; i++) {
			a.put({ said: i });
			await a.wait(42);
		}
		await a.wait(240);

		// 6. Payoff: the link opens in the side pane's browser, the workbench loads
		// at once and holds (the phone has no conversation: its link is the card's address)
		a.mark('open-web');
		await a.click(compact ? { at: 'address', x: 0.62, y: 0.5 } : { at: 'link', x: 0.7, y: 0.5 });
		await a.set({ web: 1 });
		// The phone's page covers where the address was: the pointer steps aside, under the composer.
		if (compact) void a.move({ x: 300, y: 330 });
		await a.wait(400);
		await a.set({ web: 2 });
		await a.wait(4000);

		// 7. Closing the tab: it goes, and a fresh New task tab opens in its place
		a.mark('reset');
		await a.click({ at: 'close', x: 0.5, y: 0.5 });
		await a.set({ tabOut: true, view: 'new' });
		await a.wait(320);
		await a.snap({ ...initial, tabOut: true });
		await a.set({ tabOut: false });
		await a.move(REST);
		await a.wait(300);
	};
}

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
				{/* A tab that opens is a new tab: its title is measured afresh, so it opens at its own width
				    instead of still narrowing from the closed session's longer title. */}
				<Roll
					key={s.tabOut ? 'closed' : 'open'}
					variant='fade'
				>
					{session ? TITLE : '新建任务'}
				</Roll>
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

const METHODS = [
	{ label: '本地文件夹', glyph: <FolderOpen {...lucide} /> },
	{ label: '代码仓库', glyph: <Icon src={methodGithub} /> },
	{ label: '模板', glyph: <Icon src={methodTemplate} /> },
	{ label: '数据库', glyph: <Icon src={methodDatabase} /> },
	{ label: 'Docker 镜像', glyph: <Icon src={methodDocker} /> },
	{ label: '智能体沙箱', glyph: <SquareTerminal {...lucide} />, target: 'sandbox' },
];
/** The phone's row holds three; the one the story presses stays last, as on the desktop. */
const METHODS_COMPACT = [METHODS[2], METHODS[3], METHODS[5]].filter((method) => method !== undefined);

/** The 智能体沙箱 card: presets, the name, the model key and the one action. */
function SandboxForm({ s, compact }: { s: S; compact: boolean }) {
	const presets = compact ? PRESETS.slice(0, 3) : PRESETS;
	const base = PRESETS.find((item) => item.id === s.preset)?.base ?? 'openclaw';
	return (
		<div
			className='dfy-form'
			data-target='form'
		>
			<div className='dfy-form__head'>
				<div className='dfy-form__heading'>
					<div className='dfy-form__title'>智能体沙箱</div>
					{!compact && <div className='dfy-form__hint'>带持久化磁盘与 SSH 的云端开发和 Agent 运行环境</div>}
				</div>
				<X {...lucide} />
			</div>
			<div className='dfy-options'>
				{presets.map((item) => (
					<div
						key={item.id}
						className='dfy-option'
						data-on={item.id === s.preset || undefined}
						data-target={item.id === 'dsh' ? 'preset' : undefined}
					>
						<span className='dfy-option__logo'>{item.logo}</span>
						<div className='dfy-option__text'>
							<div className='dfy-option__name'>{item.name}</div>
							{!compact && <div className='dfy-option__hint'>{item.hint}</div>}
						</div>
						<i className='dfy-option__radio' />
					</div>
				))}
			</div>
			{!compact && (
				<div className='dfy-fields'>
					<div className='dfy-field'>
						<div className='dfy-field__label'>名称</div>
						<div className='dfy-input'>
							<Roll>{`${base}-${SUFFIX}`}</Roll>
						</div>
					</div>
					<div className='dfy-field'>
						<div className='dfy-field__label'>模型密钥（AI Gateway）</div>
						{/* The preset that wires its own key: picking it sets the field, no menu. */}
						<div className='dfy-input dfy-select'>
							<Roll>{s.preset === 'dsh' ? AUTO_KEY : '暂不绑定'}</Roll>
							<ChevronDown {...lucide} />
						</div>
					</div>
				</div>
			)}
			<Button
				className='dfy-create'
				variant='primary'
				size='large'
				data-target='create'
			>
				创建沙箱
			</Button>
		</div>
	);
}

function NewTask({ s, compact }: { s: S; compact: boolean }) {
	return (
		<>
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
				<div className='shd-composer'>
					<Field
						className='shd-composer__draft'
						value=''
						placeholder='描述你想部署的应用…'
					/>
					<div className='shd-composer__tools'>
						<span className='shd-tool shd-tool--icon'>
							<Plus {...lucide} />
						</span>
						<span className='shd-tool'>
							<ShieldCheck {...lucide} />
							自动确认
							<ChevronDown
								{...lucide}
								size={14}
							/>
						</span>
						<span className='shd-composer__gap' />
						{!compact && (
							<span className='shd-tool shd-tool--model'>
								deepseek-v4.1-flash
								<ChevronDown
									{...lucide}
									size={14}
								/>
							</span>
						)}
						<span className='shd-send'>
							<ArrowUp
								{...lucide}
								strokeWidth={2}
							/>
						</span>
					</div>
				</div>
				<div className='shd-methods'>
					{(compact ? METHODS_COMPACT : METHODS).map((method) => (
						<span
							key={method.label}
							className='shd-method'
							data-target={method.target}
						>
							{method.glyph}
							{method.label}
						</span>
					))}
				</div>
			</div>
			<div className='dfy-form-area'>
				<SandboxForm
					s={s}
					compact={compact}
				/>
			</div>
		</>
	);
}

/** The request as the conversation shows it: what the card was asked to create. */
function RequestCard(props: React.ComponentProps<'div'> & Record<`data-${string}`, unknown>) {
	const { className, ...rest } = props;
	return (
		<div
			{...rest}
			className={className ? `dfy-request ${className}` : 'dfy-request'}
		>
			<div className='dfy-request__head'>
				<span className='dfy-request__tile'>
					<Terminal {...lucide} />
				</span>
				<div className='dfy-request__title'>
					<div className='dfy-request__kind'>创建智能体沙箱</div>
					<div className='dfy-request__name'>{NAME}</div>
				</div>
			</div>
			<div className='dfy-request__rows'>
				<div className='dfy-request__row'>
					<span>预设</span>
					<span>DeepSeek Harness</span>
				</div>
				<div className='dfy-request__row'>
					<span>端口</span>
					<span>3080</span>
				</div>
				<div className='dfy-request__row'>
					<span>模型密钥</span>
					<span>{AUTO_KEY}</span>
				</div>
			</div>
		</div>
	);
}

function Working({ s, compact }: { s: S; compact: boolean }) {
	// The phone column has no room for the step list: the step in hand is the status line.
	const step = STEPS[Math.min(s.steps, STEPS.length) - 1];
	const label = s.done ? '已处理' : compact && step ? step.short : '正在处理';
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
				<span className='shd-chat__title'>{TITLE}</span>
				<ChevronDown
					{...lucide}
					size={14}
				/>
				<span className='shd-composer__gap' />
				<ChevronLeft {...lucide} />
			</div>
			<div className='shd-thread'>
				{/* The message's place is there from the start, so the request has somewhere to land. */}
				<div className='shd-ask'>
					<RequestCard
						data-target='ask'
						data-on={s.asked || undefined}
					/>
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
				<Collapse open={s.said > 0}>
					<div className='shd-reply'>
						{REPLY_RUNS.map((run, index) => (
							<span
								// biome-ignore lint/suspicious/noArrayIndexKey: runs of one fixed sentence, never reordered.
								key={index}
								className='shd-run'
								data-on={s.said > index || undefined}
							>
								{run}
							</span>
						))}
						<span
							className='shd-run shd-reply__link'
							data-on={s.said > REPLY_RUNS.length || undefined}
						>
							{/* The link is its words, not the line: that is what the pointer presses. */}
							<span
								data-target='link'
								data-cursor='pointer'
							>
								https://{ADDRESS}
							</span>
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

// Where the wire leaves the sandbox and lands on its key, in the canvas' own
// pixels (the cards are placed by the same numbers in the CSS).
const WIRE = {
	wide: { from: { x: 304, y: 298 }, to: { x: 377, y: 298 } },
	compact: { from: { x: 159, y: 136 }, to: { x: 159, y: 158 } },
} as const;

function Canvas({ s, compact }: { s: S; compact: boolean }) {
	const wire = compact ? WIRE.compact : WIRE.wide;
	return (
		<div className='shd-arch'>
			{compact ? (
				<div className='shd-pane-head shd-arch__head'>
					<span className='shd-chat__title'>{TITLE}</span>
					<span className='shd-composer__gap' />
					<Working
						s={s}
						compact
					/>
				</div>
			) : (
				<div className='shd-pane-head shd-arch__head'>
					<span
						className='shd-view-tab'
						data-off={s.web > 0 || undefined}
					>
						<Network {...lucide} />
						架构
					</span>
					<ChartLine {...lucide} />
					<List {...lucide} />
					<Settings {...lucide} />
					<i className='shd-arch__rule' />
					{/* The side pane's browser tab: it opens here, selected, when the link is pressed. */}
					<span
						className='shd-view-tab dfy-web-tab'
						data-on={s.web > 0 || undefined}
					>
						<Icon src={deepseekHarnessLogo} />
						DeepSeek Harness
					</span>
					<Plus {...lucide} />
				</div>
			)}
			<div className='shd-canvas'>
				<ServiceNode
					className='dfy-node--sandbox'
					target='box'
					name={NAME}
					source='deepseek-harness:latest'
					logo={<Icon src={deepseekHarnessLogo} />}
					on={s.box > 0}
					tone={s.box === 2 ? 'ok' : 'busy'}
					status={s.box === 2 ? '运行中' : '启动中'}
					address={ADDRESS}
					live={s.box === 2}
				/>
				<ServiceNode
					className='dfy-node--gateway'
					target='gateway'
					name={KEY}
					source='sk-4Kp9dQ…7f3a'
					logo={
						<Waypoints
							{...lucide}
							size={18}
						/>
					}
					on={s.gateway}
					tone='ok'
					status='Key 可用'
				/>
				{!compact && (
					<span className='shd-add'>
						<Plus {...lucide} />
						添加服务
					</span>
				)}
				<div className='shd-wires'>
					<Connector
						className='shd-wire'
						from={wire.from}
						to={wire.to}
						route='straight'
						show={s.wired}
						arrow
					/>
				</div>
				<Browser
					s={s}
					compact={compact}
				/>
			</div>
		</div>
	);
}

// The side pane's browser over the canvas: its address bar, a load bar that
// runs once, and the DeepSeek Harness workbench's first screen without its
// sidebar (deepseek-ai/deepseek-harness: EmptyHero, InputBar), the hero and the
// composer alone. The launch token in the link signs straight in, so there is
// no login card.
function Browser({ s, compact }: { s: S; compact: boolean }) {
	return (
		<div
			className='dfy-web'
			data-target='web'
			data-on={s.web > 0 || undefined}
			data-loaded={s.web === 2 || undefined}
		>
			<div className='dfy-web__bar'>
				{!compact && (
					<>
						<ArrowLeft {...lucide} />
						<ArrowRight
							{...lucide}
							className='shd-dim'
						/>
					</>
				)}
				<RotateCw
					{...lucide}
					size={14}
				/>
				<span className='dfy-web__url'>
					<Lock
						{...lucide}
						size={12}
					/>
					{ADDRESS}
				</span>
				<i className='dfy-web__load' />
			</div>
			<div className='dfy-web__page'>
				<div className='dsh-main'>
					<div className='dsh-hero'>
						<div className='dsh-hero__headline'>
							<Icon src={deepseekHarnessLogo} />
							探索未至之境
							<span className='dsh-hero__badge'>预览版</span>
						</div>
						{!compact && (
							<span className='dsh-hero__workspace'>
								<Folder
									{...lucide}
									size={12}
								/>
								默认工作区
								<ChevronDown
									{...lucide}
									size={12}
								/>
							</span>
						)}
						<div className='dsh-input'>
							<div className='dsh-input__hint'>
								{compact ? '描述你想要构建的内容' : '描述你想要构建的内容, / 调用指令, @ 文件或对话'}
							</div>
							<div className='dsh-input__tools'>
								<span className='dsh-input__add'>
									<Plus
										{...lucide}
										size={13}
									/>
								</span>
								{!compact && (
									<span className='dsh-input__tool'>
										<ShieldCheck
											{...lucide}
											size={12}
										/>
										工作区内修改
										<ChevronDown
											{...lucide}
											size={11}
										/>
									</span>
								)}
								<span className='shd-composer__gap' />
								<span className='dsh-input__model'>
									{MODEL}
									<span>High</span>
									<ChevronDown
										{...lucide}
										size={11}
									/>
								</span>
								<span className='dsh-input__send'>
									<ArrowUp
										{...lucide}
										size={13}
										strokeWidth={2.2}
									/>
								</span>
							</div>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}

// The request on its way from the card to the thread. The flyer is the message
// itself, taking off from the card's top-left corner at its own size, so it
// only travels; its surface and words fade in over the card as that leaves.
function SentRequest({ rect, go }: { rect: (name: string) => Rect; go: boolean }) {
	const form = rect('form');
	const ask = rect('ask');
	const takeoff = { x: form.x, y: form.y, width: ask.width, height: ask.height };
	return (
		<Fly
			from={takeoff}
			to={ask}
			go={go}
			duration={640}
		>
			<RequestCard className='dfy-request--fly' />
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
	onCameraFocus?: DafeiyuHeroSceneProps['onCameraFocus'];
}) {
	const compact = layout === 'compact';
	return (
		<>
			<HeroCameraFocusReporter
				target={getDafeiyuCameraTarget(s)}
				xFraction={getDafeiyuCameraFocusXFraction(getDafeiyuCameraTarget(s))}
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
						className='shd-view dfy-home'
						data-target='new'
						data-show={s.view === 'new' || undefined}
						data-form={s.form || undefined}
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
						{/* Keyed by the design: status words are measured once, and the two designs set them at different sizes. */}
						<Canvas
							key={layout}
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
				<SentRequest
					rect={rect}
					go={s.fly}
				/>
			)}
		</>
	);
}

export function DafeiyuHeroScene({ hostId, onCameraFocus }: DafeiyuHeroSceneProps) {
	const runScript = React.useMemo(() => createScript(hostId), [hostId]);

	return (
		<Stage
			className='shd dfy'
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
