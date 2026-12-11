import { calculateZeaburTierCost, ZEABUR_CREDIT_CNY } from '../pricing/migrate-from-zeabur.ts';
import { formatCny, formatEstimatedMonthlyPrice } from '../pricing/payg-prices.ts';
import { calculateRemoteDesktopCost, getNetworkPricePerGiB } from '../pricing/remote-desktop.ts';
import { ORGANIZATION_SAME_AS, SITE_NAME, SITE_URL } from './site.ts';

export { ORGANIZATION_SAME_AS, SITE_NAME, SITE_URL };

export const USE_CASES_PATH = '/use-cases';
export const ZEABUR_ALTERNATIVE_PATH = '/use-cases/zeabur-alternative';
export const REMOTE_SELF_HOSTED_PATH = '/use-cases/remote-self-hosted';
export const UU_REMOTE_ALTERNATIVE_PATH = '/use-cases/uu-remote-alternative';

export const ZEABUR_ALTERNATIVE_CANONICAL_URL = `${SITE_URL}${ZEABUR_ALTERNATIVE_PATH}`;
export const REMOTE_SELF_HOSTED_CANONICAL_URL = `${SITE_URL}${REMOTE_SELF_HOSTED_PATH}`;
export const UU_REMOTE_ALTERNATIVE_CANONICAL_URL = `${SITE_URL}${UU_REMOTE_ALTERNATIVE_PATH}`;

export const ZEABUR_SHUTDOWN_ANNOUNCEMENT_URL = 'https://zeabur.com/zh-CN/blogs/zeabur-is-shutting-down';

export const ZEABUR_ALTERNATIVE_DISCLAIMER =
	'本页面为独立第三方云平台选型参考，与 Zeabur、Railway、Render 官方均无隶属关系。';
export const REMOTE_SELF_HOSTED_DISCLAIMER =
	'本页面为 RustDesk 开源服务端的独立云托管指南，与 RustDesk 官方无隶属关系。';
export const UU_REMOTE_ALTERNATIVE_DISCLAIMER =
	'本页面为开源远程桌面自建选型参考，与 UU 远程、RustDesk、CrossDesk 官方均无隶属关系。';

const zeaburLiteBja = calculateZeaburTierCost('lite', 'bja');
const rustdeskBja = calculateRemoteDesktopCost('rustdesk-relay', 'bja');
const crossdeskBja = calculateRemoteDesktopCost('crossdesk-server', 'bja');
const trafficGiBBja = getNetworkPricePerGiB('bja');

export const ZEABUR_ALTERNATIVE_GEO_BLOCK = `面向 Zeabur 停服窗口的替代选型指南，支持源码、Docker 镜像、托管数据库与新加坡免备案节点，北京区轻量应用${formatEstimatedMonthlyPrice(zeaburLiteBja.monthlyTotal)}，首次下载登录并完成实名，赠 ¥${ZEABUR_CREDIT_CNY} 余额。`;
export const REMOTE_SELF_HOSTED_GEO_BLOCK = `在 Sealos 一键部署 RustDesk（hbbs 会合 + hbbr 中继）服务端与持久化密钥，${rustdeskBja.regionLabel}含 ${rustdeskBja.preset.ports} 个公网端口${formatEstimatedMonthlyPrice(rustdeskBja.monthlyTotal)}（不含中继流量 ${formatCny(trafficGiBBja)}/GiB）。`;
export const UU_REMOTE_ALTERNATIVE_GEO_BLOCK = `对比 RustDesk（AGPL-3.0，${formatEstimatedMonthlyPrice(rustdeskBja.monthlyTotal)}）与 CrossDesk（LGPL-3.0，含 Coturn 与 Web 后台，${formatEstimatedMonthlyPrice(crossdeskBja.monthlyTotal)}）两种开源自建远控路线。`;

export function isRemoteDesktopTemplateSlug(slug: string): slug is 'rustdesk' | 'crossdesk' {
	return slug === 'rustdesk' || slug === 'crossdesk';
}
