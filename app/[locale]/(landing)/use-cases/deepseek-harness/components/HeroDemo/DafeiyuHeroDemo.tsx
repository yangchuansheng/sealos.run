'use client';

import dynamic from 'next/dynamic';
import { cn } from '@/libs/utils/styling';
import styles from './DafeiyuHeroDemo.module.css';

// The stage measures its container to pick the wide or the phone design, so it
// only renders in the browser; the host box below holds its place (and its
// exact height at every width) until it arrives, so nothing shifts.
const DafeiyuHeroScene = dynamic(() => import('./DafeiyuHeroScene').then((module) => module.DafeiyuHeroScene), {
	ssr: false,
});

/** The 大肥鱼 hero's product demo: a DeepSeek Harness sandbox created in the Sealos desktop app. */
export function DafeiyuHeroDemo() {
	return (
		<div
			id='tutorial'
			className={styles['stage']}
		>
			<div
				className={cn('shd-host dfy-host', styles['host'])}
				role='img'
				aria-label='Sealos 桌面端演示：在新建任务里打开智能体沙箱，选 DeepSeek Harness 预设，AI Gateway 模型密钥自动配置；创建后沙箱在公网地址上线，点开链接在内置浏览器里打开 DeepSeek Harness 工作台'
			>
				<DafeiyuHeroScene />
			</div>
		</div>
	);
}
