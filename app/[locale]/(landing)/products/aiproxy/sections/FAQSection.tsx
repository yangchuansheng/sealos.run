import { getAiproxyModels } from '@/libs/aiproxy/utils';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/libs/components/ui/accordion';

const AIPROXY_MODEL_COUNT = getAiproxyModels().length;

export const faqs = [
	{
		question: '目前支持哪些主流模型？是否包含海外模型？',
		answer: `国内站 AI Proxy 已收录 ${AIPROXY_MODEL_COUNT} 款主流模型，包括 deepseek-v3.2、deepseek-reasoner、qwen3-max、qwen3-coder-plus、kimi-k2.5、glm-4.5-air、Doubao-1.5-pro-32k、MiniMax-M2.1 等多模态模型，完整清单可在上方模型广场查看。受区域合规要求影响，Claude、GPT 等海外模型请访问 Sealos.io。`,
		answerContent: (
			<>
				国内站 AI Proxy 已收录 {AIPROXY_MODEL_COUNT} 款主流模型，包括{' '}
				<code className='font-mono text-xs'>deepseek-v3.2</code>、
				<code className='font-mono text-xs'>deepseek-reasoner</code>、
				<code className='font-mono text-xs'>qwen3-max</code>、
				<code className='font-mono text-xs'>qwen3-coder-plus</code>、
				<code className='font-mono text-xs'>kimi-k2.5</code>、
				<code className='font-mono text-xs'>glm-4.5-air</code>、
				<code className='font-mono text-xs'>Doubao-1.5-pro-32k</code> 与{' '}
				<code className='font-mono text-xs'>MiniMax-M2.1</code>{' '}
				等多模态模型，完整清单可在上方模型广场查看。受区域合规要求影响，Claude、GPT 等海外模型请访问{' '}
				<a
					href='https://sealos.io'
					target='_blank'
					rel='nofollow noopener noreferrer'
					className='text-brand underline underline-offset-2'
				>
					Sealos.io
				</a>
				。
			</>
		),
	},
	{
		question: '如何接入？需要修改现有代码吗？',
		answer: '完全兼容 OpenAI 接口标准。您只需将现有代码或客户端（如 LangChain、NextChat）中的 BASE_URL 替换为 Sealos 的接口地址，并填入 Sealos API Key 即可零代码改动完成迁移。',
	},
	{
		question: '国内网络能直接访问吗？',
		answer: '支持国内直连，无需额外配置代理。Sealos AI Proxy 在国内多区域部署接入节点并自动优化路由，保障低延迟与高稳定的 API 调用体验。',
	},
	{
		question: '并发量有限制吗？适合生产环境吗？',
		answer: '支持生产级高并发调用，按实际 Token 用量统一计费与监控，无论是个人调试还是企业生产环境均可稳定接入。',
	},
];

export function FAQSection() {
	return (
		<div className='flex flex-col items-stretch gap-12 lg:flex-row'>
			<div className='flex min-h-full flex-1 flex-col gap-3'>
				<h2 className='text-4xl font-semibold'>
					常见问题 <span className='text-brand'>(FAQ)</span>
				</h2>
			</div>

			<div className='max-w-2xl shrink-0 lg:ml-auto lg:w-1/2'>
				<Accordion
					type='single'
					collapsible
					className='w-full'
				>
					{faqs.map((faq, index) => (
						<AccordionItem
							key={faq.question}
							value={`faq-${index}`}
						>
							<AccordionTrigger className='text-left'>
								<span className='text-base font-medium'>{faq.question}</span>
							</AccordionTrigger>
							<AccordionContent>
								<p className='text-muted-foreground text-sm'>{faq.answerContent ?? faq.answer}</p>
							</AccordionContent>
						</AccordionItem>
					))}
				</Accordion>
			</div>
		</div>
	);
}
