import type { StaticImageData } from 'next/image';
import { KafkaIcon, MilvusIcon, MongodbIcon, MysqlIcon, PostgresIcon, RedisIcon } from '@/assets/app-icons';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';

const databases: Array<{
	name: string;
	version: string;
	summary: string;
	icon: StaticImageData;
}> = [
	{
		name: 'PostgreSQL',
		version: 'v16.1',
		summary: '高可用关系型数据库',
		icon: PostgresIcon,
	},
	{
		name: 'MongoDB',
		version: 'v7.0',
		summary: '分布式文档数据库',
		icon: MongodbIcon,
	},
	{
		name: 'MySQL',
		version: 'v8.0.31',
		summary: '经典开源关系型数据库',
		icon: MysqlIcon,
	},
	{
		name: 'Redis',
		version: 'v7.0.6',
		summary: '高性能内存缓存与队列',
		icon: RedisIcon,
	},
	{
		name: 'Kafka',
		version: 'v3.3.2',
		summary: '分布式流式消息队列',
		icon: KafkaIcon,
	},
	{
		name: 'Milvus',
		version: 'v2.4.5',
		summary: 'AI 向量检索引擎',
		icon: MilvusIcon,
	},
];

type DatabasesSectionProps = {
	downloadsHref: string;
};

export function DatabasesSection({ downloadsHref }: DatabasesSectionProps) {
	return (
		<div className='flex flex-col gap-8'>
			<div className='flex flex-col justify-between gap-3 sm:flex-row sm:items-end'>
				<div className='flex flex-col gap-3'>
					<h2 className='text-xl font-medium sm:text-2xl'>支持的数据库</h2>
					<p className='text-muted-foreground text-xs sm:text-base'>
						从关系型数据库到向量检索，从缓存中间件到消息队列，覆盖 AI 应用与微服务架构的主流存储需求。
					</p>
				</div>
				<Link
					href={downloadsHref}
					data-track='cta_click'
					data-track-label='database_engines_download'
					className='text-brand shrink-0 text-sm font-medium hover:underline'
				>
					下载 Sealos 一键创建 →
				</Link>
			</div>

			<div className='grid grid-cols-2 gap-6 sm:grid-cols-3 xl:grid-cols-6'>
				{databases.map((db) => (
					<div
						key={db.name}
						className='relative flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white'
					>
						<div className='flex items-center gap-4 p-4'>
							<div className='flex flex-1 flex-col gap-0.5'>
								<p className='text-foreground text-base font-medium'>{db.name}</p>
								<p className='text-muted-foreground text-xs'>{db.version}</p>
							</div>
							<div className='flex size-10 items-center justify-center'>
								<Icon
									src={db.icon}
									className='size-10'
								/>
							</div>
						</div>
						<div className='border-t border-zinc-100 bg-zinc-50/70 px-4 py-2.5'>
							<p className='text-muted-foreground text-xs'>{db.summary}</p>
						</div>
					</div>
				))}
			</div>
		</div>
	);
}
