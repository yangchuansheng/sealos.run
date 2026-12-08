import { createFromSource } from 'fumadocs-core/search/server';
import { source } from '@/libs/docs/source';
import { createCaseInsensitiveMandarinTokenizer } from '@/libs/search/mandarin-tokenizer';

export const { GET } = createFromSource(source, {
	localeMap: {
		zh: {
			tokenizer: createCaseInsensitiveMandarinTokenizer(),
		},
	},
});
