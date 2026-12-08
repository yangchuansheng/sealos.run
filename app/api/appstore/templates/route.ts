import { type NextRequest, NextResponse } from 'next/server';
import { packAppStoreTemplates } from '@/libs/appstore/helpers';
import { getAppStoreTemplates } from '@/libs/appstore/utils';
import { resolveLocale } from '@/libs/i18n/routing';

export function GET(request: NextRequest) {
	const locale = resolveLocale(request.nextUrl.searchParams.get('locale') ?? undefined);
	const packedTemplates = packAppStoreTemplates(getAppStoreTemplates(locale));
	return NextResponse.json(
		{ packedTemplates },
		{
			headers: {
				'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
			},
		},
	);
}
