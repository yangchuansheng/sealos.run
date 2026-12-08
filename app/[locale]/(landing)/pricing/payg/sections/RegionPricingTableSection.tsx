import { PricetagIcon } from '@/assets/icons';
import { Badge } from '@/libs/components/ui/badge';
import { Icon } from '@/libs/components/ui/icon';
import {
	formatUnitPriceCny,
	getLowestCpuRegion,
	regions,
	unitPricesByRegion,
	unitPriceTable,
} from '../utils/payg.config';

export function RegionPricingTableSection() {
	const lowestCpuRegionId = getLowestCpuRegion().regionId;

	return (
		<div className='flex flex-col gap-6'>
			<div className='flex flex-col gap-2'>
				<div className='flex items-center gap-3'>
					<div className='text-brand size-6'>
						<Icon
							src={PricetagIcon}
							className='size-full'
						/>
					</div>
					<h2 className='text-2xl font-semibold text-zinc-900 sm:text-3xl'>
						各可用区资源<span className='text-brand'>单价</span>
					</h2>
				</div>
				<p className='text-muted-foreground text-sm sm:text-base'>
					不同可用区按底层云厂商资源独立计费，可根据目标用户地域与成本预算自由选择。
				</p>
			</div>

			<div className='overflow-x-auto rounded-lg border border-zinc-200 bg-white'>
				<table className='w-full min-w-[680px] border-collapse text-left text-sm'>
					<thead>
						<tr className='border-b border-zinc-200 bg-zinc-50 text-zinc-600'>
							<th
								scope='col'
								className='px-4 py-3.5 font-medium'
							>
								可用区
							</th>
							<th
								scope='col'
								className='px-4 py-3.5 font-medium'
							>
								云厂商
							</th>
							{unitPriceTable.map((column) => (
								<th
									key={column.key}
									scope='col'
									className='px-4 py-3.5 text-right font-medium'
								>
									{column.name}
									<span className='text-muted-foreground ml-1 text-xs font-normal'>
										（{column.unit}）
									</span>
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						{regions.map((region) => {
							const prices = unitPricesByRegion[region.id];
							const isLowestCpu = region.id === lowestCpuRegionId;
							return (
								<tr
									key={region.id}
									className='border-b border-zinc-100 last:border-b-0'
								>
									<th
										scope='row'
										className='px-4 py-4 font-medium text-zinc-900'
									>
										<div className='flex items-center gap-2'>
											<span>{region.label}</span>
											{isLowestCpu && (
												<Badge
													variant='outline'
													className='border-brand/40 text-brand text-xs font-normal'
												>
													性价比优选
												</Badge>
											)}
										</div>
									</th>
									<td className='px-4 py-4 text-zinc-700'>
										<div className='flex items-center gap-2'>
											<Icon
												src={region.vendorIcon}
												className='size-4 shrink-0'
												alt={`${region.vendor} icon`}
											/>
											<span>{region.vendor}</span>
										</div>
									</td>
									{unitPriceTable.map((column) => (
										<td
											key={column.key}
											className='px-4 py-4 text-right font-mono text-zinc-900'
										>
											{formatUnitPriceCny(column.get(prices))}
										</td>
									))}
								</tr>
							);
						})}
					</tbody>
				</table>
			</div>
		</div>
	);
}
