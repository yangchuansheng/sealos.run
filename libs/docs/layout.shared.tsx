import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import { i18n } from '../i18n/fumadocs';
import { routing } from '../i18n/routing';

export function baseOptions(_locale: string): BaseLayoutProps {
	return {
		i18n: routing.locales.length > 1 ? i18n : false,
		nav: {
			title: 'Sealos 文档',
		},
	};
}
