'use client';

import React from 'react';
import { cn } from '@/libs/utils/styling';
import {
	getHeroCameraTranslation,
	getHeroDragAxis,
	getHeroDragTranslation,
	type HeroCameraFocus,
	type HeroCameraPoint,
	type HeroCameraSize,
	shouldReleaseHeroCamera,
} from './camera';
import styles from './HeroCameraHost.module.css';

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

export type HeroCameraHostProps = {
	ariaLabel: string;
	className?: string;
	id?: string;
	hostId?: string;
	desktopRole?: string;
	sceneWidth: number;
	sceneHeight: number;
	clipWidth: number;
	clipHeight: number;
	children: (report: ((focus: HeroCameraFocus) => void) | undefined) => React.ReactNode;
};

/** Mobile-only camera viewport for the wide StageShow hero scenes. */
export function HeroCameraHost({
	ariaLabel,
	className,
	id,
	hostId,
	desktopRole,
	sceneWidth,
	sceneHeight,
	clipWidth,
	clipHeight,
	children,
}: HeroCameraHostProps) {
	const hostRef = React.useRef<HTMLElement>(null);
	const frameRef = React.useRef<HTMLDivElement>(null);
	const dragRef = React.useRef<DragState | null>(null);
	const [isMobile, setIsMobile] = React.useState(false);
	const [viewport, setViewport] = React.useState<HeroCameraSize | null>(null);
	const [focus, setFocus] = React.useState<HeroCameraFocus | null>(null);
	const [cameraReady, setCameraReady] = React.useState(false);
	const [manual, setManual] = React.useState<HeroCameraPoint | null>(null);
	const [dragging, setDragging] = React.useState(false);
	const scene = React.useMemo(() => ({ width: sceneWidth, height: sceneHeight }), [sceneWidth, sceneHeight]);

	React.useEffect(() => {
		const host = hostRef.current;
		if (!host) return;
		const media = window.matchMedia('(width < 640px)');
		const updateMobile = () => setIsMobile(media.matches);
		updateMobile();
		media.addEventListener('change', updateMobile);

		const measure = () => {
			const next = { width: host.clientWidth, height: host.clientHeight };
			setViewport((current) =>
				current && current.width === next.width && current.height === next.height ? current : next,
			);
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
		if (!focus || !viewport || !host) return;
		if (viewport.width !== host.clientWidth || viewport.height !== host.clientHeight) return;
		setCameraReady(true);
	}, [focus, isMobile, viewport]);

	React.useEffect(() => {
		if (!viewport) return;
		setManual((current) => (current ? getHeroDragTranslation(current, ZERO_POINT, viewport, scene) : current));
	}, [scene, viewport]);

	const autoTranslation = focus && viewport ? getHeroCameraTranslation(focus, viewport, scene) : ZERO_POINT;
	const translation = isMobile ? (manual ?? autoTranslation) : ZERO_POINT;

	const handleCameraFocus = React.useCallback((next: HeroCameraFocus) => {
		const host = hostRef.current;
		if (host) {
			const nextViewport = { width: host.clientWidth, height: host.clientHeight };
			setViewport((current) =>
				current && current.width === nextViewport.width && current.height === nextViewport.height
					? current
					: nextViewport,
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
			if (!drag || event.pointerId !== drag.pointerId || !viewport) return;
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
			setManual(getHeroDragTranslation(drag.origin, { x: dx, y: 0 }, viewport, scene));
		},
		[getRenderedTranslation, releaseDrag, scene, viewport],
	);

	const handleKeyDown = React.useCallback(
		(event: React.KeyboardEvent<HTMLElement>) => {
			if (!isMobile || !viewport) return;
			if (event.key === 'Home') {
				event.preventDefault();
				setManual(null);
				return;
			}
			const delta = KEY_DELTAS[event.key];
			if (!delta) return;
			event.preventDefault();
			setManual((current) => getHeroDragTranslation(current ?? autoTranslation, delta, viewport, scene));
		},
		[autoTranslation, isMobile, scene, viewport],
	);

	const frameStyle = {
		'--hero-box-ratio': `${sceneWidth} / ${sceneHeight}`,
		'--hero-clip-ratio': `${clipWidth} / ${clipHeight}`,
		'--hero-scene-width': `${sceneWidth}px`,
		'--hero-scene-height': `${sceneHeight}px`,
		'--hero-camera-x': `${translation.x}px`,
		'--hero-camera-y': `${translation.y}px`,
	} as React.CSSProperties;

	return (
		<section
			ref={hostRef}
			id={id}
			data-hero-host={hostId}
			className={cn('shd-host', styles['host'], className)}
			role={isMobile ? undefined : desktopRole}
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
			style={frameStyle}
		>
			<div
				ref={frameRef}
				className={styles['stageFrame']}
				aria-hidden='true'
			>
				{children(isMobile ? handleCameraFocus : undefined)}
			</div>
		</section>
	);
}
