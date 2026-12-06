'use client';

import dynamic from 'next/dynamic';
import React from 'react';
import styles from '@/app/[locale]/(landing)/use-cases/deepseek-harness/components/HeroDemo/DafeiyuHeroDemo.module.css';
import { cn } from '@/libs/utils/styling';

const ZeaburHeroScene = dynamic(() => import('./ZeaburHeroScene').then((module) => module.ZeaburHeroScene), {
	ssr: false,
});

export function ZeaburHeroDemo() {
	const hostId = React.useId();

	return (
		<div className={styles['stage']}>
			<div
				data-zbr-host={hostId}
				className={cn('shd-host zbr-host', styles['host'])}
				role='img'
				aria-label='Sealos 桌面端迁移演示：输入一句迁移 Prompt，内置 Agent 自动盘点 Zeabur 拓扑、创建托管 PostgreSQL 与 Redis、重打私有镜像并经内网隧道导入数据，最终在临时 HTTPS 域名上线验证'
			>
				<ZeaburHeroScene hostId={hostId} />
			</div>
		</div>
	);
}
