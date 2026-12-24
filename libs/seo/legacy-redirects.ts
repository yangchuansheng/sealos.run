export interface LegacyRedirectRule {
	readonly source: string;
	readonly destination: string;
}

const K8S_GETTING_STARTED_SLUGS = ['deploy-kubernetes', 'install-cli', 'build-ingress-cluster-image'] as const;

const K8S_SEALCTL_SLUGS = [
	'cert',
	'cri',
	'hostname',
	'hosts',
	'ipvs',
	'registry',
	'static-pod',
	'tar-and-untar',
	'token',
] as const;

const K8S_SEALOS_CLI_TOP_SLUGS = ['app-cluster-image', 'kubernetes-cluster-image'] as const;

const K8S_SEALOS_CLI_COMMAND_SLUGS = [
	'add',
	'apply',
	'build',
	'cert',
	'create',
	'delete',
	'env',
	'exec',
	'gen',
	'images',
	'inspect',
	'load',
	'login',
	'logout',
	'manifest',
	'merge',
	'pull',
	'push',
	'registry',
	'reset',
	'rmi',
	'run',
	'save',
	'scp',
	'tag',
] as const;

const K8S_ADVANCED_TOPICS_SLUGS = [
	'build-image-using-registry-sync',
	'dual-stack-cluster',
	'sealos-run',
	'template-function',
] as const;

const K8S_CLUSTER_IMAGE_SLUGS = [
	'build-image-binary',
	'build-image-go_template',
	'build-image-helm_charts',
	'build-image-image-list',
	'build-image-manifests',
	'build-image-scp_exec',
	'build-image-with-kubeadm-run-cluster',
	'build-multi-arch-image',
	'build_run_application_private_registry',
	'image-build-standardized',
] as const;

const K8S_CLUSTER_RUN_SLUGS = [
	'config-customize-app_images-config-rootfs_mage',
	'gen-apply-cluster',
	'lifecycle-management',
	'template-apply-cluster',
	'upgrade-cluster',
] as const;

const K8S_REGISTRY_SLUGS = ['sealos_sync_backup_solution', 'using_sealoshub_private_registry'] as const;

const SYSTEM_DESIGN_SLUGS = [
	'billing-system',
	'devbox-architecture',
	'monitor-system',
	'system-application',
	'system-architecture',
	'user-system',
] as const;

function mapPrefixSlugs(
	sourcePrefix: string,
	destinationPrefix: string,
	slugs: readonly string[],
): LegacyRedirectRule[] {
	return [
		{ source: sourcePrefix, destination: destinationPrefix },
		...slugs.map((slug) => ({
			source: `${sourcePrefix}/${slug}`,
			destination: `${destinationPrefix}/${slug}`,
		})),
	];
}

/**
 * Exact 1:1 legacy route redirects (zero wildcard fallback, zero 301->404).
 * Every rule is expanded to bare + `/zh` + `/en` single-hop 301 entries in `next.config.ts`
 * before the catch-all `/en/:path*` rule.
 */
export const LEGACY_EXACT_REDIRECTS: readonly LegacyRedirectRule[] = [
	// Overview legacy routes
	{
		source: '/docs/overview/about-sealos',
		destination: '/docs',
	},
	{
		source: '/docs/overview/what-is-sealos',
		destination: '/blog/what-is-sealos',
	},
	{
		source: '/docs/5.0.0',
		destination: '/docs',
	},
	{
		source: '/docs/5.0.0/Intro',
		destination: '/docs',
	},
	{
		source: '/docs/quick-start/use-database',
		destination: '/docs/guides/databases',
	},

	// K8s docs moved under /docs/advanced/k8s/*
	{
		source: '/docs/k8s',
		destination: '/docs/advanced/k8s',
	},
	{
		source: '/docs/k8s/QA',
		destination: '/docs/advanced/k8s/QA',
	},
	{
		source: '/docs/k8s/lifecycle-management',
		destination: '/docs/advanced/k8s/cluster-run/lifecycle-management',
	},
	{
		source: '/docs/k8s/lifecycle',
		destination: '/docs/advanced/k8s/cluster-run/lifecycle-management',
	},
	...mapPrefixSlugs('/docs/k8s/quick-start', '/docs/advanced/k8s/getting-started', K8S_GETTING_STARTED_SLUGS),
	{
		source: '/docs/k8s/reference',
		destination: '/docs/advanced/k8s/command-reference',
	},
	{
		source: '/docs/k8s/reference/image-cri-shim',
		destination: '/docs/advanced/k8s/command-reference/image-cri-shim',
	},
	{
		source: '/docs/k8s/reference/lvscare',
		destination: '/docs/advanced/k8s/command-reference/lvscare',
	},
	...mapPrefixSlugs('/docs/k8s/reference/sealctl', '/docs/advanced/k8s/command-reference/sealctl', K8S_SEALCTL_SLUGS),
	...mapPrefixSlugs(
		'/docs/k8s/reference/sealos',
		'/docs/advanced/k8s/command-reference/sealos-cli',
		K8S_SEALOS_CLI_TOP_SLUGS,
	),
	...mapPrefixSlugs(
		'/docs/k8s/reference/sealos/commands',
		'/docs/advanced/k8s/command-reference/sealos-cli/commands',
		K8S_SEALOS_CLI_COMMAND_SLUGS,
	),
	{
		source: '/docs/k8s/advanced-guide/image-build-standardized',
		destination: '/docs/advanced/k8s/cluster-image/image-build-standardized',
	},
	...mapPrefixSlugs('/docs/k8s/advanced-guide', '/docs/advanced/k8s/advanced-topics', K8S_ADVANCED_TOPICS_SLUGS),
	...mapPrefixSlugs('/docs/k8s/operations/build-image', '/docs/advanced/k8s/cluster-image', K8S_CLUSTER_IMAGE_SLUGS),
	...mapPrefixSlugs('/docs/k8s/operations/run-cluster', '/docs/advanced/k8s/cluster-run', K8S_CLUSTER_RUN_SLUGS),
	...mapPrefixSlugs('/docs/k8s/registry', '/docs/advanced/k8s/registry', K8S_REGISTRY_SLUGS),

	// Self-hosting docs moved 1:1 under /docs/advanced/self-hosting/*
	{
		source: '/docs/self-hosting',
		destination: '/docs/advanced/self-hosting',
	},
	{
		source: '/docs/self-hosting/install',
		destination: '/docs/advanced/self-hosting/install',
	},
	{
		source: '/docs/self-host/install',
		destination: '/docs/advanced/self-hosting/install',
	},
	{
		source: '/docs/self-hosting/install-v1',
		destination: '/docs/advanced/self-hosting/install-v1',
	},
	{
		source: '/docs/self-hosting/faq',
		destination: '/docs/advanced/self-hosting/faq',
	},

	// System design docs moved 1:1 under /docs/advanced/system-design/*
	...mapPrefixSlugs('/docs/system-design', '/docs/advanced/system-design', SYSTEM_DESIGN_SLUGS),

	// High-traffic non-doc, guide, app-store, and legacy blog redirects
	{
		source: '/blog/how-to-deploy-and-configure-flarum-using-docker',
		destination: '/products/app-store/flarum',
	},
	{
		source: '/blog/local-to-cloud-development-migration-sealos-devbox',
		destination: '/products/devbox',
	},
	{
		source: '/blog/ai-devbox-build-waf-guide',
		destination: '/products/devbox',
	},
	{
		source: '/docker',
		destination: '/docs/getting-started/deploy-docker-image',
	},
	{
		source: '/price',
		destination: '/pricing/payg',
	},
	{
		source: '/case',
		destination: '/showcase',
	},
	{
		source: '/docs/guides/fundamentals/deploy',
		destination: '/docs/getting-started/deploy-docker-image',
	},
	{
		source: '/docs/guides/fundamentals/develop',
		destination: '/docs/guides/devbox',
	},
	{
		source: '/docs/guides/fundamentals/create-a-project',
		destination: '/docs/guides/devbox',
	},
	{
		source: '/docs/guides/fundamentals/release',
		destination: '/docs/guides/devbox',
	},
	{
		source: '/docs/guides/app-store',
		destination: '/docs/guides/appstore',
	},
	{
		source: '/docs/guides/templates',
		destination: '/docs/guides/appstore',
	},
	{
		source: '/docs/guides/app-launchpad/add-a-domain',
		destination: '/docs/guides/app-management',
	},
	{
		source: '/docs/guides/app-launchpad/add-a-domain-name',
		destination: '/docs/guides/app-management',
	},
	{
		source: '/docs/guides/app-launchpad/docker-compose-migration',
		destination: '/docs/guides/app-management',
	},
	{
		source: '/docs/guides/app-launchpad/expose-multiple-ports',
		destination: '/docs/guides/app-management',
	},
	{
		source: '/docs/guides/app-launchpad/persistent-volume',
		destination: '/docs/guides/app-management',
	},
	{
		source: '/docs/guides/app-launchpad/update-apps',
		destination: '/docs/guides/app-management',
	},
	{
		source: '/docs/guides/applaunchpad/add-domain',
		destination: '/docs/guides/app-management',
	},
	{
		source: '/docs/guides/applaunchpad/persistent-volume',
		destination: '/docs/guides/app-management',
	},
	{
		source: '/docs/guides/app-deploy/add-a-domain',
		destination: '/docs/guides/app-management',
	},
	{
		source: '/docs/5.0.0/user-guide/app-launchpad/add-domain',
		destination: '/docs/guides/app-management',
	},
	{
		source: '/docs/guides/dbprovider',
		destination: '/docs/guides/databases',
	},
	{
		source: '/docs/guides/cronjob',
		destination: '/docs/guides/cron-jobs',
	},
	{
		source: '/app_store/ai/one-api',
		destination: '/products/app-store/one-api',
	},
	{
		source: '/app_store/devetool/frp',
		destination: '/products/app-store/frp',
	},
	{
		source: '/docs/5.0.0/user-guide/ai-proxy',
		destination: '/docs/guides/ai-proxy',
	},

	// Verified Rybbit/Bing hits under legacy /docs/self-hosting/lifecycle-management/*
	{
		source: '/docs/self-hosting/lifecycle-management/quick-start',
		destination: '/docs/advanced/k8s/getting-started',
	},
	{
		source: '/docs/self-hosting/lifecycle-management/quick-start/deploy-kubernetes',
		destination: '/docs/advanced/k8s/getting-started/deploy-kubernetes',
	},
	{
		source: '/docs/self-hosting/lifecycle-management/quick-start/deploy-kubernetes-cluster',
		destination: '/docs/advanced/k8s/getting-started/deploy-kubernetes',
	},
	{
		source: '/docs/self-hosting/lifecycle-management/quick-start/install-cli',
		destination: '/docs/advanced/k8s/getting-started/install-cli',
	},
	{
		source: '/docs/self-hosting/lifecycle-management/quick-start/build-ingress-cluster-image',
		destination: '/docs/advanced/k8s/getting-started/build-ingress-cluster-image',
	},
	{
		source: '/docs/self-hosting/lifecycle-management/reference/lvscare',
		destination: '/docs/advanced/k8s/command-reference/lvscare',
	},
	{
		source: '/docs/self-hosting/lifecycle-management/reference/sealctl',
		destination: '/docs/advanced/k8s/command-reference/sealctl',
	},
	{
		source: '/docs/self-hosting/lifecycle-management/reference/sealctl/hosts',
		destination: '/docs/advanced/k8s/command-reference/sealctl/hosts',
	},
	{
		source: '/docs/self-hosting/lifecycle-management/reference/sealctl/static-pod',
		destination: '/docs/advanced/k8s/command-reference/sealctl/static-pod',
	},
	{
		source: '/docs/self-hosting/lifecycle-management/reference/sealos',
		destination: '/docs/advanced/k8s/command-reference/sealos-cli',
	},
	{
		source: '/docs/self-hosting/lifecycle-management/reference/sealos/commands/add',
		destination: '/docs/advanced/k8s/command-reference/sealos-cli/commands/add',
	},
	{
		source: '/docs/self-hosting/lifecycle-management/reference/sealos/commands/build',
		destination: '/docs/advanced/k8s/command-reference/sealos-cli/commands/build',
	},
	{
		source: '/docs/self-hosting/lifecycle-management/reference/sealos/commands/create',
		destination: '/docs/advanced/k8s/command-reference/sealos-cli/commands/create',
	},
	{
		source: '/docs/self-hosting/lifecycle-management/reference/sealos/commands/images',
		destination: '/docs/advanced/k8s/command-reference/sealos-cli/commands/images',
	},
	{
		source: '/docs/self-hosting/lifecycle-management/reference/sealos/commands/load',
		destination: '/docs/advanced/k8s/command-reference/sealos-cli/commands/load',
	},
	{
		source: '/docs/self-hosting/lifecycle-management/reference/sealos/commands/logout',
		destination: '/docs/advanced/k8s/command-reference/sealos-cli/commands/logout',
	},
	{
		source: '/docs/self-hosting/lifecycle-management/advanced-guide',
		destination: '/docs/advanced/k8s/advanced-topics',
	},
	{
		source: '/docs/self-hosting/lifecycle-management/advanced-guide/build-image-using-registry-sync',
		destination: '/docs/advanced/k8s/advanced-topics/build-image-using-registry-sync',
	},
	{
		source: '/docs/self-hosting/lifecycle-management/advanced-guide/image-build-standardized',
		destination: '/docs/advanced/k8s/cluster-image/image-build-standardized',
	},
	{
		source: '/docs/self-hosting/lifecycle-management/operations/build-image',
		destination: '/docs/advanced/k8s/cluster-image',
	},
	{
		source: '/docs/self-hosting/lifecycle-management/operations/build-image/build-image-go_template',
		destination: '/docs/advanced/k8s/cluster-image/build-image-go_template',
	},
	{
		source: '/docs/self-hosting/lifecycle-management/operations/build-image/build-image-with-kubeadm-run-cluster',
		destination: '/docs/advanced/k8s/cluster-image/build-image-with-kubeadm-run-cluster',
	},
	{
		source: '/docs/self-hosting/lifecycle-management/operations/build-image/build-multi-arch-image',
		destination: '/docs/advanced/k8s/cluster-image/build-multi-arch-image',
	},
	{
		source: '/docs/self-hosting/lifecycle-management/operations/run-cluster/gen-apply-cluster',
		destination: '/docs/advanced/k8s/cluster-run/gen-apply-cluster',
	},
	{
		source: '/docs/self-hosting/lifecycle-management/operations/run-cluster/upgrade-cluster',
		destination: '/docs/advanced/k8s/cluster-run/upgrade-cluster',
	},
	{
		source: '/docs/advanced/self-hosting/lifecycle-management/advanced-guide/image-build-standardized',
		destination: '/docs/advanced/k8s/cluster-image/image-build-standardized',
	},

	// Verified Rybbit hits under legacy /docs/5.0.0/developer-guide/lifecycle-management/*
	{
		source: '/docs/5.0.0/developer-guide/lifecycle-management/QA',
		destination: '/docs/advanced/k8s/QA',
	},
	{
		source: '/docs/5.0.0/developer-guide/lifecycle-management/quick-start',
		destination: '/docs/advanced/k8s/getting-started',
	},
	{
		source: '/docs/5.0.0/developer-guide/lifecycle-management/quick-start/install-cli',
		destination: '/docs/advanced/k8s/getting-started/install-cli',
	},
	{
		source: '/docs/5.0.0/developer-guide/lifecycle-management/quick-start/deploy-kubernetes',
		destination: '/docs/advanced/k8s/getting-started/deploy-kubernetes',
	},
	{
		source: '/docs/5.0.0/developer-guide/lifecycle-management/quick-start/build-ingress-cluster-image',
		destination: '/docs/advanced/k8s/getting-started/build-ingress-cluster-image',
	},
	{
		source: '/docs/5.0.0/developer-guide/lifecycle-management/reference/sealctl/hostname',
		destination: '/docs/advanced/k8s/command-reference/sealctl/hostname',
	},
	{
		source: '/docs/5.0.0/developer-guide/lifecycle-management/reference/sealctl/hosts',
		destination: '/docs/advanced/k8s/command-reference/sealctl/hosts',
	},
	{
		source: '/docs/5.0.0/developer-guide/lifecycle-management/reference/sealos',
		destination: '/docs/advanced/k8s/command-reference/sealos-cli',
	},
	{
		source: '/docs/5.0.0/developer-guide/lifecycle-management/reference/sealos/commands',
		destination: '/docs/advanced/k8s/command-reference/sealos-cli/commands',
	},
	{
		source: '/docs/5.0.0/developer-guide/lifecycle-management/reference/sealos/commands/exec',
		destination: '/docs/advanced/k8s/command-reference/sealos-cli/commands/exec',
	},
	{
		source: '/docs/5.0.0/developer-guide/lifecycle-management/reference/sealos/kubernetes-cluster-image',
		destination: '/docs/advanced/k8s/command-reference/sealos-cli/kubernetes-cluster-image',
	},
	{
		source: '/docs/5.0.0/developer-guide/lifecycle-management/operations/build-image/build-image-go_template',
		destination: '/docs/advanced/k8s/cluster-image/build-image-go_template',
	},
	{
		source: '/docs/5.0.0/developer-guide/lifecycle-management/operations/build-image/build-image-helm_charts',
		destination: '/docs/advanced/k8s/cluster-image/build-image-helm_charts',
	},
	{
		source: '/docs/5.0.0/developer-guide/lifecycle-management/operations/run-cluster/config-customize-app_images-config-rootfs_mage',
		destination: '/docs/advanced/k8s/cluster-run/config-customize-app_images-config-rootfs_mage',
	},
	{
		source: '/docs/5.0.0/developer-guide/lifecycle-management/operations/run-cluster/upgrade-cluster',
		destination: '/docs/advanced/k8s/cluster-run/upgrade-cluster',
	},
];

/**
 * Case-only canonical doc redirects.
 * Next.js `next.config.ts` redirects match case-insensitively when `caseSensitiveRoutes` is off,
 * so bare paths MUST be handled case-sensitively in `proxy.ts` to avoid self-redirect loops on
 * the canonical uppercase routes. Locale-prefixed (`/zh/...`, `/en/...`) variants are safe in
 * `next.config.ts` and yield single-hop 301s.
 */
export const CASE_SENSITIVE_CANONICAL_REDIRECTS: readonly LegacyRedirectRule[] = [
	{
		source: '/docs/advanced/k8s/qa',
		destination: '/docs/advanced/k8s/QA',
	},
	{
		source: '/docs/private-cloud/operations/installation-failed',
		destination: '/docs/private-cloud/operations/Installation-failed',
	},
	{
		source: '/docs/private-cloud/operations/forget-password',
		destination: '/docs/private-cloud/operations/Forget-password',
	},
];

const CASE_SENSITIVE_CANONICAL_REDIRECT_MAP = new Map<string, string>(
	CASE_SENSITIVE_CANONICAL_REDIRECTS.map(({ source, destination }) => [source, destination]),
);

export function resolveCaseSensitiveCanonicalRedirect(pathname: string): string | null {
	return CASE_SENSITIVE_CANONICAL_REDIRECT_MAP.get(pathname) ?? null;
}

export function buildLocaleExpandedRedirects(rules: readonly LegacyRedirectRule[]) {
	return rules.flatMap(({ source, destination }) => [
		{ source, destination, statusCode: 301 as const },
		{ source: `/zh${source}`, destination, statusCode: 301 as const },
		{ source: `/en${source}`, destination, statusCode: 301 as const },
	]);
}

export function buildLocalePrefixedOnlyRedirects(rules: readonly LegacyRedirectRule[]) {
	return rules.flatMap(({ source, destination }) => [
		{ source: `/zh${source}`, destination, statusCode: 301 as const },
		{ source: `/en${source}`, destination, statusCode: 301 as const },
	]);
}
