'use client';

import React from 'react';
import { Link } from '@/libs/i18n/navigation';
import {
	calculateStudentFreeCoverage,
	calculateTierCost,
	DAFEIYU_CREDIT_CNY,
	DAFEIYU_INVITE_BONUS_CNY,
	DAFEIYU_TIERS,
	type DafeiyuTierId,
	DOMESTIC_REGION_IDS,
	DOMESTIC_REGION_META,
	type DomesticRegionId,
} from '@/libs/pricing/deepseek-harness';
import { formatCny } from '@/libs/pricing/payg-prices';
import { cn } from '@/libs/utils/styling';
import { EstimatePriceBadge } from '../../_shared/EstimatePriceBadge';
import { InvitePathGuideCard } from './InvitePathGuideCard';

const INVITE_PRESETS = [
	{ friends: 0, label: '仅首登' },
	{ friends: 1, label: '邀 1 人' },
	{ friends: 2, label: '邀 2 人' },
	{ friends: 4, label: '邀 4 人' },
	{ friends: 8, label: '邀 8 人' },
] as const;

export interface CostEstimatorClientProps {
	tierId?: DafeiyuTierId;
	onTierChange?: (nextTier: DafeiyuTierId) => void;
}

export function CostEstimatorClient({ tierId: controlledTierId, onTierChange }: CostEstimatorClientProps) {
	const [regionId, setRegionId] = React.useState<DomesticRegionId>('bja');
	const [internalTierId, setInternalTierId] = React.useState<DafeiyuTierId>('astrbot-basic');
	const [inviteFriends, setInviteFriends] = React.useState<number>(2);

	const tierId = controlledTierId ?? internalTierId;
	const setTierId = React.useCallback(
		(next: DafeiyuTierId) => {
			if (onTierChange) {
				onTierChange(next);
			} else {
				setInternalTierId(next);
			}
		},
		[onTierChange],
	);

	React.useEffect(() => {
		const syncFromHash = () => {
			if (window.location.hash === '#maibot') {
				setTierId('maibot-companion');
			}
		};
		syncFromHash();
		window.addEventListener('hashchange', syncFromHash);
		return () => window.removeEventListener('hashchange', syncFromHash);
	}, [setTierId]);

	const breakdown = React.useMemo(() => calculateTierCost(tierId, regionId), [tierId, regionId]);
	const freeCoverage = React.useMemo(
		() => calculateStudentFreeCoverage(breakdown.dailyAverage, inviteFriends),
		[breakdown.dailyAverage, inviteFriends],
	);

	const freeDurationText =
		freeCoverage.totalMonths >= 1.5
			? `${freeCoverage.totalMonths.toFixed(1)} 个月`
			: `${freeCoverage.totalDays} 天`;

	const memoryText =
		breakdown.tier.memoryGiB < 1
			? `${Math.round(breakdown.tier.memoryGiB * 1024)}Mi`
			: Number.isInteger(breakdown.tier.memoryGiB)
				? `${breakdown.tier.memoryGiB}Gi`
				: `${Math.round(breakdown.tier.memoryGiB * 1024)}Mi`;

	const specChips = [
		`${breakdown.tier.cpuCores} 核 CPU`,
		`${memoryText} 内存`,
		`${breakdown.tier.storageGiB}Gi 持久卷`,
	];

	const targetScaleMonths = 12;
	const baseCoverageMonths = breakdown.creditCoverageDays / 30;
	const baseBarPct = Math.min(100, (baseCoverageMonths / targetScaleMonths) * 100);
	const totalBarPct = Math.min(100, (freeCoverage.totalMonths / targetScaleMonths) * 100);
	const inviteBarPct = Math.max(0, totalBarPct - baseBarPct);

	const milestoneLabel =
		freeCoverage.totalMonths >= 12
			? '覆盖超 1 年'
			: freeCoverage.totalMonths >= 4
				? '轻松覆盖一学期'
				: freeCoverage.totalMonths >= 2
					? '畅玩 2 个月+'
					: null;

	return (
		<div className='mt-10 w-full'>
			{/* Clean Tier Tabs */}
			<fieldset
				id='maibot'
				className='m-0 flex scroll-mt-24 flex-wrap items-center justify-center gap-2 border-0 p-0'
			>
				<legend className='sr-only'>配置档位</legend>
				{DAFEIYU_TIERS.map((tier) => {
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
							<span className='text-sm font-semibold text-zinc-800'>{breakdown.tier.shortLabel}</span>
							<fieldset className='m-0 inline-flex items-center gap-0.5 rounded-full bg-white p-0.5 shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)] ring-1 ring-zinc-200/80'>
								<legend className='sr-only'>可用区</legend>
								{DOMESTIC_REGION_IDS.map((id) => {
									const meta = DOMESTIC_REGION_META[id];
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
											{meta.label.replace('可用区', '')}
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
							预估 <span data-cost-kpi-value='daily'>{formatCny(breakdown.dailyAverage)}</span> / 天 ·
							首次下载登录并完成实名，赠 ¥{DAFEIYU_CREDIT_CNY} 余额，可用约{' '}
							<span data-cost-kpi-value='days'>{breakdown.creditCoverageDays}</span> 天
						</p>

						<div className='mt-4 flex flex-wrap gap-1.5'>
							{specChips.map((chip) => (
								<span
									key={chip}
									className='inline-flex items-center rounded-md border border-zinc-200/80 bg-white px-2.5 py-1 text-xs font-medium text-zinc-600 tabular-nums'
								>
									{chip}
								</span>
							))}
						</div>
					</div>

					<dl className='mt-6 space-y-2.5 border-t border-zinc-200/80 pt-5 text-sm'>
						<div className='flex items-center justify-between'>
							<dt className='text-zinc-500'>算力与持久存储（720h）</dt>
							<dd className='text-foreground font-medium tabular-nums'>
								预估 {formatCny(breakdown.computeAndStorageMonthly)} 起 / 月
							</dd>
						</div>
						<div className='flex items-center justify-between'>
							<dt className='text-zinc-500'>公网 HTTPS 域名</dt>
							<dd className='font-medium text-emerald-600 tabular-nums'>
								{formatCny(breakdown.portMonthly)} / 月
							</dd>
						</div>
						<div className='flex items-center justify-between'>
							<dt className='text-zinc-500'>大模型 API</dt>
							<dd className='text-zinc-700'>Sealos AI 网关 / DeepSeek 官方 Key</dd>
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

				{/* Right: Student Free Invite Calculator */}
				<div className='relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#005bff]/15 bg-linear-to-b from-[#f6f9ff] to-[#eef4ff]/65 p-7 shadow-[0_1px_2px_rgba(0,91,255,0.04)] sm:p-8'>
					<div>
						<div className='flex flex-wrap items-center justify-between gap-2'>
							<span className='text-brand inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-medium shadow-[0_1px_2px_rgba(0,91,255,0.06)] ring-1 ring-[#005bff]/15'>
								<span
									aria-hidden='true'
									className='bg-brand size-1.5 rounded-full'
								/>
								学生党免单计算器
							</span>
							{milestoneLabel && (
								<span className='rounded-full bg-[#005bff]/10 px-2.5 py-0.5 text-xs font-medium text-[#005bff]'>
									{milestoneLabel}
								</span>
							)}
						</div>

						<h3 className='text-foreground mt-4 text-xl leading-snug font-semibold tracking-tight'>
							首次下载登录并完成实名，赠{' '}
							<span className='text-brand tabular-nums'>¥{DAFEIYU_CREDIT_CNY}</span> 余额；每邀 1
							位同学各得 <span className='text-brand tabular-nums'>¥{DAFEIYU_INVITE_BONUS_CNY}</span>{' '}
							邀请奖励
						</h3>

						<div className='mt-5 flex flex-wrap gap-2'>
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
						</div>
					</div>

					<div className='mt-7 rounded-xl bg-white p-5 shadow-[0_2px_10px_-4px_rgba(0,91,255,0.1)] ring-1 ring-[#005bff]/12'>
						<div className='flex items-baseline justify-between gap-2'>
							<span className='text-xs font-medium text-zinc-500'>预计可免费挂机</span>
							<span className='text-xs text-zinc-400 tabular-nums'>约 {freeCoverage.totalDays} 天</span>
						</div>

						<div className='text-brand mt-1.5 text-[40px] leading-none font-semibold tracking-tight tabular-nums'>
							{freeDurationText}
						</div>

						{/* Visual coverage bar (12-month reference scale) */}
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
										首次下载登录并完成实名，赠 ¥{DAFEIYU_CREDIT_CNY} 余额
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

						<p className='mt-3.5 border-t border-zinc-100 pt-3 text-xs text-zinc-500 tabular-nums'>
							首次下载登录并完成实名，赠{' '}
							<strong className='font-semibold text-zinc-800'>¥{DAFEIYU_CREDIT_CNY} 余额</strong>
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
					</div>
				</div>
			</div>

			<InvitePathGuideCard />
		</div>
	);
}
