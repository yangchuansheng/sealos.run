import { NextResponse } from 'next/server';
import { authenticateDraftKey } from '@/libs/blog/auth';
import {
	buildDraftBitableFields,
	buildWikiReviewUrl,
	parseAndValidateDraftForm,
	readBoundedMultipartFormData,
} from '@/libs/blog/draft-helpers';
import { FeishuBlogClient, readBlogFeishuConfig } from '@/libs/blog/feishu-client';
import { extractBitableText } from '@/libs/blog/reconcile';

export async function POST(request: Request) {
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

	const bounded = await readBoundedMultipartFormData(request);
	if (!bounded.ok) {
		return NextResponse.json({ error: bounded.error, message: bounded.message }, { status: bounded.status });
	}

	const validated = await parseAndValidateDraftForm(bounded.formData);
	if (!validated.ok) {
		return NextResponse.json({ error: validated.error, message: validated.message }, { status: validated.status });
	}

	const { payload, category, compiled, images, cover } = validated.data;
	const feishu = new FeishuBlogClient(feishuConfig);

	try {
		const existingRecords = await feishu.listAllBitableRecords();
		const duplicate = existingRecords.find((rec) => extractBitableText(rec.fields['Slug']) === payload.slug);
		if (duplicate) {
			return NextResponse.json(
				{
					error: 'duplicate_slug',
					existingRecordId: duplicate.record_id,
					message: `Slug「${payload.slug}」已存在（recordId=${duplicate.record_id}），请改调 PUT /api/blog/drafts/${duplicate.record_id} 更新`,
				},
				{ status: 409 },
			);
		}

		const categoryNodeToken = await feishu.ensureCategoryWikiNode(category.canonicalName);
		const { nodeToken, docId } = await feishu.createWikiDocx(categoryNodeToken, payload.title);

		const idMap = await feishu.appendDocxDescendants(docId, compiled.childrenId, compiled.descendants);
		for (const placeholder of compiled.imagePlaceholders) {
			const realBlockId = idMap[placeholder.blockId];
			if (!realBlockId) {
				throw new Error(`飞书文档未返回图片块 ${placeholder.blockId} 的真实 block_id`);
			}
			const image = images.get(placeholder.imageKey);
			if (!image) {
				throw new Error(`缺少正文图片「${placeholder.imageKey}」`);
			}
			await feishu.uploadDocxImageAndBind(docId, realBlockId, image.fileName, image.buffer, image.mimeType);
		}

		let coverToken: string | undefined;
		if (cover) {
			coverToken = await feishu.uploadBitableCover(cover.fileName, cover.buffer, cover.mimeType);
		}

		const reviewUrl = buildWikiReviewUrl(nodeToken);
		const fields = buildDraftBitableFields({
			payload,
			categoryName: category.canonicalName,
			owner: auth.owner,
			nodeToken,
			reviewUrl,
			coverToken,
			includeDefaultDate: true,
		});
		const recordId = await feishu.createBitableRecord(fields, 3);

		return NextResponse.json(
			{
				ok: true,
				recordId,
				wikiNodeToken: nodeToken,
				docId,
				reviewUrl,
				status: payload.status,
			},
			{ status: 201 },
		);
	} catch (error) {
		console.error('[blog] failed to create draft', error);
		return NextResponse.json(
			{
				error: 'feishu_error',
				message: error instanceof Error ? error.message : '写入飞书草稿失败',
			},
			{ status: 502 },
		);
	}
}
