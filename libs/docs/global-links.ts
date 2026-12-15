import { SEALOS_GLOBAL_URL } from '../seo/site.ts';

export const GLOBAL_DOCS_PATH_PAIRS = [
	['/docs/guides/ai-proxy', '/docs/guides/ai-proxy'],
	['/docs/guides/cronjob', '/docs/guides/cron-jobs'],
	['/docs/guides/devbox/entrypoint-sh', '/docs/guides/devbox/entrypoint-sh'],
	['/docs/guides/devbox', '/docs/guides/devbox'],
	['/docs/guides/object-storage', '/docs/guides/object-storage'],
	['/docs/index', '/docs/index'],
	['/docs/k8s/QA', '/docs/advanced/k8s/QA'],
	[
		'/docs/k8s/advanced-guide/build-image-using-registry-sync',
		'/docs/advanced/k8s/advanced-topics/build-image-using-registry-sync',
	],
	['/docs/k8s/advanced-guide/dual-stack-cluster', '/docs/advanced/k8s/advanced-topics/dual-stack-cluster'],
	['/docs/k8s/advanced-guide/sealos-run', '/docs/advanced/k8s/advanced-topics/sealos-run'],
	['/docs/k8s/advanced-guide/template-function', '/docs/advanced/k8s/advanced-topics/template-function'],
	['/docs/k8s/lifecycle-management', '/docs/advanced/k8s/cluster-run/lifecycle-management'],
	['/docs/k8s/operations/build-image/build-image-binary', '/docs/advanced/k8s/cluster-image/build-image-binary'],
	[
		'/docs/k8s/operations/build-image/build-image-go_template',
		'/docs/advanced/k8s/cluster-image/build-image-go_template',
	],
	[
		'/docs/k8s/operations/build-image/build-image-helm_charts',
		'/docs/advanced/k8s/cluster-image/build-image-helm_charts',
	],
	[
		'/docs/k8s/operations/build-image/build-image-image-list',
		'/docs/advanced/k8s/cluster-image/build-image-image-list',
	],
	[
		'/docs/k8s/operations/build-image/build-image-manifests',
		'/docs/advanced/k8s/cluster-image/build-image-manifests',
	],
	['/docs/k8s/operations/build-image/build-image-scp_exec', '/docs/advanced/k8s/cluster-image/build-image-scp_exec'],
	[
		'/docs/k8s/operations/build-image/build-image-with-kubeadm-run-cluster',
		'/docs/advanced/k8s/cluster-image/build-image-with-kubeadm-run-cluster',
	],
	[
		'/docs/k8s/operations/build-image/build-multi-arch-image',
		'/docs/advanced/k8s/cluster-image/build-multi-arch-image',
	],
	[
		'/docs/k8s/operations/build-image/build_run_application_private_registry',
		'/docs/advanced/k8s/cluster-image/build_run_application_private_registry',
	],
	['/docs/k8s/operations/build-image', '/docs/advanced/k8s/cluster-image'],
	['/docs/k8s/operations/registry', '/docs/advanced/k8s/registry'],
	[
		'/docs/k8s/operations/registry/sealos_sync_backup_solution',
		'/docs/advanced/k8s/registry/sealos_sync_backup_solution',
	],
	[
		'/docs/k8s/operations/registry/using_sealoshub_private_registry',
		'/docs/advanced/k8s/registry/using_sealoshub_private_registry',
	],
	[
		'/docs/k8s/operations/run-cluster/config-customize-app_images-config-rootfs_mage',
		'/docs/advanced/k8s/cluster-run/config-customize-app_images-config-rootfs_mage',
	],
	['/docs/k8s/operations/run-cluster/gen-apply-cluster', '/docs/advanced/k8s/cluster-run/gen-apply-cluster'],
	['/docs/k8s/operations/run-cluster', '/docs/advanced/k8s/cluster-run'],
	[
		'/docs/k8s/operations/run-cluster/template-apply-cluster',
		'/docs/advanced/k8s/cluster-run/template-apply-cluster',
	],
	['/docs/k8s/operations/run-cluster/upgrade-cluster', '/docs/advanced/k8s/cluster-run/upgrade-cluster'],
	[
		'/docs/k8s/quick-start/build-ingress-cluster-image',
		'/docs/advanced/k8s/getting-started/build-ingress-cluster-image',
	],
	['/docs/k8s/quick-start/deploy-kubernetes', '/docs/advanced/k8s/getting-started/deploy-kubernetes'],
	['/docs/k8s/quick-start/install-cli', '/docs/advanced/k8s/getting-started/install-cli'],
	['/docs/k8s/reference/sealctl/cert', '/docs/advanced/k8s/command-reference/sealctl/cert'],
	['/docs/k8s/reference/sealctl/cri', '/docs/advanced/k8s/command-reference/sealctl/cri'],
	['/docs/k8s/reference/sealctl/hostname', '/docs/advanced/k8s/command-reference/sealctl/hostname'],
	['/docs/k8s/reference/sealctl/hosts', '/docs/advanced/k8s/command-reference/sealctl/hosts'],
	['/docs/k8s/reference/sealctl', '/docs/advanced/k8s/command-reference/sealctl'],
	['/docs/k8s/reference/sealctl/ipvs', '/docs/advanced/k8s/command-reference/sealctl/ipvs'],
	['/docs/k8s/reference/sealctl/registry', '/docs/advanced/k8s/command-reference/sealctl/registry'],
	['/docs/k8s/reference/sealctl/static-pod', '/docs/advanced/k8s/command-reference/sealctl/static-pod'],
	['/docs/k8s/reference/sealctl/tar-and-untar', '/docs/advanced/k8s/command-reference/sealctl/tar-and-untar'],
	['/docs/k8s/reference/sealctl/token', '/docs/advanced/k8s/command-reference/sealctl/token'],
	[
		'/docs/k8s/reference/sealos/app-cluster-image',
		'/docs/advanced/k8s/command-reference/sealos-cli/app-cluster-image',
	],
	['/docs/k8s/reference/sealos/commands/add', '/docs/advanced/k8s/command-reference/sealos-cli/commands/add'],
	['/docs/k8s/reference/sealos/commands/apply', '/docs/advanced/k8s/command-reference/sealos-cli/commands/apply'],
	['/docs/k8s/reference/sealos/commands/build', '/docs/advanced/k8s/command-reference/sealos-cli/commands/build'],
	['/docs/k8s/reference/sealos/commands/cert', '/docs/advanced/k8s/command-reference/sealos-cli/commands/cert'],
	['/docs/k8s/reference/sealos/commands/create', '/docs/advanced/k8s/command-reference/sealos-cli/commands/create'],
	['/docs/k8s/reference/sealos/commands/delete', '/docs/advanced/k8s/command-reference/sealos-cli/commands/delete'],
	['/docs/k8s/reference/sealos/commands/env', '/docs/advanced/k8s/command-reference/sealos-cli/commands/env'],
	['/docs/k8s/reference/sealos/commands/exec', '/docs/advanced/k8s/command-reference/sealos-cli/commands/exec'],
	['/docs/k8s/reference/sealos/commands/gen', '/docs/advanced/k8s/command-reference/sealos-cli/commands/gen'],
	['/docs/k8s/reference/sealos/commands/images', '/docs/advanced/k8s/command-reference/sealos-cli/commands/images'],
	['/docs/k8s/reference/sealos/commands', '/docs/advanced/k8s/command-reference/sealos-cli/commands'],
	['/docs/k8s/reference/sealos/commands/inspect', '/docs/advanced/k8s/command-reference/sealos-cli/commands/inspect'],
	['/docs/k8s/reference/sealos/commands/load', '/docs/advanced/k8s/command-reference/sealos-cli/commands/load'],
	['/docs/k8s/reference/sealos/commands/login', '/docs/advanced/k8s/command-reference/sealos-cli/commands/login'],
	['/docs/k8s/reference/sealos/commands/logout', '/docs/advanced/k8s/command-reference/sealos-cli/commands/logout'],
	[
		'/docs/k8s/reference/sealos/commands/manifest',
		'/docs/advanced/k8s/command-reference/sealos-cli/commands/manifest',
	],
	['/docs/k8s/reference/sealos/commands/merge', '/docs/advanced/k8s/command-reference/sealos-cli/commands/merge'],
	['/docs/k8s/reference/sealos/commands/pull', '/docs/advanced/k8s/command-reference/sealos-cli/commands/pull'],
	['/docs/k8s/reference/sealos/commands/push', '/docs/advanced/k8s/command-reference/sealos-cli/commands/push'],
	[
		'/docs/k8s/reference/sealos/commands/registry',
		'/docs/advanced/k8s/command-reference/sealos-cli/commands/registry',
	],
	['/docs/k8s/reference/sealos/commands/reset', '/docs/advanced/k8s/command-reference/sealos-cli/commands/reset'],
	['/docs/k8s/reference/sealos/commands/rmi', '/docs/advanced/k8s/command-reference/sealos-cli/commands/rmi'],
	['/docs/k8s/reference/sealos/commands/run', '/docs/advanced/k8s/command-reference/sealos-cli/commands/run'],
	['/docs/k8s/reference/sealos/commands/save', '/docs/advanced/k8s/command-reference/sealos-cli/commands/save'],
	['/docs/k8s/reference/sealos/commands/scp', '/docs/advanced/k8s/command-reference/sealos-cli/commands/scp'],
	['/docs/k8s/reference/sealos/commands/tag', '/docs/advanced/k8s/command-reference/sealos-cli/commands/tag'],
	['/docs/k8s/reference/sealos', '/docs/advanced/k8s/command-reference/sealos-cli'],
	[
		'/docs/k8s/reference/sealos/kubernetes-cluster-image',
		'/docs/advanced/k8s/command-reference/sealos-cli/kubernetes-cluster-image',
	],
	['/docs/self-hosting/faq', '/docs/advanced/self-hosting/faq'],
	['/docs/self-hosting/install-v1', '/docs/advanced/self-hosting/install-v1'],
	['/docs/self-hosting/install', '/docs/advanced/self-hosting/install'],
	['/docs/system-design/billing-system', '/docs/advanced/system-design/billing-system'],
	['/docs/system-design/devbox-architecture', '/docs/advanced/system-design/devbox-architecture'],
	['/docs/system-design/monitor-system', '/docs/advanced/system-design/monitor-system'],
	['/docs/system-design/system-application', '/docs/advanced/system-design/system-application'],
	['/docs/system-design/system-architecture', '/docs/advanced/system-design/system-architecture'],
	['/docs/system-design/user-system', '/docs/advanced/system-design/user-system'],
] as const;

const GLOBAL_DOCS_PATH_BY_CHINESE_PATH = new Map<string, string>(
	GLOBAL_DOCS_PATH_PAIRS.map(([globalPath, chinesePath]) => [
		chinesePath === '/docs/index' ? '/docs' : chinesePath,
		globalPath === '/docs/index' ? '/docs' : globalPath,
	]),
);

export function getGlobalDocsPathname(pathname: string): string | null {
	const normalizedPath = pathname.replace(/\/+$/, '') || '/';
	if (normalizedPath === '/docs/index') return '/docs';
	return GLOBAL_DOCS_PATH_BY_CHINESE_PATH.get(normalizedPath) ?? null;
}

export function getGlobalDocsUrl(pathname: string): string | null {
	const globalPath = getGlobalDocsPathname(pathname);
	return globalPath ? `${SEALOS_GLOBAL_URL}${globalPath}/` : null;
}
