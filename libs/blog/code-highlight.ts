import hljs from 'highlight.js';

export type HighlightToken = {
	text: string;
	className?: string;
};

type EmitterNode = {
	scope?: string;
	children?: Array<string | EmitterNode>;
};

type HighlightResultWithEmitter = ReturnType<typeof hljs.highlight> & {
	_emitter?: {
		rootNode?: EmitterNode;
	};
};

function scopeToClassName(scope: string | undefined): string | undefined {
	if (!scope) return undefined;
	const parts = scope
		.split('.')
		.map((part) => part.trim())
		.filter(Boolean);
	if (parts.length === 0) return undefined;
	return parts.map((part) => `hljs-${part}`).join(' ');
}

function collectTokens(node: string | EmitterNode, inheritedClass: string | undefined, out: HighlightToken[]): void {
	if (typeof node === 'string') {
		if (!node) return;
		const prev = out[out.length - 1];
		if (prev && prev.className === inheritedClass) {
			prev.text += node;
		} else {
			out.push(inheritedClass ? { text: node, className: inheritedClass } : { text: node });
		}
		return;
	}

	const nextClass = scopeToClassName(node.scope) ?? inheritedClass;
	if (!Array.isArray(node.children)) return;
	for (const child of node.children) {
		collectTokens(child, nextClass, out);
	}
}

export function tokenizeCode(code: string, language: string): HighlightToken[] {
	if (!code) return [];
	const normalized = language.trim().toLowerCase();
	if (!normalized || normalized === 'plaintext' || normalized === 'text' || normalized === 'txt') {
		return [{ text: code }];
	}
	if (!hljs.getLanguage(normalized)) {
		return [{ text: code }];
	}

	const result = hljs.highlight(code, {
		language: normalized,
		ignoreIllegals: true,
	}) as HighlightResultWithEmitter;
	const rootNode = result._emitter?.rootNode;
	if (!rootNode) {
		return [{ text: code }];
	}

	const tokens: HighlightToken[] = [];
	collectTokens(rootNode, undefined, tokens);
	return tokens.length > 0 ? tokens : [{ text: code }];
}
