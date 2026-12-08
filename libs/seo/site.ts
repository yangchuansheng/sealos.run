export const SITE_URL = 'https://sealos.cn';
export const SEALOS_GLOBAL_URL = 'https://sealos.io';
export const SITE_DOMAIN = 'sealos.cn';
export const SITE_NAME = 'Sealos';
export const DEFAULT_OG_IMAGE_PATH = '/images/og-default.png';
export const DEFAULT_OG_IMAGE_URL = `${SITE_URL}${DEFAULT_OG_IMAGE_PATH}`;
export const DEFAULT_OG_IMAGE = {
	url: DEFAULT_OG_IMAGE_URL,
	width: 1200,
	height: 630,
	alt: 'Sealos - 以 Kubernetes 为内核的云操作系统',
} as const;

export const ORGANIZATION_SAME_AS = [
	'https://github.com/labring/sealos',
	'https://space.bilibili.com/1803388873',
	'https://mp.weixin.qq.com/s/kDOR9YmlpwRByYBhSH_bQA',
] as const;

export function buildCanonicalUrl(pathname: string): string {
	const normalized = pathname.replace(/^\/+|\/+$/g, '');
	return normalized ? `${SITE_URL}/${normalized}` : SITE_URL;
}

export function serializeJsonLd(value: unknown): string {
	return JSON.stringify(value).replace(/</gu, '\\u003c');
}
