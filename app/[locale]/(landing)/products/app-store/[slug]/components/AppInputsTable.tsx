import type { AppStoreTemplateInput } from '@/libs/appstore/types';
import { Badge } from '@/libs/components/ui/badge';

export function AppInputsTable({ inputs }: { inputs: AppStoreTemplateInput[] }) {
	return (
		<div className='border-border border-hairline rounded-xl border bg-white p-5'>
			<h2 className='text-foreground text-base font-semibold'>部署配置参数</h2>

			{inputs.length === 0 ? (
				<p className='text-muted-foreground mt-3 text-sm leading-relaxed'>
					无需额外配置参数，打开控制台即可一键部署
				</p>
			) : (
				<div className='mt-3 overflow-x-auto'>
					<table className='w-full border-collapse text-left text-xs'>
						<thead>
							<tr className='border-border border-b-hairline text-muted-foreground border-b'>
								<th className='py-2 pr-3 font-medium'>参数</th>
								<th className='py-2 font-medium'>说明</th>
							</tr>
						</thead>
						<tbody className='divide-border divide-y'>
							{inputs.map((input) => (
								<tr
									key={input.key}
									className='align-top'
								>
									<td className='py-2.5 pr-3'>
										<div className='flex flex-col items-start gap-1'>
											<code className='bg-muted text-foreground rounded px-1.5 py-0.5 font-mono text-xs break-all'>
												{input.key}
											</code>
											<div className='flex flex-wrap items-center gap-1'>
												<span className='text-muted-foreground font-mono text-[11px]'>
													{input.type}
												</span>
												{input.required && (
													<Badge
														size='sm'
														className='text-brand rounded-sm border-none bg-blue-50 px-1.5 py-0 text-[11px]'
													>
														必填
													</Badge>
												)}
											</div>
										</div>
									</td>
									<td className='text-muted-foreground py-2.5 leading-relaxed'>
										{input.description ? (
											<p className='break-words'>{input.description}</p>
										) : (
											<p>-</p>
										)}
										{input.default !== undefined && (
											<p className='mt-1 text-zinc-600'>
												默认值：
												<code className='bg-muted rounded px-1 py-0.5 font-mono text-[11px] break-all'>
													{input.default}
												</code>
											</p>
										)}
										{input.options && input.options.length > 0 && (
											<p className='mt-1 break-words text-zinc-600'>
												可选项：{input.options.join(' / ')}
											</p>
										)}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			)}
		</div>
	);
}
