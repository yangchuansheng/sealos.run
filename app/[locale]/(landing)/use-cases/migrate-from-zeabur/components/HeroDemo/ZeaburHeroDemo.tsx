'use client';

import dynamic from 'next/dynamic';
import React from 'react';
import styles from '@/app/[locale]/(landing)/use-cases/deepseek-harness/components/HeroDemo/DafeiyuHeroDemo.module.css';
import { HeroCameraHost } from '@/libs/hero-camera/HeroCameraHost';

const ZeaburHeroScene = dynamic(() => import('./ZeaburHeroScene').then((module) => module.ZeaburHeroScene), {
	ssr: false,
});

export function ZeaburHeroDemo() {
	const hostId = React.useId();

	return (
		<div className={styles['stage']}>
			<HeroCameraHost
				hostId={hostId}
				className='zbr-host'
				desktopRole='img'
				ariaLabel='Sealos 迁移演示：输入一句迁移 Prompt，内置 Agent 自动盘点 Zeabur 拓扑、创建托管 PostgreSQL 与 Redis、重打私有镜像并经内网隧道导入数据，最终在临时 HTTPS 域名上线验证'
				sceneWidth={1180}
				sceneHeight={768}
				clipWidth={358}
				clipHeight={364}
			>
				{(onCameraFocus) => (
					<ZeaburHeroScene
						hostId={hostId}
						onCameraFocus={onCameraFocus}
					/>
				)}
			</HeroCameraHost>
		</div>
	);
}
