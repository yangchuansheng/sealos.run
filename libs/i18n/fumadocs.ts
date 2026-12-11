import { defineI18n } from 'fumadocs-core/i18n';
import { defineI18nUI } from 'fumadocs-ui/i18n';
import type { NotReadonly } from '../utils/types';
import { routing } from './routing';

export const i18n = defineI18n({
	languages: routing.locales as NotReadonly<typeof routing.locales>,
	defaultLanguage: routing.defaultLocale,
	hideLocale: 'default-locale',
});

const ZH_TRANSLATIONS = {
	displayName: '中文',
	search: '搜索文档',
	searchNoResult: '未找到相关文档',
	toc: '本页目录',
	tocNoHeadings: '本页暂无目录',
	lastUpdate: '最后更新于',
	chooseLanguage: '切换语言',
	nextPage: '下一页',
	previousPage: '上一页',
	chooseTheme: '切换主题',
	editOnGithub: '在 GitHub 上编辑',
};

const languageDisplayNames = new Intl.DisplayNames(['zh'], {
	type: 'language',
});

const localeTranslations = Object.fromEntries(
	routing.locales.map((locale) => [
		locale,
		locale === 'zh'
			? ZH_TRANSLATIONS
			: {
					displayName: languageDisplayNames.of(locale) ?? locale,
				},
	]),
);

export const { provider: i18nUIProvider } = defineI18nUI(i18n, {
	translations: localeTranslations,
});
