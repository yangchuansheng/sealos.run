'use client';

import dynamic from 'next/dynamic';
import { cn } from '@/libs/utils/styling';
import styles from './HeroDemo.module.css';

// The stage measures its container to pick the wide or the phone design, so it
// only renders in the browser; the host box below holds its place (and its
// exact height at every width) until it arrives, so nothing shifts.
const HeroScene = dynamic(() => import('./HeroScene').then((module) => module.HeroScene), { ssr: false });

/** The home hero's product demo: the Sealos app deploying a project from one sentence. */
export function HeroDemo({
	ariaLabel = 'Sealos 演示：输入一句话，Agent 构建镜像、创建 PostgreSQL 与 Redis，并把应用部署上线',
}: {
	ariaLabel?: string;
} = {}) {
	return (
		<div
			className={cn('shd-host', styles['host'])}
			role='img'
			aria-label={ariaLabel}
		>
			<HeroScene />
		</div>
	);
}
