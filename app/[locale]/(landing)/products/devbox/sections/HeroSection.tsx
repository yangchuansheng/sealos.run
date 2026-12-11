import Image from 'next/image';
import {
	ClaudeCodeIcon,
	EchoIcon,
	GolangIcon,
	JavaIcon,
	McpIcon,
	NextjsIcon,
	NodejsIcon,
	PythonIcon,
	SpringbootIcon,
	UbuntuIcon,
} from '@/assets/app-icons';
import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { HeroBgImage } from '../assets';

type HeroSectionProps = {
	downloadsHref: string;
	docHref: string;
};

export function HeroSection({ downloadsHref, docHref }: HeroSectionProps) {
	const languages = [
		{ name: 'Claude Code', icon: ClaudeCodeIcon },
		{ name: 'Python', icon: PythonIcon },
		{ name: 'Java', icon: JavaIcon },
		{ name: 'Go', icon: GolangIcon },
		{ name: 'Echo', icon: EchoIcon },
		{ name: 'Node.js', icon: NodejsIcon },
		{ name: 'Next.js', icon: NextjsIcon },
		{ name: 'MCP', icon: McpIcon },
		{ name: 'Spring Boot', icon: SpringbootIcon },
		{ name: 'Ubuntu', icon: UbuntuIcon },
	];

	return (
		<div className='relative flex flex-col gap-16 py-12'>
			<div className='pointer-events-none absolute -z-10 h-full w-full'>
				<Image
					alt=''
					src={HeroBgImage}
					className='overflow-visible object-cover object-[0_-12rem]'
					fill
				/>
			</div>

			<div className='relative flex min-h-80 flex-col gap-12 lg:min-h-192 lg:flex-row'>
				{/* Text Content */}
				<div className='flex flex-1 flex-col gap-6'>
					<h1 className='text-4xl font-semibold lg:text-5xl'>
						集开发、测试、上线于一体的
						<span className='text-brand'>云开发平台</span>
					</h1>
					<div className='text-muted-foreground gap-2 text-lg'>
						「内置主流语言框架」 「云端环境隔离」 「自动构建镜像」 「一键发布上线」
					</div>
					<div className='flex flex-col items-start gap-2.5 pt-2'>
						<div className='flex flex-wrap items-center gap-4'>
							<Link
								href={downloadsHref}
								data-track='cta_click'
								data-track-label='devbox_hero_download'
								className='bg-[#171717] hover:bg-black active:bg-black inline-flex h-12 items-center justify-center rounded-full px-7 text-base font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
							>
								下载 Sealos
							</Link>
							<LandingOutlineButton
								href={docHref}
								size='lg'
								borderStyle='dashed'
								showIcon={false}
								data-track='cta_click'
								data-track-label='devbox_hero_docs'
							>
								查看文档
							</LandingOutlineButton>
						</div>
						<p className='text-muted-foreground text-xs'>首次下载登录并完成实名，赠 ¥10 余额</p>
					</div>
				</div>
			</div>

			{/* Bottom: Supported Languages */}
			<div className='flex w-full flex-col items-center gap-6 md:flex-row md:gap-12'>
				<p className='text-muted-foreground w-fit text-center text-base text-nowrap'>支持主流编程语言与框架</p>
				<div className='flex w-full flex-wrap items-center justify-center gap-6 lg:gap-8'>
					{languages.map((lang) => (
						<div
							key={lang.name}
							className='flex flex-col items-center gap-2'
						>
							<div className='flex size-12 items-center justify-center saturate-0'>
								<Icon
									src={lang.icon}
									className='size-12'
								/>
							</div>
							<p className='text-muted-foreground text-xs'>{lang.name}</p>
						</div>
					))}
				</div>
			</div>
		</div>
	);
}
