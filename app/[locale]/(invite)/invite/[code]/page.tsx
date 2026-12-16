import type { Metadata } from 'next';
import React from 'react';
import { getTranslations } from '@/libs/i18n/server';
import { InviteCookieSync } from './components/InviteCookieSync';
import { DownloadSection } from './sections/DownloadSection';
import { HeroSection } from './sections/HeroSection';
import { RulesSection } from './sections/RulesSection';
import { isPlausibleInviteCode } from './utils/invite.config';
import { getInvitePreview, type InvitePreview } from './utils/invite-preview';

type PageProps = {
	params: Promise<{ locale: string; code: string }>;
};

const resolveInvitePreview = React.cache(async (rawCode: string): Promise<InvitePreview> => {
	const code = rawCode.trim();
	return isPlausibleInviteCode(code) ? getInvitePreview(code) : { status: 'not_found', inviterNickname: null };
});

// Personalized referral URLs must not pile up in search indexes.
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const { locale, code } = await params;
	const preview = await resolveInvitePreview(code);
	const t = await getTranslations({ locale, namespace: 'pages.invite.meta' });

	return {
		title: t('title'),
		description: preview.status === 'valid' ? t('description') : t('descriptionInvalid'),
		robots: {
			index: false,
			follow: true,
		},
	};
}

export default async function InvitePage({ params }: PageProps) {
	const { code } = await params;
	const cleanCode = code.trim();
	const preview = await resolveInvitePreview(cleanCode);
	const canPersistInvite =
		isPlausibleInviteCode(cleanCode) &&
		preview.status !== 'not_found' &&
		preview.status !== 'disabled' &&
		preview.status !== 'unavailable';

	return (
		<div className='flex w-full flex-col'>
			{canPersistInvite && <InviteCookieSync code={cleanCode} />}
			<HeroSection preview={preview} />
			<DownloadSection />
			{preview.status === 'valid' && <RulesSection />}
		</div>
	);
}
