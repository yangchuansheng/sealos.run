'use client';

import dynamic from 'next/dynamic';
import React from 'react';
import { cn } from '@/libs/utils/styling';
import styles from './HeroDemo.module.css';
import type { HeroCameraFocus } from './HeroScene';
import {
	getHeroCameraTranslation,
	getHeroDragAxis,
	getHeroDragTranslation,
	type HeroCameraPoint,
	type HeroCameraSize,
	shouldReleaseHeroCamera,
} from './hero-camera';

// The stage measures its container to pick the wide or the phone design, so it
// only renders in the browser; the host box below holds its place (and its
// exact height at every width) until it arrives, so nothing shifts.
const HeroScene = dynamic(() => import('./HeroScene').then((module) => module.HeroScene), { ssr: false });

type DragState = {
	pointerId: number;
	start: HeroCameraPoint;
	origin: HeroCameraPoint;
	axis: 'horizontal' | 'vertical' | null;
};

const ZERO_POINT: HeroCameraPoint = { x: 0, y: 0 };
const KEY_DELTAS: Record<string, HeroCameraPoint> = {
	ArrowLeft: { x: 48, y: 0 },
	ArrowRight: { x: -48, y: 0 },
	ArrowUp: { x: 0, y: 48 },
	ArrowDown: { x: 0, y: -48 },
};

/** The home hero's product demo: the Sealos app deploying a project from one sentence. */
export function HeroDemo({
	ariaLabel = 'Sealos 演示：输入一句话，Agent 构建镜像、创建 PostgreSQL 与 Redis，并把应用部署上线',
}: {
	ariaLabel?: string;
} = {}) {
	const hostRef = React.useRef<HTMLElement>(null);
	const frameRef = React.useRef<HTMLDivElement>(null);
	const dragRef = React.useRef<DragState | null>(null);
	const [isMobile, setIsMobile] = React.useState(false);
	const [viewport, setViewport] = React.useState<HeroCameraSize>({ width: 358, height: 364 });
	const [focus, setFocus] = React.useState<HeroCameraFocus | null>(null);
	const [cameraReady, setCameraReady] = React.useState(false);
	const [manual, setManual] = React.useState<HeroCameraPoint | null>(null);
	const [dragging, setDragging] = React.useState(false);

	React.useEffect(() => {
		const host = hostRef.current;
		if (!host) return;
		const media = window.matchMedia('(max-width: 639px)');
		const updateMobile = () => setIsMobile(media.matches);
		updateMobile();
		media.addEventListener('change', updateMobile);

		const measure = () => {
			const next = { width: host.clientWidth, height: host.clientHeight };
			setViewport((current) => (current.width === next.width && current.height === next.height ? current : next));
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(host);

		return () => {
			observer.disconnect();
			media.removeEventListener('change', updateMobile);
		};
	}, []);

	React.useEffect(() => {
		if (!isMobile) {
			setCameraReady(false);
			setFocus(null);
			return;
		}
		const host = hostRef.current;
		if (!focus || !host) return;
		if (viewport.width !== host.clientWidth || viewport.height !== host.clientHeight) return;
		setCameraReady(true);
	}, [focus, isMobile, viewport]);

	React.useEffect(() => {
		setManual((current) => (current ? getHeroDragTranslation(current, ZERO_POINT, viewport) : current));
	}, [viewport]);

	const autoTranslation = React.useMemo(
		() => (focus ? getHeroCameraTranslation(focus, viewport) : ZERO_POINT),
		[focus, viewport],
	);
	const translation = isMobile ? (manual ?? autoTranslation) : ZERO_POINT;

	const handleCameraFocus = React.useCallback((next: HeroCameraFocus) => {
		const host = hostRef.current;
		if (host) {
			const nextViewport = { width: host.clientWidth, height: host.clientHeight };
			setViewport((current) =>
				current.width === nextViewport.width && current.height === nextViewport.height ? current : nextViewport,
			);
		}
		setFocus((current) =>
			current?.target === next.target && Math.abs(current.x - next.x) < 0.5 && Math.abs(current.y - next.y) < 0.5
				? current
				: next,
		);
	}, []);

	const getRenderedTranslation = React.useCallback((): HeroCameraPoint => {
		const frame = frameRef.current;
		if (!frame) return ZERO_POINT;
		const transform = window.getComputedStyle(frame).transform;
		if (!transform || transform === 'none') return ZERO_POINT;
		const matrix = new DOMMatrixReadOnly(transform);
		return { x: matrix.m41, y: matrix.m42 };
	}, []);

	const releaseDrag = React.useCallback((event?: React.PointerEvent<HTMLElement>) => {
		const drag = dragRef.current;
		if (event && drag && event.pointerId !== drag.pointerId) return;
		if (event?.currentTarget.hasPointerCapture(event.pointerId)) {
			event.currentTarget.releasePointerCapture(event.pointerId);
		}
		const releaseManual = shouldReleaseHeroCamera(drag?.axis ?? null);
		dragRef.current = null;
		setDragging(false);
		if (releaseManual) setManual(null);
	}, []);

	const handlePointerDown = React.useCallback(
		(event: React.PointerEvent<HTMLElement>) => {
			if (!isMobile || event.button !== 0) return;
			dragRef.current = {
				pointerId: event.pointerId,
				start: { x: event.clientX, y: event.clientY },
				origin: translation,
				axis: null,
			};
			event.currentTarget.setPointerCapture(event.pointerId);
		},
		[isMobile, translation],
	);

	const handlePointerMove = React.useCallback(
		(event: React.PointerEvent<HTMLElement>) => {
			const drag = dragRef.current;
			if (!drag || event.pointerId !== drag.pointerId) return;
			const dx = event.clientX - drag.start.x;
			const dy = event.clientY - drag.start.y;
			if (!drag.axis) {
				const axis = getHeroDragAxis(dx, dy);
				if (!axis) return;
				if (axis === 'vertical') {
					releaseDrag(event);
					return;
				}
				drag.origin = getRenderedTranslation();
				drag.axis = 'horizontal';
				setDragging(true);
			}
			setManual(getHeroDragTranslation(drag.origin, { x: dx, y: 0 }, viewport));
		},
		[getRenderedTranslation, releaseDrag, viewport],
	);

	const handleKeyDown = React.useCallback(
		(event: React.KeyboardEvent<HTMLElement>) => {
			if (!isMobile) return;
			if (event.key === 'Home') {
				event.preventDefault();
				setManual(null);
				return;
			}
			const delta = KEY_DELTAS[event.key];
			if (!delta) return;
			event.preventDefault();
			setManual((current) => getHeroDragTranslation(current ?? autoTranslation, delta, viewport));
		},
		[autoTranslation, isMobile, viewport],
	);

	const frameStyle = {
		'--hero-camera-x': `${translation.x}px`,
		'--hero-camera-y': `${translation.y}px`,
	} as React.CSSProperties;

	return (
		<section
			ref={hostRef}
			className={cn('shd-host', styles['host'])}
			aria-label={isMobile ? `${ariaLabel}。可拖动或使用方向键查看。` : ariaLabel}
			tabIndex={isMobile ? 0 : undefined}
			data-camera-target={focus?.target}
			data-camera-ready={cameraReady ? 'true' : 'false'}
			data-camera-dragging={dragging || undefined}
			onPointerDown={handlePointerDown}
			onPointerMove={handlePointerMove}
			onPointerUp={releaseDrag}
			onPointerCancel={releaseDrag}
			onLostPointerCapture={releaseDrag}
			onKeyDown={handleKeyDown}
		>
			<div
				ref={frameRef}
				className={styles['stageFrame']}
				style={frameStyle}
				aria-hidden='true'
			>
				<HeroScene onCameraFocus={isMobile ? handleCameraFocus : undefined} />
			</div>
		</section>
	);
}
