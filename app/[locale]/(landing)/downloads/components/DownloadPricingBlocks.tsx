import { DeepseekIcon, TrendIcon } from '@/assets/icons';
import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';
import { Badge } from '@/libs/components/ui/badge';
import { Icon } from '@/libs/components/ui/icon';
import { ASTRBOT_BASIC_BJA_COST, DAFEIYU_CREDIT_CNY } from '@/libs/pricing/deepseek-harness';
import { type ComputeCostComparison, formatCny } from '@/libs/pricing/payg-prices';
import { HUB_PATH } from '@/libs/seo/deepseek-harness';
import { cn } from '@/libs/utils/styling';
import valueCardPattern from '../assets/value-card-pattern.svg';
import styles from '../sections/DownloadContent.module.css';
import {
	DOWNLOAD_4C16G_COST_COMPARISON,
	DOWNLOAD_4C16G_VENDOR_A_MONTHLY,
	DOWNLOAD_4C16G_VENDOR_B_MONTHLY,
} from '../utils/download.config';

export function DownloadDeepseekBanner() {
	return (
		<section className={cn(styles['section'], styles['container'])}>
			<div className='border-brand flex flex-col justify-between gap-6 rounded-2xl border border-dashed bg-white p-6 shadow-xs lg:flex-row lg:items-center lg:p-8'>
				<div className='flex items-start gap-4'>
					<span className='bg-blue-50 text-brand hidden size-12 shrink-0 items-center justify-center rounded-xl sm:flex'>
						<Icon
							src={DeepseekIcon}
							className='size-7'
							aria-hidden
						/>
					</span>
					<div className='flex flex-col gap-2'>
						<div className='flex flex-wrap items-center gap-2'>
							<Badge
								variant='outline'
								size='sm'
							>
								<span className='bg-brand size-1.5 shrink-0 rounded-full' />
								<span>热门实战场景</span>
							</Badge>
							<span className='text-muted-foreground text-xs'>
								首登实名领 ¥{DAFEIYU_CREDIT_CNY} · 北京区预估{' '}
								{formatCny(ASTRBOT_BASIC_BJA_COST.dailyAverage)}
								/天起
							</span>
						</div>
						<h2 className='text-foreground text-xl font-semibold sm:text-2xl'>
							24 小时云端养大肥鱼（DeepSeek Harness / AstrBot）
						</h2>
						<p className='text-muted-foreground max-w-2xl text-sm leading-relaxed'>
							下载桌面端后一键拉起官方 AstrBot（v4.29.4）、DeepSeek Harness 或
							MaiBot（v1.4.5）持久化模板，由内置 Agent 辅助装插件与挂载托管 PostgreSQL，关掉电脑照样 24
							小时在线不失忆。
						</p>
					</div>
				</div>

				<LandingOutlineButton
					href={HUB_PATH}
					size='md'
				>
					查看大肥鱼云端部署方案
				</LandingOutlineButton>
			</div>
		</section>
	);
}

export function DownloadCostComparisonCard({
	comparison = DOWNLOAD_4C16G_COST_COMPARISON,
	vendorAMonthly = DOWNLOAD_4C16G_VENDOR_A_MONTHLY,
	vendorBMonthly = DOWNLOAD_4C16G_VENDOR_B_MONTHLY,
}: {
	comparison?: ComputeCostComparison;
	vendorAMonthly?: number;
	vendorBMonthly?: number;
}) {
	return (
		<article className={styles['valueCard']}>
			<div className={styles['valueCardHeader']}>
				<Icon
					src={TrendIcon}
					className='size-8'
					aria-hidden
				/>
				<span className={styles['valueBadge']}>
					<span
						className={styles['hexDot']}
						aria-hidden='true'
					/>
					{comparison.minSavingsPercent !== null
						? `资源成本省 ${comparison.minSavingsPercent}%+`
						: '按量计费成本对比'}
				</span>
			</div>
			<div className={styles['valueCardCopy']}>
				<h3>资源成本</h3>
				<p>
					以 4 核 16G 算力为例：某云厂商 A 约 ¥{vendorAMonthly}/月，某云厂商 B 包月 ¥{vendorBMonthly}
					/月，而 Sealos 杭州区按量计费预估仅需 <strong>¥{comparison.sealosMonthly}/月</strong>
					（纯 CPU 与内存，不含存储与端口）
					{comparison.minSavingsPercent !== null
						? `，比云厂商包月便宜约 ${comparison.minSavingsPercent}%`
						: ''}
					。
				</p>
			</div>
			<div className={styles['priceComparison']}>
				{comparison.items.map(({ label, price, estimated, barWidthPct }) => (
					<div key={label}>
						<div className={styles['priceLabel']}>
							<span>{label}</span>
							<span>{`${estimated ? '预估 ' : ''}¥${price} / 月`}</span>
						</div>
						<div
							className={styles['priceTrack']}
							aria-hidden='true'
						>
							<span style={{ width: `${barWidthPct}%` }} />
						</div>
					</div>
				))}
			</div>
			<p>完全容器架构，可选更小规格并设置弹性伸缩，成本再降一半。</p>
			<Icon
				src={valueCardPattern}
				className={styles['valueCardPattern']}
				aria-hidden
			/>
		</article>
	);
}
