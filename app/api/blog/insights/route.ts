import { NextResponse } from 'next/server';
import { authenticateDraftKey } from '@/libs/blog/auth';
import { buildBlogInsights } from '@/libs/blog/draft-helpers';
import { FeishuBlogClient, readBlogFeishuConfig } from '@/libs/blog/feishu-client';

export async function GET(request: Request) {
	const auth = authenticateDraftKey(request.headers.get('authorization'), process.env['BLOG_DRAFT_KEYS']);
	if (!auth.ok) {
		return NextResponse.json(
			auth.status === 503 ? { status: 'unconfigured', missing: ['BLOG_DRAFT_KEYS'] } : { error: 'unauthorized' },
			{ status: auth.status },
		);
	}

	const feishuConfig = readBlogFeishuConfig();
	if ('missing' in feishuConfig) {
		return NextResponse.json({ status: 'unconfigured', missing: feishuConfig.missing }, { status: 503 });
	}

	const { searchParams } = new URL(request.url);
	const status = searchParams.get('status') ?? undefined;
	const category = searchParams.get('category') ?? undefined;
	const rawSort = searchParams.get('sort')?.trim();
	if (rawSort && rawSort !== 'views_desc' && rawSort !== 'date_desc') {
		return NextResponse.json(
			{ error: 'invalid_sort', message: 'sort 仅支持 views_desc 或 date_desc' },
			{ status: 400 },
		);
	}
	const sort: 'views_desc' | 'date_desc' = rawSort === 'views_desc' ? 'views_desc' : 'date_desc';

	const feishu = new FeishuBlogClient(feishuConfig);
	try {
		const records = await feishu.listAllBitableRecords();
		const items = buildBlogInsights(records, { status, category, sort });
		return NextResponse.json(
			{ total: items.length, items },
			{ status: 200, headers: { 'cache-control': 'no-store' } },
		);
	} catch (error) {
		console.error('[blog] failed to fetch insights', error);
		return NextResponse.json(
			{
				error: 'feishu_error',
				message: error instanceof Error ? error.message : '读取飞书多维表格文章列表失败',
			},
			{ status: 502 },
		);
	}
}
