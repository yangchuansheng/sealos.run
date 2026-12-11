import { Link } from '@/libs/i18n/navigation';
import { DEEPSEEK_HARNESS_DOWNLOADS_HREF } from '../utils/cluster.config';

export function InvitePathGuideCard() {
	return (
		<div className='mt-5 rounded-2xl border border-zinc-200/80 bg-[#fafafa] p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-8'>
			<div className='grid grid-cols-1 items-center gap-7 lg:grid-cols-12 lg:gap-8'>
				{/* Left: 3-step instructions */}
				<div className='lg:col-span-7'>
					<span className='inline-flex items-center gap-1.5 rounded-full border border-zinc-200/85 bg-white px-3 py-1 text-xs font-medium text-zinc-600 shadow-[0_1px_2px_rgba(0,0,0,0.02)]'>
						<svg
							aria-hidden='true'
							viewBox='0 0 16 16'
							width='13'
							height='13'
							fill='none'
							stroke='currentColor'
							strokeWidth='1.5'
							strokeLinecap='round'
							strokeLinejoin='round'
							className='text-[#005bff]'
						>
							<rect
								x='2'
								y='5.5'
								width='12'
								height='3'
								rx='0.75'
							/>
							<path d='M3.25 8.5V13a1 1 0 0 0 1 1h7.5a1 1 0 0 0 1-1V8.5' />
							<path d='M8 5.5V14' />
							<path d='M8 5.5H5.5a1.5 1.5 0 1 1 0-3C7.25 2.5 8 5.5 8 5.5Z' />
							<path d='M8 5.5h2.5a1.5 1.5 0 1 0 0-3C8.75 2.5 8 5.5 8 5.5Z' />
						</svg>
						如何获取你的专属邀请链接
					</span>

					<h3 className='text-foreground mt-3.5 text-lg leading-snug font-semibold tracking-tight sm:text-xl'>
						在 Sealos 左下角，3 步拿到邀请链接
					</h3>
					<p className='mt-1.5 text-sm leading-relaxed text-zinc-500'>
						客户端内直接复制专属链接，并可随时查看已邀请人数与奖励到账数据。
					</p>

					<ol className='mt-5 space-y-3'>
						<li className='flex items-start gap-3'>
							<span className='mt-0.5 inline-flex size-5.5 shrink-0 items-center justify-center rounded-full bg-white text-xs font-semibold text-zinc-700 ring-1 ring-zinc-200/90 tabular-nums'>
								1
							</span>
							<p className='text-sm leading-relaxed text-zinc-600'>
								<strong className='font-medium text-zinc-900'>打开并登录 Sealos</strong>
								，首次下载登录并完成实名，赠 ¥10 余额。
							</p>
						</li>
						<li className='flex items-start gap-3'>
							<span className='mt-0.5 inline-flex size-5.5 shrink-0 items-center justify-center rounded-full bg-[#eef4ff] text-xs font-semibold text-[#005bff] ring-1 ring-[#005bff]/25 tabular-nums'>
								2
							</span>
							<p className='text-sm leading-relaxed text-zinc-600'>
								<strong className='font-medium text-zinc-900'>点击左下角头像</strong>
								，在弹出的菜单中选择带「奖励」标记的{' '}
								<strong className='font-medium text-zinc-900'>「邀请好友」</strong>。
							</p>
						</li>
						<li className='flex items-start gap-3'>
							<span className='mt-0.5 inline-flex size-5.5 shrink-0 items-center justify-center rounded-full bg-white text-xs font-semibold text-zinc-700 ring-1 ring-zinc-200/90 tabular-nums'>
								3
							</span>
							<p className='text-sm leading-relaxed text-zinc-600'>
								<strong className='font-medium text-zinc-900'>复制专属邀请链接发给同学</strong>
								，好友注册并完成首登实名后，双方各得 ¥5 邀请奖励且邀请人数无上限。
							</p>
						</li>
					</ol>

					<div className='mt-5'>
						<Link
							href={DEEPSEEK_HARNESS_DOWNLOADS_HREF}
							className='group inline-flex items-center gap-1 text-xs font-medium text-[#005bff] transition-colors hover:text-[#004ce0]'
						>
							<span>还没有安装 Sealos？前往下载</span>
							<span
								aria-hidden='true'
								className='transition-transform duration-150 group-hover:translate-x-0.5'
							>
								→
							</span>
						</Link>
					</div>
				</div>

				{/* Right: Sanitized Sealos bottom-left menu illustration */}
				<div
					aria-hidden='true'
					className='lg:col-span-5'
				>
					<div className='mx-auto w-full max-w-[320px] rounded-2xl border border-zinc-200/80 bg-[#f4f4f5] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]'>
						{/* Popped-up account menu */}
						<div className='rounded-xl border border-zinc-200/85 bg-white p-2 shadow-[0_12px_28px_-10px_rgba(0,0,0,0.12)]'>
							{/* Workspace row */}
							<div className='flex items-center justify-between px-2 py-1.5'>
								<div className='flex items-center gap-2.5'>
									<span className='flex size-7 items-center justify-center rounded-lg bg-[#5b67ea] text-xs font-semibold text-white'>
										P
									</span>
									<div className='leading-tight'>
										<div className='text-[12px] font-semibold text-zinc-900'>private team</div>
										<div className='text-[10px] text-zinc-400'>Owner</div>
									</div>
								</div>
								<svg
									aria-hidden='true'
									viewBox='0 0 12 12'
									width='12'
									height='12'
									fill='none'
									stroke='currentColor'
									strokeWidth='1.5'
									strokeLinecap='round'
									strokeLinejoin='round'
									className='text-zinc-300'
								>
									<path d='m4.5 2.5 3.5 3.5-3.5 3.5' />
								</svg>
							</div>

							<div className='my-1 border-t border-zinc-100' />

							<div className='space-y-0.5 text-[12px]'>
								{/* Balance row */}
								<div className='flex items-center justify-between rounded-lg px-2 py-1.5 text-zinc-500'>
									<span className='inline-flex items-center gap-2'>
										<svg
											aria-hidden='true'
											viewBox='0 0 16 16'
											width='13'
											height='13'
											fill='none'
											stroke='currentColor'
											strokeWidth='1.4'
											strokeLinecap='round'
											strokeLinejoin='round'
											className='text-zinc-400'
										>
											<rect
												x='2'
												y='3.5'
												width='12'
												height='9'
												rx='1.5'
											/>
											<path d='M10.5 8h3.5' />
										</svg>
										<span>余额</span>
									</span>
									<span className='text-[11px] text-zinc-400 tabular-nums'>¥ 10.00 ↗</span>
								</div>

								{/* Settings row */}
								<div className='flex items-center justify-between rounded-lg px-2 py-1.5 text-zinc-500'>
									<span className='inline-flex items-center gap-2'>
										<svg
											aria-hidden='true'
											viewBox='0 0 16 16'
											width='13'
											height='13'
											fill='none'
											stroke='currentColor'
											strokeWidth='1.4'
											strokeLinecap='round'
											strokeLinejoin='round'
											className='text-zinc-400'
										>
											<circle
												cx='8'
												cy='8'
												r='2.25'
											/>
											<path d='M8 2.25v1.5M8 12.25v1.5M2.25 8h1.5M12.25 8h1.5M3.9 3.9l1.1 1.1M11 11l1.1 1.1M12.1 3.9 11 5M5 11l-1.1 1.1' />
										</svg>
										<span>设置</span>
									</span>
								</div>

								{/* Highlighted Invite Friends row */}
								<div className='flex items-center justify-between rounded-lg bg-[#eef4ff] px-2 py-1.5 ring-1 ring-[#005bff]/30'>
									<span className='inline-flex items-center gap-2'>
										<svg
											aria-hidden='true'
											viewBox='0 0 16 16'
											width='13'
											height='13'
											fill='none'
											stroke='currentColor'
											strokeWidth='1.5'
											strokeLinecap='round'
											strokeLinejoin='round'
											className='text-[#005bff]'
										>
											<rect
												x='2'
												y='5.5'
												width='12'
												height='3'
												rx='0.75'
											/>
											<path d='M3.25 8.5V13a1 1 0 0 0 1 1h7.5a1 1 0 0 0 1-1V8.5' />
											<path d='M8 5.5V14' />
											<path d='M8 5.5H5.5a1.5 1.5 0 1 1 0-3C7.25 2.5 8 5.5 8 5.5Z' />
											<path d='M8 5.5h2.5a1.5 1.5 0 1 0 0-3C8.75 2.5 8 5.5 8 5.5Z' />
										</svg>
										<span className='font-semibold text-zinc-900'>邀请好友</span>
										<span className='rounded-md bg-[#dbeafe] px-1.5 py-0.5 text-[10px] leading-none font-medium text-[#005bff]'>
											奖励
										</span>
									</span>
									<span className='rounded-full bg-[#171717] px-1.5 py-0.5 text-[10px] leading-none font-medium text-white'>
										② 点击
									</span>
								</div>

								{/* Language row */}
								<div className='flex items-center justify-between rounded-lg px-2 py-1.5 text-zinc-400'>
									<span className='inline-flex items-center gap-2'>
										<svg
											aria-hidden='true'
											viewBox='0 0 16 16'
											width='13'
											height='13'
											fill='none'
											stroke='currentColor'
											strokeWidth='1.4'
											strokeLinecap='round'
											strokeLinejoin='round'
										>
											<circle
												cx='8'
												cy='8'
												r='5.5'
											/>
											<path d='M2.7 8h10.6M8 2.5c1.6 1.7 1.6 9.3 0 11M8 2.5c-1.6 1.7-1.6 9.3 0 11' />
										</svg>
										<span>界面语言</span>
									</span>
									<svg
										aria-hidden='true'
										viewBox='0 0 12 12'
										width='12'
										height='12'
										fill='none'
										stroke='currentColor'
										strokeWidth='1.5'
										strokeLinecap='round'
										strokeLinejoin='round'
										className='text-zinc-300'
									>
										<path d='m4.5 2.5 3.5 3.5-3.5 3.5' />
									</svg>
								</div>
							</div>
						</div>

						{/* Bottom-left sidebar account bar */}
						<div className='mt-2.5 flex items-center justify-between rounded-xl bg-zinc-200/75 px-2.5 py-2 ring-1 ring-[#005bff]/30'>
							<div className='flex items-center gap-2'>
								<span className='relative flex size-6 items-center justify-center rounded-full bg-zinc-300 text-[11px] font-semibold text-zinc-700'>
									S
									<span className='absolute -right-0.5 -bottom-0.5 size-2 rounded-full bg-amber-400 ring-2 ring-zinc-200' />
								</span>
								<span className='text-[12px] font-medium text-zinc-700'>你的账号</span>
								<span className='rounded-full bg-[#171717] px-1.5 py-0.5 text-[10px] leading-none font-medium text-white'>
									① 点头像
								</span>
							</div>
							<svg
								aria-hidden='true'
								viewBox='0 0 16 16'
								width='14'
								height='14'
								fill='none'
								stroke='currentColor'
								strokeWidth='1.4'
								strokeLinecap='round'
								strokeLinejoin='round'
								className='text-zinc-500'
							>
								<path d='M4.5 6.5a3.5 3.5 0 0 1 7 0c0 2.5 1 3.5 1.5 4H3c.5-.5 1.5-1.5 1.5-4Z' />
								<path d='M6.7 12.5a1.5 1.5 0 0 0 2.6 0' />
							</svg>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
