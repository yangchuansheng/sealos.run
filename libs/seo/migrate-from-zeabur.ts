import { calculateZeaburTierCost } from '../pricing/migrate-from-zeabur.ts';
import { formatEstimatedMonthlyPrice } from '../pricing/payg-prices.ts';
import { ORGANIZATION_SAME_AS, SITE_NAME, SITE_URL } from './site.ts';

export { ORGANIZATION_SAME_AS, SITE_NAME, SITE_URL };
export const USE_CASES_PATH = '/use-cases';
export const ZEABUR_MIGRATION_PATH = '/use-cases/migrate-from-zeabur';
export const ZEABUR_MIGRATION_CANONICAL_URL = `${SITE_URL}${ZEABUR_MIGRATION_PATH}`;

const zeaburLiteBja = calculateZeaburTierCost('lite', 'bja');

export const ZEABUR_GEO_DEFINITION_BLOCK = `使用 Sealos Desktop 内置云端部署 Agent，粘贴一句 Prompt 即可将 Zeabur 共享集群、租用独立服务器或自有服务器上的应用、PostgreSQL/MySQL/Redis 数据库与持久化数据平滑迁入 Sealos：内置 BuildKit 重打私有镜像，内网隧道无损迁库并校验行数，先验临时 HTTPS 域名再切 CNAME，无月租按秒计费，北京区${formatEstimatedMonthlyPrice(zeaburLiteBja.monthlyTotal)}，支持新加坡免备案节点与微信/支付宝付款。`;
