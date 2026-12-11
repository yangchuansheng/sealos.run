'use client';

import React from 'react';
import { Link } from '@/libs/i18n/navigation';
import {
	calculateFreeCoverage,
	calculateZeaburTierCost,
	formatCoverageDuration,
	MIGRATION_REGION_IDS,
	MIGRATION_REGION_META,
	MIGRATION_TIERS,
	type MigrationRegionId,
	ZEABUR_CREDIT_CNY,
	ZEABUR_INVITE_BONUS_CNY,
	type ZeaburTierId,
} from '@/libs/pricing/migrate-from-zeabur';
import { formatCny, MONTHLY_DAYS } from '@/libs/pricing/payg-prices';
import { cn } from '@/libs/utils/styling';
import { EstimatePriceBadge } from '../../_shared/EstimatePriceBadge';
import { ZEABUR_MIGRATION_DOWNLOADS_HREF } from '../utils/migration.config';

const LITE_BJA_MONTHLY = formatCny(calculateZeaburTierCost('lite', 'bja').monthlyTotal);

const INVITE_PRESETS = [
	{ friends: 0, label: '仅首登' },
	{ friends: 1, label: '邀 1 人' },
	{ friends: 2, label: '邀 2 人' },
	{ friends: 4, label: '邀 4 人' },
	{ friends: 8, label: '邀 8 人' },
] as const;

export function CostEstimatorClient() {
	const [regionId, setRegionId] = React.useState<MigrationRegionId>('bja');
	const [tierId, setTierId] = React.useState<ZeaburTierId>('lite');
	const [inviteFriends, setInviteFriends] = React.useState<number>(2);

	const breakdown = React.useMemo(() => calculateZeaburTierCost(tierId, regionId), [tierId, regionId]);
	const freeCoverage = React.useMemo(
		() => calculateFreeCoverage(breakdown.dailyAverage, inviteFriends),
		[breakdown.dailyAverage, inviteFriends],
	);

	const creditDurationText = formatCoverageDuration(breakdown.creditCoverageDays, breakdown.creditCoverageHours);
	const freeSubDurationText = formatCoverageDuration(freeCoverage.totalDays, freeCoverage.totalHours);
	const freeDurationText =
		freeCoverage.totalMonths >= 1.5 ? `${freeCoverage.totalMonths.toFixed(1)} 个月` : freeSubDurationText;

	const targetScaleMonths = 12;
	const baseCoverageMonths = breakdown.creditCoverageExactDays / MONTHLY_DAYS;
	const baseBarPct = Math.min(100, (baseCoverageMonths / targetScaleMonths) * 100);
	const totalBarPct = Math.min(100, (freeCoverage.totalMonths / targetScaleMonths) * 100);
	const inviteBarPct = Math.max(0, totalBarPct - baseBarPct);

	const milestoneLabel =
		freeCoverage.totalMonths >= 12
			? '覆盖超 1 年'
			: freeCoverage.totalMonths >= 3
				? `免费覆盖 ${Math.floor(freeCoverage.totalMonths)} 个月+`
				: freeCoverage.totalDays >= 14
					? '足够并行迁移验收'
					: '新用户余额直接抵扣';

	const regionMeta = MIGRATION_REGION_META[regionId];

	return (
		<section
			id='cost-estimator'
			className='scroll-mt-20 border-t border-zinc-200/70 bg-white py-20 lg:py-24'
		>
			<div className='mx-auto max-w-[1100px] px-6'>
				<div className='mx-auto max-w-2xl text-center'>
					<h2 className='text-foreground text-2xl leading-tight font-semibold tracking-tight text-balance sm:text-[36px]'>
						预估 {LITE_BJA_MONTHLY}/月起，按量计费零月租
					</h2>
					<p className='mt-3 text-sm leading-relaxed text-zinc-500 sm:text-base'>
						按秒计费透明可算，闲置暂停即停扣；首次下载登录并完成实名，赠 ¥{ZEABUR_CREDIT_CNY}{' '}
						余额，直接用于并行迁移验收。
					</p>
				</div>

				<div className='mt-10 w-full'>
					{/* Clean Tier Tabs */}
					<fieldset className='m-0 flex flex-wrap items-center justify-center gap-2 border-0 p-0'>
						<legend className='sr-only'>迁移资源规格</legend>
						{MIGRATION_TIERS.map((tier) => {
							const active = tier.id === tierId;
							return (
								<button
									key={tier.id}
									type='button'
									aria-pressed={active}
									onClick={() => setTierId(tier.id)}
									className={cn(
										'cursor-pointer rounded-full border px-4 py-1.5 text-sm font-medium transition-all duration-150',
										active
											? 'border-[#171717] bg-[#171717] text-white shadow-[0_2px_8px_-2px_rgba(0,0,0,0.22)]'
											: 'border-zinc-200/80 bg-[#fafafa] text-zinc-600 hover:border-zinc-300 hover:bg-zinc-100/80 hover:text-zinc-900',
									)}
								>
									{tier.shortLabel}
								</button>
							);
						})}
					</fieldset>

					<div className='mt-7 grid grid-cols-1 gap-5 lg:grid-cols-2'>
						{/* Left: Transparent Monthly Cost */}
						<div className='flex flex-col justify-between rounded-2xl border border-zinc-200/80 bg-[#fafafa] p-7 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-8'>
							<div>
								<div className='flex flex-wrap items-center justify-between gap-3'>
									<span className='text-sm font-semibold text-zinc-800'>
										{breakdown.tier.shortLabel}
									</span>
									<fieldset className='m-0 inline-flex items-center gap-0.5 rounded-full bg-white p-0.5 shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)] ring-1 ring-zinc-200/80'>
										<legend className='sr-only'>可用区</legend>
										{MIGRATION_REGION_IDS.map((id) => {
											const meta = MIGRATION_REGION_META[id];
											const active = id === regionId;
											return (
												<button
													key={id}
													type='button'
													aria-pressed={active}
													onClick={() => setRegionId(id)}
													className={cn(
														'cursor-pointer rounded-full px-2.5 py-0.5 text-xs font-medium transition-all duration-150',
														active
															? 'bg-[#171717] text-white shadow-xs'
															: 'text-zinc-500 hover:text-zinc-900',
													)}
												>
													{meta.shortLabel}
												</button>
											);
										})}
									</fieldset>
								</div>

								<div className='mt-5 flex flex-wrap items-baseline gap-2'>
									<EstimatePriceBadge />
									<span
										data-cost-kpi-value='monthly'
										className='text-foreground text-[44px] leading-none font-semibold tracking-tight tabular-nums sm:text-[48px]'
									>
										{formatCny(breakdown.monthlyTotal)}
									</span>
									<span className='text-sm font-medium text-zinc-500'>起 / 月</span>
								</div>

								<p className='mt-2.5 text-xs text-zinc-500 tabular-nums'>
									预估 <span data-cost-kpi-value='daily'>{formatCny(breakdown.dailyAverage)}</span> /
									天 · 首次下载登录并完成实名，赠 ¥{ZEABUR_CREDIT_CNY} 余额，可用约{' '}
									<span data-cost-kpi-value='days'>{creditDurationText}</span>
								</p>

								<div className='mt-4 flex flex-wrap gap-1.5'>
									{breakdown.tier.specChips.map((chip) => (
										<span
											key={chip}
											className='inline-flex items-center rounded-md border border-zinc-200/80 bg-white px-2.5 py-1 text-xs font-medium text-zinc-600 tabular-nums'
										>
											{chip}
										</span>
									))}
								</div>
							</div>

							<div>
								<dl className='mt-6 space-y-2.5 border-t border-zinc-200/80 pt-5 text-sm'>
									<div className='flex items-center justify-between'>
										<dt className='text-zinc-500'>算力与持久存储（720h）</dt>
										<dd className='text-foreground font-medium tabular-nums'>
											预估 {formatCny(breakdown.monthlyTotal)} / 月
										</dd>
									</div>
									<div className='flex items-center justify-between'>
										<dt className='text-zinc-500'>默认 HTTPS 域名与内网流量</dt>
										<dd className='font-medium text-emerald-600 tabular-nums'>¥0.00 / 月</dd>
									</div>
									<div className='flex items-center justify-between'>
										<dt className='text-zinc-500'>所在可用区</dt>
										<dd className='text-zinc-700'>{regionMeta.detailLabel}</dd>
									</div>
								</dl>

								<div className='mt-6'>
									<Link
										href='/pricing/payg'
										className='group inline-flex items-center gap-1 text-xs font-medium text-zinc-500 transition-colors hover:text-zinc-900'
									>
										<span>查看按量单价明细</span>
										<span
											aria-hidden='true'
											className='transition-transform duration-150 group-hover:translate-x-0.5'
										>
											→
										</span>
									</Link>
								</div>
							</div>
						</div>

						{/* Right: Free Credit & Invite Coverage Calculator */}
						<div className='relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#005bff]/15 bg-linear-to-b from-[#f6f9ff] to-[#eef4ff]/65 p-7 shadow-[0_1px_2px_rgba(0,91,255,0.04)] sm:p-8'>
							<div>
								<div className='flex flex-wrap items-center justify-between gap-2'>
									<span className='text-brand inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-medium shadow-[0_1px_2px_rgba(0,91,255,0.06)] ring-1 ring-[#005bff]/15'>
										<span
											aria-hidden='true'
											className='bg-brand size-1.5 rounded-full'
										/>
										余额抵扣计算器
									</span>
									<span className='rounded-full bg-[#005bff]/10 px-2.5 py-0.5 text-xs font-medium text-[#005bff]'>
										{milestoneLabel}
									</span>
								</div>

								<h3 className='text-foreground mt-4 text-xl leading-snug font-semibold tracking-tight'>
									首次下载登录并完成实名，赠{' '}
									<span className='text-brand tabular-nums'>¥{ZEABUR_CREDIT_CNY}</span> 余额；每邀 1
									位开发者各得{' '}
									<span className='text-brand tabular-nums'>¥{ZEABUR_INVITE_BONUS_CNY}</span> 邀请奖励
								</h3>

								<fieldset className='m-0 mt-5 flex flex-wrap gap-2 border-0 p-0'>
									<legend className='sr-only'>邀请好友人数</legend>
									{INVITE_PRESETS.map((preset) => {
										const active = preset.friends === inviteFriends;
										return (
											<button
												key={preset.friends}
												type='button'
												aria-pressed={active}
												onClick={() => setInviteFriends(preset.friends)}
												className={cn(
													'cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition-all duration-150',
													active
														? 'bg-brand text-white shadow-[0_2px_8px_-2px_rgba(0,91,255,0.45)]'
														: 'bg-white text-zinc-600 ring-1 ring-[#005bff]/15 hover:text-zinc-900 hover:ring-[#005bff]/35',
												)}
											>
												{preset.label}
											</button>
										);
									})}
								</fieldset>
							</div>

							<div className='mt-7 rounded-xl bg-white p-5 shadow-[0_2px_10px_-4px_rgba(0,91,255,0.1)] ring-1 ring-[#005bff]/12'>
								<div className='flex items-baseline justify-between gap-2'>
									<span className='text-xs font-medium text-zinc-500'>预计可免费运行</span>
									<span className='text-xs text-zinc-400 tabular-nums'>约 {freeSubDurationText}</span>
								</div>

								<div className='text-brand mt-1.5 text-[40px] leading-none font-semibold tracking-tight tabular-nums'>
									{freeDurationText}
								</div>

								<div className='mt-4'>
									<div
										aria-hidden='true'
										className='flex h-2 w-full overflow-hidden rounded-full bg-blue-100/70'
									>
										<div
											className='h-full bg-[#005bff]/45 transition-all duration-300'
											style={{ width: `${baseBarPct}%` }}
										/>
										{inviteBarPct > 0 && (
											<div
												className='h-full bg-[#005bff] transition-all duration-300'
												style={{ width: `${inviteBarPct}%` }}
											/>
										)}
									</div>
									<div className='mt-2 flex items-center justify-between text-[11px] text-zinc-400 tabular-nums'>
										<span className='inline-flex items-center gap-3'>
											<span className='inline-flex items-center gap-1'>
												<i className='inline-block size-2 rounded-full bg-[#005bff]/45' />
												首次下载登录并完成实名，赠 ¥{ZEABUR_CREDIT_CNY} 余额
											</span>
											{freeCoverage.inviteBonusCny > 0 && (
												<span className='inline-flex items-center gap-1 text-zinc-600'>
													<i className='inline-block size-2 rounded-full bg-[#005bff]' />
													邀友 +¥{freeCoverage.inviteBonusCny}
												</span>
											)}
										</span>
										<span>1 年标尺</span>
									</div>
								</div>

								<div className='mt-3.5 space-y-1.5 border-t border-zinc-100 pt-3 text-xs text-zinc-500'>
									<p className='tabular-nums'>
										首次下载登录并完成实名，赠{' '}
										<strong className='font-semibold text-zinc-800'>
											¥{ZEABUR_CREDIT_CNY} 余额
										</strong>
										{freeCoverage.inviteBonusCny > 0 ? (
											<>
												{' + '}邀请奖励{' '}
												<strong className='font-semibold text-zinc-800'>
													¥{freeCoverage.inviteBonusCny}
												</strong>
											</>
										) : null}
										{' · '}邀友无上限，好友完成首登实名后双方实时到账
									</p>
									<p className='flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-zinc-500'>
										<span>在 Sealos 左下角点头像 →「邀请好友」复制专属链接</span>
										<Link
											href={ZEABUR_MIGRATION_DOWNLOADS_HREF}
											className='group inline-flex shrink-0 items-center gap-0.5 font-medium text-[#005bff] transition-colors hover:text-[#004ce0]'
										>
											<span>前往下载</span>
											<span
												aria-hidden='true'
												className='transition-transform duration-150 group-hover:translate-x-0.5'
											>
												→
											</span>
										</Link>
									</p>
								</div>
							</div>
						</div>
					</div>
				</div>
			</div>
		</section>
	);
}
