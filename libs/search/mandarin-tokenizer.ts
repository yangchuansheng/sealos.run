import type { DefaultTokenizer } from '@orama/orama';
import { createTokenizer } from '@orama/tokenizers/mandarin';

type MandarinTokenizerConfig = Parameters<typeof createTokenizer>[0];

const mandarinSegmenter = new Intl.Segmenter('zh-CN', { granularity: 'word' });

function segmentMandarin(text: string): string[] {
	const tokens: string[] = [];
	for (const segment of mandarinSegmenter.segment(text)) {
		if (segment.isWordLike) {
			tokens.push(segment.segment);
		}
	}
	while (tokens[tokens.length - 1] === '') {
		tokens.pop();
	}
	while (tokens[0] === '') {
		tokens.shift();
	}
	return tokens;
}

function normalizeTokenizerConfig(config?: MandarinTokenizerConfig): MandarinTokenizerConfig | undefined {
	if (!config?.stopWords) return config;
	const { stopWords } = config;
	if (Array.isArray(stopWords)) {
		return { ...config, stopWords: stopWords.map((word) => word.toLowerCase()) };
	}
	if (typeof stopWords === 'function') {
		return { ...config, stopWords: (words: string[]) => stopWords(words).map((word) => word.toLowerCase()) };
	}
	return config;
}

/**
 * Wraps `@orama/tokenizers/mandarin` so ASCII/Latin tokens are lowercased
 * consistently at both index time and query time (e.g. `devbox` matches `DevBox`).
 */
export function createCaseInsensitiveMandarinTokenizer(config?: MandarinTokenizerConfig): DefaultTokenizer {
	const base = createTokenizer(normalizeTokenizerConfig(config));
	const normalizeToken: DefaultTokenizer['normalizeToken'] = function normalizeToken(prop, token, withCache) {
		const normalized = typeof token === 'string' ? token.toLowerCase() : token;
		return base.normalizeToken(prop, normalized, withCache);
	};

	return {
		...base,
		normalizeToken,
		tokenize(input, language, prop) {
			if (typeof input !== 'string') {
				return base.tokenize(input, language, prop);
			}
			const normalized = input.toLowerCase();
			if (prop && base.tokenizeSkipProperties.has(prop)) {
				return [normalizeToken.call(base, prop, normalized, true)];
			}
			if (base.allowDuplicates) {
				return segmentMandarin(normalized);
			}
			return base.tokenize(normalized, language, prop);
		},
	};
}
