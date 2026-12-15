import type { RawDocxBlock } from './feishu-client.ts';
import { toSiteHref } from './links.ts';
import { FEISHU_CODE_ENUM_TO_LANGUAGE } from './markdown-to-docx.ts';
import type { BlogBodyNode, BlogCalloutType, BlogInlineSpan, BlogListItem, BlogTableRow } from './schema.ts';

export type StoredImageMeta = {
	url: string;
	width: number;
	height: number;
};

const UNSUPPORTED_BLOCK_NAMES: Record<number, string> = {
	17: '待办事项（Todo）',
	18: '内嵌多维表格（Bitable）',
	20: '会话卡片（ChatCard）',
	21: '流程图/UML（Diagram）',
	23: '附件文件（File）',
	24: '分栏布局（Grid）',
	25: '分栏列（GridColumn）',
	26: '内嵌网页（Iframe）',
	28: 'ISV 组件',
	29: '思维笔记（Mindnote）',
	30: '内嵌电子表格（Sheet）',
	33: '视图容器（View）',
	35: '任务块（Task）',
	36: 'OKR 块',
	40: '插件块（AddOns）',
	43: '飞书画板（Whiteboard，请导出为图片插入）',
	49: '同步块源（SyncedBlock）',
	50: '同步块引用（SyncedBlock）',
};

const HEADING_KEYS: Record<number, { key: string; level: 2 | 3 | 4 | 5 | 6 }> = {
	3: { key: 'heading1', level: 2 },
	4: { key: 'heading2', level: 2 },
	5: { key: 'heading3', level: 3 },
	6: { key: 'heading4', level: 4 },
	7: { key: 'heading5', level: 5 },
	8: { key: 'heading6', level: 6 },
	9: { key: 'heading7', level: 6 },
	10: { key: 'heading8', level: 6 },
	11: { key: 'heading9', level: 6 },
};

function mapCalloutColor(backgroundColor: unknown): BlogCalloutType {
	const value = typeof backgroundColor === 'number' ? backgroundColor : 5;
	if (value === 1 || value === 8) return 'danger';
	if (value === 2 || value === 3 || value === 9 || value === 10) return 'warning';
	if (value === 4 || value === 11) return 'success';
	return 'info';
}

function makeHeadingId(text: string, used: Map<string, number>): string {
	const base =
		text
			.trim()
			.toLowerCase()
			.replace(/\s+/g, '-')
			.replace(/[^\w\-一-龥]+/g, '')
			.replace(/--+/g, '-')
			.replace(/^-+|-+$/g, '') || 'section';
	const count = (used.get(base) ?? 0) + 1;
	used.set(base, count);
	return count === 1 ? base : `${base}-${count}`;
}

function asRecord(value: unknown): Record<string, unknown> {
	return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

function parseElements(rawElements: unknown, blockIndex: number): BlogInlineSpan[] {
	if (!Array.isArray(rawElements)) return [];
	const spans: BlogInlineSpan[] = [];

	for (const item of rawElements) {
		const el = asRecord(item);
		if (el['mention_user']) {
			throw new Error(`正文第 ${blockIndex} 块包含不支持的 @成员（mention_user），请改为纯文本`);
		}
		if (el['mention_doc']) {
			throw new Error(
				`正文第 ${blockIndex} 块包含不支持的飞书内部文档引用（mention_doc），请改为公网链接或纯文本`,
			);
		}
		if (el['file']) {
			throw new Error(`正文第 ${blockIndex} 块包含不支持的文档附件引用，请移除或转为公网链接`);
		}
		if (el['reminder']) {
			throw new Error(`正文第 ${blockIndex} 块包含不支持的日程提醒元素，请移除`);
		}
		if (el['equation']) {
			throw new Error(`正文第 ${blockIndex} 块包含不支持的公式块元素，请改为代码块或图片`);
		}
		if (!el['text_run']) {
			const keys = Object.keys(el).join(', ') || 'unknown';
			throw new Error(`正文第 ${blockIndex} 块包含不支持的行内元素（${keys}）`);
		}

		const textRun = asRecord(el['text_run']);
		const content = typeof textRun['content'] === 'string' ? textRun['content'] : '';
		const style = asRecord(textRun['text_element_style']);
		const span: BlogInlineSpan = { text: content };

		if (style['bold'] === true) span.bold = true;
		if (style['italic'] === true) span.italic = true;
		if (style['strikethrough'] === true) span.strikethrough = true;
		if (style['inline_code'] === true) span.code = true;

		const linkObj = asRecord(style['link']);
		if (typeof linkObj['url'] === 'string' && linkObj['url'].trim()) {
			const resolved = toSiteHref(linkObj['url']);
			span.href = resolved.href;
			span.external = resolved.external;
		}
		spans.push(span);
	}
	return spans;
}

function spansText(spans: readonly BlogInlineSpan[]): string {
	return spans.map((span) => span.text).join('');
}

export function extractDocxImageTokens(blocks: readonly RawDocxBlock[]): string[] {
	const seen = new Set<string>();
	const ordered: string[] = [];
	for (const block of blocks) {
		if (block.block_type !== 27) continue;
		const image = asRecord(block['image']);
		const token = typeof image['token'] === 'string' ? image['token'].trim() : '';
		if (token && !seen.has(token)) {
			seen.add(token);
			ordered.push(token);
		}
	}
	return ordered;
}

export function parseDocxBlocksToNodes(
	blocks: readonly RawDocxBlock[],
	imagesByToken: ReadonlyMap<string, StoredImageMeta>,
): { nodes: BlogBodyNode[]; plainText: string } {
	const byId = new Map<string, RawDocxBlock>();
	for (const block of blocks) {
		byId.set(block.block_id, block);
	}
	const root = blocks.find((block) => block.block_type === 1);
	if (!root) {
		throw new Error('飞书文档缺少 Page 根节点（block_type=1）');
	}

	const usedHeadingIds = new Map<string, number>();
	const plainParts: string[] = [];
	let blockCounter = 0;

	const parseList = (
		childIds: readonly string[],
		startIndex: number,
		targetType: 12 | 13,
	): { node: BlogBodyNode; nextIndex: number } => {
		const items: BlogListItem[] = [];
		let idx = startIndex;
		while (idx < childIds.length) {
			const block = byId.get(childIds[idx]!);
			if (!block || block.block_type !== targetType) break;
			blockCounter += 1;
			const payload = asRecord(block[targetType === 12 ? 'bullet' : 'ordered']);
			const spans = parseElements(payload['elements'], blockCounter);
			plainParts.push(spansText(spans));
			const nestedChildren =
				block.children && block.children.length > 0 ? parseChildren(block.children) : undefined;
			items.push(nestedChildren && nestedChildren.length > 0 ? { spans, children: nestedChildren } : { spans });
			idx += 1;
		}
		return {
			node: { type: 'list', ordered: targetType === 13, items },
			nextIndex: idx,
		};
	};

	const parseChildren = (childIds: readonly string[]): BlogBodyNode[] => {
		const out: BlogBodyNode[] = [];
		let i = 0;
		while (i < childIds.length) {
			const id = childIds[i]!;
			const block = byId.get(id);
			if (!block) {
				throw new Error(`正文引用的子块（id=${id}）未在文档块列表中返回，请重试同步`);
			}
			const t = block.block_type;

			if (t === 12 || t === 13) {
				const { node, nextIndex } = parseList(childIds, i, t);
				out.push(node);
				i = nextIndex;
				continue;
			}

			blockCounter += 1;
			const currentIndex = blockCounter;

			if (t === 2) {
				const spans = parseElements(asRecord(block['text'])['elements'], currentIndex);
				const text = spansText(spans);
				if (text.trim() || spans.length > 0) {
					plainParts.push(text);
					out.push({ type: 'paragraph', spans });
				}
				i += 1;
				continue;
			}

			const headingSpec = HEADING_KEYS[t];
			if (headingSpec) {
				const spans = parseElements(asRecord(block[headingSpec.key])['elements'], currentIndex);
				const text = spansText(spans);
				plainParts.push(text);
				out.push({
					type: 'heading',
					level: headingSpec.level,
					id: makeHeadingId(text, usedHeadingIds),
					spans,
				});
				i += 1;
				continue;
			}

			if (t === 14) {
				const codeObj = asRecord(block['code']);
				const langCode = Number(asRecord(codeObj['style'])['language'] ?? 1);
				const language = FEISHU_CODE_ENUM_TO_LANGUAGE[langCode] ?? 'plaintext';
				const rawElements = Array.isArray(codeObj['elements']) ? codeObj['elements'] : [];
				const codeText = rawElements
					.map((item) => {
						const run = asRecord(asRecord(item)['text_run']);
						return typeof run['content'] === 'string' ? run['content'] : '';
					})
					.join('');
				plainParts.push(codeText);
				out.push({ type: 'code', language, code: codeText });
				i += 1;
				continue;
			}

			if (t === 15) {
				const spans = parseElements(asRecord(block['quote'])['elements'], currentIndex);
				plainParts.push(spansText(spans));
				out.push({ type: 'quote', children: [{ type: 'paragraph', spans }] });
				i += 1;
				continue;
			}

			if (t === 34) {
				const children = parseChildren(block.children ?? []);
				out.push({ type: 'quote', children });
				i += 1;
				continue;
			}

			if (t === 19) {
				const calloutObj = asRecord(block['callout']);
				const calloutType = mapCalloutColor(calloutObj['background_color']);
				const rawChildren = parseChildren(block.children ?? []);
				let title: string | undefined;
				let children = rawChildren;
				const first = rawChildren[0];
				if (
					rawChildren.length > 1 &&
					first?.type === 'paragraph' &&
					first.spans.length > 0 &&
					first.spans.every((span) => span.bold === true && !span.href)
				) {
					title = spansText(first.spans).trim();
					children = rawChildren.slice(1);
				}
				out.push(
					title
						? { type: 'callout', calloutType, title, children }
						: { type: 'callout', calloutType, children },
				);
				i += 1;
				continue;
			}

			if (t === 22) {
				out.push({ type: 'divider' });
				i += 1;
				continue;
			}

			if (t === 27) {
				const imgObj = asRecord(block['image']);
				const token = typeof imgObj['token'] === 'string' ? imgObj['token'].trim() : '';
				if (!token) {
					throw new Error(`正文第 ${currentIndex} 块图片缺少 token（可能未完成上传）`);
				}
				const stored = imagesByToken.get(token);
				if (!stored) {
					throw new Error(`正文第 ${currentIndex} 块图片（token=${token}）未完成对象存储转存`);
				}
				const caption = asRecord(imgObj['caption'])['content'];
				out.push({
					type: 'image',
					url: stored.url,
					width: stored.width,
					height: stored.height,
					alt: typeof caption === 'string' ? caption.trim() : '',
				});
				i += 1;
				continue;
			}

			if (t === 31) {
				const tableObj = asRecord(block['table']);
				const prop = asRecord(tableObj['property']);
				const rowSize = Number(prop['row_size'] ?? 0);
				const colSize = Number(prop['column_size'] ?? 0);
				const mergeInfo = Array.isArray(prop['merge_info']) ? prop['merge_info'] : [];
				for (const cellMerge of mergeInfo) {
					const m = asRecord(cellMerge);
					const rowSpan = Number(m['row_span'] ?? 1);
					const colSpan = Number(m['col_span'] ?? 1);
					if (rowSpan !== 1 || colSpan !== 1) {
						throw new Error(
							`正文第 ${currentIndex} 块表格包含不支持的合并单元格（row_span=${rowSpan}, col_span=${colSpan}），请拆分为标准表格`,
						);
					}
				}
				const cellIds = block.children ?? [];
				if (rowSize < 1 || colSize < 1 || cellIds.length !== rowSize * colSize) {
					throw new Error(
						`正文第 ${currentIndex} 块表格结构不完整（rows=${rowSize}, cols=${colSize}, cells=${cellIds.length}）`,
					);
				}
				const rows: BlogTableRow[] = [];
				for (let r = 0; r < rowSize; r++) {
					const cells: BlogBodyNode[][] = [];
					for (let c = 0; c < colSize; c++) {
						const cellBlock = byId.get(cellIds[r * colSize + c]!);
						if (!cellBlock || cellBlock.block_type !== 32) {
							throw new Error(`正文第 ${currentIndex} 块表格包含非法单元格块`);
						}
						cells.push(parseChildren(cellBlock.children ?? []));
					}
					rows.push({ cells });
				}
				out.push({
					type: 'table',
					hasHeaderRow: prop['header_row'] !== false,
					rows,
				});
				i += 1;
				continue;
			}

			const name = UNSUPPORTED_BLOCK_NAMES[t] ?? `未知块类型 (block_type=${t})`;
			throw new Error(`正文第 ${currentIndex} 块包含官网不支持的飞书元素：${name}`);
		}
		return out;
	};

	const nodes = parseChildren(root.children ?? []);
	return { nodes, plainText: plainParts.join('\n') };
}
