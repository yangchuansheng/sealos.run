export const SITE_URL = 'https://sealos.cn';
export const SITE_DOMAIN = 'sealos.cn';
export const SITE_NAME = 'Sealos';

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
