const TOOL_LINKS = {
	baota: 'https://www.bt.cn/',
	'1panel': 'https://1panel.cn/',
	coolify: 'https://coolify.io/docs/',
	dokploy: 'https://docs.dokploy.com/docs/core',
	rainbond: 'https://www.rainbond.com/',
	kubesphere: 'https://kubesphere.io/',
	portainer: 'https://www.portainer.io/pricing',
} as const;

export type CompareRoundupToolId = keyof typeof TOOL_LINKS;

export function getCompareRoundupToolHref(toolId: CompareRoundupToolId) {
	return TOOL_LINKS[toolId];
}
