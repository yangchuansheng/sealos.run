const advantages = [
	{
		title: '免配置编排，一键拉起整套依赖',
		description: '自动初始化应用本体与数据库、缓存、对象存储等配套服务，无需手写 Docker Compose 或 YAML。',
	},
	{
		title: '自动分配公网 HTTPS 域名',
		description: '部署完成后即生成可用域名并自动签发 TLS 证书，开箱即可面向浏览器或团队共享访问。',
	},
	{
		title: '数据持久化与随时弹性扩缩',
		description: '关键数据默认挂载持久化存储卷，支持按实际 CPU 与内存消耗计费，低负载时成本可控。',
	},
	{
		title: '内置监控、日志与终端排查',
		description: '在控制台直接查看容器运行状态、实时日志与资源曲线，出现异常可快速定位与重启。',
	},
] as const;

export function WhyDeploySection({ title }: { title: string }) {
	return (
		<section className='border-border border-t-hairline mt-12 border-t pt-10'>
			<h2 className='text-foreground text-xl font-semibold sm:text-2xl'>为什么在 Sealos 上部署 {title}</h2>
			<div className='mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2'>
				{advantages.map((item) => (
					<div
						key={item.title}
						className='border-border border-hairline rounded-xl border bg-zinc-50 p-5'
					>
						<h3 className='text-foreground text-base font-medium'>{item.title}</h3>
						<p className='text-muted-foreground mt-2 text-sm leading-relaxed'>{item.description}</p>
					</div>
				))}
			</div>
		</section>
	);
}
