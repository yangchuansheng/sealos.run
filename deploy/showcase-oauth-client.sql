-- 在云平台全局库注册官网（sealos.run + sealos.cn）为 PUBLIC OAuth2 客户端。
-- 目标库：全局 CockroachDB（OAuthClient 表在全局库；授权码服务 desktop.auth.oauth2idp 需已开启）。
-- 第三条回调是不带端口的本机回环地址，专供本机联调：授权端点对 127.0.0.1 的 http 回调允许任意端口。
-- 幂等：可重复执行；重复执行会按 clientId 覆盖回调、授权类型、名称与 logo。
-- 同意页会向登录用户展示 `name` 与 `logoUrl`。
-- 回滚：delete from "OAuthClient" where "clientId" = 'sealos-run';

-- logoUrl 用 hzh 云桌面对外提供的 logo（站点自身的 /sealos.svg 曾被 i18n 中间件拦截返回 404，
-- 仓库已修复该匹配规则；若站点静态资源域名可用，也可换回 https://sealos.cn/sealos.svg）。
begin;

insert into "OAuthClient" ("clientId", "clientType", "allowedGrantTypes", "redirectUris", "name", "logoUrl", "updatedAt")
values (
  'sealos-run',
  'PUBLIC',
  array['authorization_code', 'refresh_token'],
  array[
    'https://sealos.run/api/showcase/auth/callback',
    'https://sealos.cn/api/showcase/auth/callback',
    'http://127.0.0.1/api/showcase/auth/callback'
  ],
  'Sealos 官网',
  'https://hzh.sealos.run/logo.svg',
  now()
)
on conflict ("clientId") do update set
  "clientType" = excluded."clientType",
  "allowedGrantTypes" = excluded."allowedGrantTypes",
  "redirectUris" = excluded."redirectUris",
  "name" = excluded."name",
  "logoUrl" = excluded."logoUrl",
  "updatedAt" = now();

select "clientId", "clientType", "allowedGrantTypes", "redirectUris", "name", "logoUrl"
from "OAuthClient"
where "clientId" = 'sealos-run';

commit;
