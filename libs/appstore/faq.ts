import { APPSTORE_CATEGORY_LABELS } from './constants.ts';
import type { AppStoreTemplate } from './types.ts';

export interface AppDetailFaqItem {
	question: string;
	answer: string;
}

export interface BuildAppDetailFaqsOptions {
	isCircuitBroken?: boolean;
}

const MAX_LISTED_INPUT_KEYS = 5;
const CJK_CHAR_PATTERN = /[㐀-鿿]/u;
const ASCII_ALNUM_PATTERN = /[A-Za-z0-9]/u;

function needsSpaceBetween(left: string, right: string): boolean {
	if (!left || !right) {
		return false;
	}
	const leftChar = left.at(-1) ?? '';
	const rightChar = right.at(0) ?? '';
	return (
		(CJK_CHAR_PATTERN.test(leftChar) && ASCII_ALNUM_PATTERN.test(rightChar)) ||
		(ASCII_ALNUM_PATTERN.test(leftChar) && CJK_CHAR_PATTERN.test(rightChar))
	);
}

/**
 * Join Chinese surrounding text with an app title using CJK-Latin spacing rules
 * (space between CJK and Latin/digits, never between CJK and CJK).
 */
export function formatInlineTitlePhrase(before: string, title: string, after: string = ''): string {
	const trimmedTitle = title.trim();
	const leftSpace = needsSpaceBetween(before, trimmedTitle) ? ' ' : '';
	const rightSpace = needsSpaceBetween(trimmedTitle, after) ? ' ' : '';
	return `${before}${leftSpace}${trimmedTitle}${rightSpace}${after}`;
}

function formatInputKeyList(keys: readonly string[]): string {
	const displayed = keys.slice(0, MAX_LISTED_INPUT_KEYS);
	const formatted = displayed.join('、');
	return keys.length > MAX_LISTED_INPUT_KEYS ? `${formatted} 等 ${keys.length} 项` : formatted;
}

/**
 * Build factual, template-specific FAQs for an App Store detail page.
 * Both the visible `<AppDetailFaqSection>` and the `FAQPage` JSON-LD consume this exact list
 * so rendered copy and structured data stay in strict 1:1 parity across all templates.
 */
export function buildAppDetailFaqs(
	template: AppStoreTemplate,
	options: BuildAppDetailFaqsOptions = {},
): AppDetailFaqItem[] {
	const title = template.title.trim();
	const categoryLabel = APPSTORE_CATEGORY_LABELS[template.category];
	const isCircuitBroken = Boolean(options.isCircuitBroken);
	const inputs = template.inputs ?? [];
	const requiredInputs = inputs.filter((input) => input.required);
	const optionalInputs = inputs.filter((input) => !input.required);

	const deployAnswer = isCircuitBroken
		? `${formatInlineTitlePhrase('', title, '模板当前正在维护升级中')}，暂未开放模板一键部署。建议先下载并打开 Sealos，在应用商店的「${categoryLabel}」分类中选择同类模板，或通过自定义容器镜像快速部署替代方案。`
		: requiredInputs.length > 0
			? `下载并打开 Sealos 后，在应用商店找到${formatInlineTitlePhrase('', title, '模板')}，确认应用名称并填写 ${requiredInputs.length} 项必填参数（${formatInputKeyList(requiredInputs.map((item) => item.key))}）即可一键启动部署。Sealos 会自动拉起${formatInlineTitlePhrase('', title, '与配套依赖')}，无需手写 Docker Compose 或 Kubernetes YAML，通常 1–3 分钟即可上线访问。`
			: `下载并打开 Sealos 后，在应用商店找到${formatInlineTitlePhrase('', title, '模板')}，保留默认配置即可直接启动部署，无需手写 Docker Compose 或 Kubernetes YAML。Sealos 会自动创建${formatInlineTitlePhrase('', title, '实例与配套依赖')}，通常 1–3 分钟即可上线访问。`;

	const faqs: AppDetailFaqItem[] = [
		{
			question: formatInlineTitlePhrase('如何在 Sealos 上部署', title, '？'),
			answer: deployAnswer,
		},
		{
			question: formatInlineTitlePhrase('在 Sealos 运行', title, '如何计费？'),
			answer: `Sealos 采用按实际消耗的 CPU、内存、持久化存储与公网流量按量计费，无固定月租。首次下载登录 Sealos 并完成实名，赠 ¥10 余额，可先低成本试跑并核对${isCircuitBroken ? '同类应用的真实资源消耗' : formatInlineTitlePhrase('', title, '的真实资源消耗')}；测试完成或闲置时可随时在 Sealos 中暂停或释放实例，暂停后不再产生算力费用。`,
		},
		{
			question: isCircuitBroken
				? formatInlineTitlePhrase('', title, '这类应用部署后数据会持久化保存吗？支持自定义域名吗？')
				: formatInlineTitlePhrase('', title, '部署后数据会持久化保存吗？支持自定义域名吗？'),
			answer: isCircuitBroken
				? '会。在 Sealos 中通过容器镜像或同类模板部署时，可按应用需求挂载持久化存储卷或配套托管数据库，实例重启与升级后业务数据不会丢失。部署完成后默认分配公网 HTTPS 域名并自动签发 TLS 证书，也支持在 Sealos 中绑定自定义域名（中国大陆节点需完成 ICP 备案，暂未备案的业务可选新加坡等海外节点）。'
				: `会。Sealos 应用商店模板会按应用需求为${formatInlineTitlePhrase('', title, '挂载持久化存储卷或配套托管数据库')}，实例重启与升级后业务数据不会丢失。部署完成后默认分配公网 HTTPS 域名并自动签发 TLS 证书，也支持在 Sealos 中绑定自定义域名（中国大陆节点需完成 ICP 备案，暂未备案的业务可选新加坡等海外节点）。`,
		},
	];

	if (inputs.length > 0) {
		const orderedInputs = [...requiredInputs, ...optionalInputs];
		const keySummary = formatInputKeyList(
			orderedInputs.map((item) => (item.required ? `${item.key}（必填）` : `${item.key}（可选）`)),
		);
		const breakdown =
			requiredInputs.length > 0 && optionalInputs.length > 0
				? `包含 ${requiredInputs.length} 项必填参数与 ${optionalInputs.length} 项可选参数`
				: requiredInputs.length > 0
					? `均为必填参数（共 ${requiredInputs.length} 项）`
					: `均为可选参数（共 ${optionalInputs.length} 项，留空将沿用模板默认值）`;

		faqs.push({
			question: isCircuitBroken
				? formatInlineTitlePhrase('自建', title, '或同类应用时需要关注哪些配置参数？')
				: formatInlineTitlePhrase('部署', title, '时需要配置哪些参数？'),
			answer: isCircuitBroken
				? `${formatInlineTitlePhrase('', title, '模板配置共定义')} ${inputs.length} 项参数，${breakdown}，主要包括：${keySummary}。模板维护升级期间，若你选择下载 Sealos 并通过自定义容器镜像自行部署，也可参考这些环境变量完成初始化配置，部署后仍可在 Sealos 中调整环境变量并重启生效。`
				: `${formatInlineTitlePhrase('', title, '模板共提供')} ${inputs.length} 项可配置参数，${breakdown}，主要包括：${keySummary}。带有默认值的参数可直接沿用默认配置启动，部署完成后仍可在 Sealos 中调整环境变量并重启生效。`,
		});
	} else {
		const facts: string[] = [];
		if (template.licenseText?.trim()) {
			facts.push(`采用 ${template.licenseText.trim()} 开源许可证`);
		}
		if (template.versionText?.trim()) {
			facts.push(`当前参考上游版本 ${template.versionText.trim()}`);
		}
		const sourceParts: string[] = [];
		if (template.website?.trim()) {
			sourceParts.push(`官方网站（${template.website.trim()}）`);
		}
		if (template.github?.trim()) {
			sourceParts.push(`GitHub 仓库（${template.github.trim()}）`);
		}
		const factSentence =
			facts.length > 0
				? `${formatInlineTitlePhrase('', title, `属于「${categoryLabel}」类开源应用`)}，${facts.join('，')}。`
				: `${formatInlineTitlePhrase('', title, `属于「${categoryLabel}」类应用`)}。`;
		const sourceSentence =
			sourceParts.length > 0 ? `可通过${sourceParts.join('或')}查看完整功能说明与更新记录。` : '';

		faqs.push({
			question: formatInlineTitlePhrase('', title, '的开源协议与官方文档在哪里查看？'),
			answer: `${factSentence}${sourceSentence}${
				isCircuitBroken
					? '在 Sealos 中运行的自定义容器与同类模板均位于独立工作空间中'
					: formatInlineTitlePhrase('在 Sealos 上部署的', title, '运行在独立工作空间中')
			}，数据、配置与扩缩容均由你自己掌控。`,
		});
	}

	return faqs;
}
