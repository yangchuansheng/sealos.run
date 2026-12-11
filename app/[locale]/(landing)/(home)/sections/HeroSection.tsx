import type { StaticImageData } from 'next/image';
import { AlibabaCloudIcon, GoogleCloudIcon, TencentCloudIcon, VolcanoEngineIcon } from '@/assets/app-icons';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';

const cloudProviders: Array<{ name: string; icon: StaticImageData }> = [
	{
		name: '谷歌云',
		icon: GoogleCloudIcon,
	},
	{
		name: '腾讯云',
		icon: TencentCloudIcon,
	},
	{
		name: '火山引擎',
		icon: VolcanoEngineIcon,
	},
	{
		name: '阿里云',
		icon: AlibabaCloudIcon,
	},
];

const PRODUCT_MATRIX = [
	{
		code: 'LP',
		name: '应用管理',
		desc: '容器化部署、弹性伸缩与自动 HTTPS 域名',
		href: '/products/launchpad',
	},
	{
		code: 'DB',
		name: '数据库',
		desc: 'PostgreSQL、MySQL、Redis、MongoDB 一键托管与备份',
		href: '/products/database',
	},
	{
		code: 'DX',
		name: 'DevBox',
		desc: '云端隔离开发环境，本地 IDE 直连与一键发布',
		href: '/products/devbox',
	},
	{
		code: 'OS',
		name: '对象存储',
		desc: 'S3 兼容存储与静态站点托管，按实际使用计费',
		href: '/products/oss',
	},
	{
		code: 'AI',
		name: 'AI Proxy',
		desc: '统一模型 API 网关，密钥分发与用量统计',
		href: '/products/aiproxy',
	},
	{
		code: 'AS',
		name: '应用商店',
		desc: '开源应用模板一键部署，免写 YAML',
		href: '/products/app-store',
	},
] as const;

export function HeroSection() {
	return (
		<div className='border-border bg-background relative border-b'>
			<div className='container mx-auto px-6 py-12 lg:py-16'>
				<div className='grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12'>
					<div className='flex flex-col items-start gap-4 lg:col-span-6'>
						<span className='border-brand/20 bg-brand/5 text-brand inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium'>
							Sealos 产品矩阵
						</span>
						<h1 className='text-foreground text-3xl leading-tight font-semibold tracking-tight sm:text-5xl'>
							极低运维门槛的<span className='text-brand'>应用上线平台</span>
						</h1>
						<p className='text-muted-foreground max-w-xl text-base leading-relaxed sm:text-lg'>
							在一个工作台内打通云端开发、容器部署、托管数据库、对象存储、AI
							网关与开源应用商店，按量计费、暂停不计费。
						</p>

						<div className='mt-2 flex flex-col items-start gap-2.5'>
							<Link
								href='/downloads?from=/products'
								data-track='cta_click'
								data-track-label='products_hero_download'
								className='bg-[#171717] hover:bg-black active:bg-black inline-flex h-12 items-center justify-center rounded-full px-7 text-base font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
							>
								下载 Sealos
							</Link>
							<p className='text-muted-foreground text-xs'>首次下载登录并完成实名，赠 ¥10 余额</p>
						</div>

						<div className='mt-3 flex flex-wrap items-center gap-4 pt-2'>
							{cloudProviders.map((provider) => (
								<span
									key={provider.name}
									className='text-muted-foreground flex items-center gap-2 text-xs sm:text-sm'
								>
									<Icon
										src={provider.icon}
										className='size-4 saturate-0'
									/>
									{provider.name}
								</span>
							))}
						</div>
					</div>

					<div className='lg:col-span-6'>
						<div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
							{PRODUCT_MATRIX.map((product) => (
								<Link
									key={product.href}
									href={product.href}
									data-track='cta_click'
									data-track-label={`products_hero_card_${product.code.toLowerCase()}`}
									className='border-border hover:border-brand/50 group flex flex-col gap-2 rounded-xl border bg-white p-4 transition-colors'
								>
									<div className='flex items-center justify-between gap-2'>
										<span className='bg-brand/10 text-brand inline-flex size-8 items-center justify-center rounded-lg text-xs font-semibold'>
											{product.code}
										</span>
										<span className='text-muted-foreground group-hover:text-brand text-xs font-medium transition-colors'>
											查看详情 →
										</span>
									</div>
									<h2 className='text-foreground text-base font-semibold'>{product.name}</h2>
									<p className='text-muted-foreground text-xs leading-relaxed'>{product.desc}</p>
								</Link>
							))}
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
