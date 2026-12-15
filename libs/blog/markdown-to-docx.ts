import { toFeishuExternalUrl } from './links.ts';
import type { BlogCalloutType } from './schema.ts';

export const FEISHU_CODE_LANGUAGE_TO_ENUM: Readonly<Record<string, number>> = {
	plaintext: 1,
	text: 1,
	txt: 1,
	bash: 7,
	sh: 60,
	shell: 60,
	zsh: 60,
	csharp: 8,
	cs: 8,
	cpp: 9,
	'c++': 9,
	c: 10,
	css: 12,
	dockerfile: 18,
	docker: 18,
	go: 22,
	golang: 22,
	html: 24,
	json: 28,
	jsonc: 28,
	java: 29,
	javascript: 30,
	js: 30,
	jsx: 30,
	kotlin: 32,
	kt: 32,
	markdown: 39,
	md: 39,
	nginx: 40,
	php: 43,
	python: 49,
	py: 49,
	ruby: 52,
	rb: 52,
	rust: 53,
	rs: 53,
	sql: 56,
	scala: 59,
	swift: 61,
	typescript: 63,
	ts: 63,
	tsx: 63,
	xml: 66,
	yaml: 67,
	yml: 67,
	graphql: 72,
	gql: 72,
	protobuf: 74,
	proto: 74,
	toml: 75,
};

export const FEISHU_CODE_ENUM_TO_LANGUAGE: Readonly<Record<number, string>> = {
	1: 'plaintext',
	7: 'bash',
	8: 'csharp',
	9: 'cpp',
	10: 'c',
	12: 'css',
	18: 'dockerfile',
	22: 'go',
	24: 'html',
	28: 'json',
	29: 'java',
	30: 'javascript',
	32: 'kotlin',
	39: 'markdown',
	40: 'nginx',
	43: 'php',
	49: 'python',
	52: 'ruby',
	53: 'rust',
	56: 'sql',
	59: 'scala',
	60: 'bash',
	61: 'swift',
	63: 'typescript',
	66: 'xml',
	67: 'yaml',
	72: 'graphql',
	74: 'protobuf',
	75: 'toml',
};

export type CompiledDocxPayload = {
	childrenId: string[];
	descendants: Record<string, unknown>[];
	imagePlaceholders: Array<{ blockId: string; imageKey: string }>;
};

type FeishuTextElement = {
	text_run: {
		content: string;
		text_element_style?: {
			bold?: boolean;
			italic?: boolean;
			strikethrough?: boolean;
			inline_code?: boolean;
			link?: { url: string };
		};
	};
};

const CALLOUT_COLORS: Record<BlogCalloutType, { background_color: number; border_color: number }> = {
	info: { background_color: 5, border_color: 5 },
	warning: { background_color: 3, border_color: 3 },
	danger: { background_color: 1, border_color: 1 },
	success: { background_color: 4, border_color: 4 },
};

const RAW_HTML_TAG = /<\/?[a-zA-Z][a-zA-Z0-9-]*(?:\s[^>]*)?\/?>/;
const CALLOUT_OPEN = /^<Callout(?:\s+([^>]*))?>\s*$/;
const CALLOUT_CLOSE = /^<\/Callout>\s*$/;
const FENCE_OPEN = /^(`{3,}|~{3,})([a-zA-Z0-9_+-]*)\s*$/;
const HEADING_LINE = /^(#{1,6})\s+(.+?)\s*#*\s*$/;
const HR_LINE = /^(?:---+|\*\*\*+|___+)\s*$/;
const IMAGE_LINE = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)\s*$/;
const LIST_LINE = /^(\s*)(?:([-*+])|(\d+)\.)\s+(.*)$/;
const TABLE_SEP_LINE = /^\s*\|?\s*:?-{1,}:?(?:\s*\|\s*:?-{1,}:?)+\s*\|?\s*$/;

function parseCalloutAttributes(attrStr: string): { calloutType: BlogCalloutType; title?: string } {
	const typeMatch = attrStr.match(/type=["']([^"']+)["']/);
	const titleMatch = attrStr.match(/title=["']([^"']+)["']/);
	const rawType = typeMatch?.[1] ?? 'info';
	const calloutType: BlogCalloutType =
		rawType === 'warn' || rawType === 'warning'
			? 'warning'
			: rawType === 'error' || rawType === 'danger'
				? 'danger'
				: rawType === 'success'
					? 'success'
					: 'info';
	return { calloutType, title: titleMatch?.[1] };
}

function assertNoRawHtmlOutsideCode(text: string): void {
	const stripped = text.replace(/`[^`]*`/g, '');
	const match = stripped.match(RAW_HTML_TAG);
	if (match) {
		throw new Error(`Markdown 包含不支持的原始 HTML 标签：${match[0]}`);
	}
}

type FeishuTextStyle = NonNullable<FeishuTextElement['text_run']['text_element_style']>;

function leadingIndent(line: string): number {
	let count = 0;
	for (const ch of line) {
		if (ch === ' ') count += 1;
		else if (ch === '\t') count += 4;
		else break;
	}
	return count;
}

function stripLeadingIndent(line: string, width: number): string {
	let remaining = width;
	let idx = 0;
	while (idx < line.length && remaining > 0) {
		const ch = line[idx];
		if (ch === ' ') {
			remaining -= 1;
			idx += 1;
		} else if (ch === '\t') {
			const consumed = Math.min(4, remaining);
			remaining -= consumed;
			idx += 1;
			if (consumed < 4) {
				return ' '.repeat(4 - consumed) + line.slice(idx);
			}
		} else {
			break;
		}
	}
	return line.slice(idx);
}

function findClosingInlineMarker(text: string, from: number, marker: '***' | '**' | '~~' | '*'): number {
	let i = from;
	while (i < text.length) {
		if (text[i] === '`') {
			const closeTick = text.indexOf('`', i + 1);
			if (closeTick !== -1) {
				i = closeTick + 1;
				continue;
			}
		}
		if (marker === '*') {
			// A `***` run closes a single-star span at its FIRST star: the remaining `**` is the
			// opener of the next span (e.g. `*斜体***加粗**` = italic(斜体) + bold(加粗)).
			if (text[i] === '*') {
				return i;
			}
			if (text.startsWith('**', i)) {
				i += 2;
				continue;
			}
		} else if (marker === '**') {
			// A `**` closer consumes the FIRST two stars of any run, so `**加粗***斜体*` closes the
			// bold span and leaves the third star to open the following italic span.
			if (text.startsWith('**', i)) {
				return i;
			}
		} else if (text.startsWith(marker, i)) {
			return i;
		}
		i += 1;
	}
	return -1;
}

/** Bound label/URL scans so pathological input cannot drive quadratic CPU on the draft hot path. */
const INLINE_LINK_SCAN_LIMIT = 2048;
/** Hard cap on failed link attempts per parsed segment; past it, `[` is treated as plain text. */
const INLINE_LINK_ATTEMPT_LIMIT = 10_000;

function matchInlineLink(text: string, openPos: number): { label: string; url: string; nextPos: number } | null {
	const labelLimit = Math.min(text.length, openPos + 1 + INLINE_LINK_SCAN_LIMIT);
	let i = openPos + 1;
	let depth = 1;
	while (i < labelLimit && depth > 0) {
		if (text[i] === '`') {
			const closeTick = text.indexOf('`', i + 1);
			if (closeTick !== -1) {
				i = Math.min(closeTick + 1, labelLimit);
				continue;
			}
		}
		if (text[i] === '[') depth += 1;
		else if (text[i] === ']') depth -= 1;
		if (depth > 0) i += 1;
	}
	if (depth !== 0 || i <= openPos + 1 || text[i + 1] !== '(') return null;
	const urlStart = i + 2;
	const urlLimit = Math.min(text.length, urlStart + INLINE_LINK_SCAN_LIMIT);
	let urlEnd = urlStart;
	while (urlEnd < urlLimit && text[urlEnd] !== ')' && !/\s/.test(text[urlEnd]!)) {
		urlEnd += 1;
	}
	if (urlEnd === urlStart || urlEnd >= urlLimit || text[urlEnd] !== ')') return null;
	return {
		label: text.slice(openPos + 1, i),
		url: text.slice(urlStart, urlEnd),
		nextPos: urlEnd + 1,
	};
}

function parseInlineElements(input: string): FeishuTextElement[] {
	assertNoRawHtmlOutsideCode(input);
	const elements: FeishuTextElement[] = [];
	const pushText = (content: string, style?: FeishuTextStyle) => {
		if (!content) return;
		const cleanStyle =
			style && Object.values(style).some((value) => value !== undefined && value !== false) ? style : undefined;
		elements.push({
			text_run: cleanStyle ? { content, text_element_style: cleanStyle } : { content },
		});
	};

	const parseInto = (text: string, inherited: FeishuTextStyle) => {
		let pos = 0;
		let plainStart = 0;
		let linkAttempts = INLINE_LINK_ATTEMPT_LIMIT;
		const flushPlain = (end: number) => {
			if (end > plainStart) {
				pushText(text.slice(plainStart, end), inherited);
			}
		};

		while (pos < text.length) {
			const ch = text[pos];
			if (ch === '`') {
				const close = text.indexOf('`', pos + 1);
				if (close > pos + 1) {
					flushPlain(pos);
					pushText(text.slice(pos + 1, close), { ...inherited, inline_code: true });
					pos = close + 1;
					plainStart = pos;
					continue;
				}
			} else if (ch === '[' && !inherited.link && linkAttempts > 0) {
				linkAttempts -= 1;
				const link = matchInlineLink(text, pos);
				if (link) {
					flushPlain(pos);
					const expanded = toFeishuExternalUrl(link.url);
					parseInto(link.label, { ...inherited, link: { url: encodeURIComponent(expanded) } });
					pos = link.nextPos;
					plainStart = pos;
					continue;
				}
			} else if (text.startsWith('***', pos)) {
				const close = findClosingInlineMarker(text, pos + 3, '***');
				if (close > pos + 3) {
					flushPlain(pos);
					parseInto(text.slice(pos + 3, close), { ...inherited, bold: true, italic: true });
					pos = close + 3;
					plainStart = pos;
					continue;
				}
			} else if (text.startsWith('**', pos)) {
				const close = findClosingInlineMarker(text, pos + 2, '**');
				if (close > pos + 2) {
					flushPlain(pos);
					parseInto(text.slice(pos + 2, close), { ...inherited, bold: true });
					pos = close + 2;
					plainStart = pos;
					continue;
				}
			} else if (text.startsWith('~~', pos)) {
				const close = findClosingInlineMarker(text, pos + 2, '~~');
				if (close > pos + 2) {
					flushPlain(pos);
					parseInto(text.slice(pos + 2, close), { ...inherited, strikethrough: true });
					pos = close + 2;
					plainStart = pos;
					continue;
				}
			} else if (ch === '*') {
				const close = findClosingInlineMarker(text, pos + 1, '*');
				if (close > pos + 1) {
					flushPlain(pos);
					parseInto(text.slice(pos + 1, close), { ...inherited, italic: true });
					pos = close + 1;
					plainStart = pos;
					continue;
				}
			}
			pos += 1;
		}
		flushPlain(text.length);
	};

	parseInto(input, {});
	if (elements.length === 0) {
		elements.push({ text_run: { content: '' } });
	}
	return elements;
}

function splitTableRow(line: string): string[] {
	const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
	return trimmed.split('|').map((cell) => cell.trim());
}

export function compileMarkdownToDocx(markdown: string): CompiledDocxPayload {
	const normalized = markdown.replace(/\r\n/g, '\n');
	const lines = normalized.split('\n');
	const descendants: Record<string, unknown>[] = [];
	const imagePlaceholders: Array<{ blockId: string; imageKey: string }> = [];
	let seq = 0;
	const nextId = () => `b_${++seq}`;

	const addBlock = (block: Record<string, unknown>): string => {
		const id = nextId();
		descendants.push({ block_id: id, ...block });
		return id;
	};

	const compileLines = (slice: string[]): string[] => {
		const topIds: string[] = [];
		let i = 0;

		while (i < slice.length) {
			const line = slice[i]!;
			const trimmed = line.trim();
			if (!trimmed) {
				i += 1;
				continue;
			}

			// 1. Fenced code block
			const fenceMatch = trimmed.match(FENCE_OPEN);
			if (fenceMatch) {
				const fence = fenceMatch[1]!;
				const fenceIndent = leadingIndent(line);
				const langKey = (fenceMatch[2] ?? '').toLowerCase();
				const codeLines: string[] = [];
				i += 1;
				while (i < slice.length && !slice[i]!.trim().startsWith(fence)) {
					codeLines.push(fenceIndent > 0 ? stripLeadingIndent(slice[i]!, fenceIndent) : slice[i]!);
					i += 1;
				}
				if (i < slice.length) i += 1;
				const language = FEISHU_CODE_LANGUAGE_TO_ENUM[langKey] ?? 1;
				topIds.push(
					addBlock({
						block_type: 14,
						code: {
							style: { language, wrap: false },
							elements: [{ text_run: { content: codeLines.join('\n') } }],
						},
					}),
				);
				continue;
			}

			// 2. <Callout> block
			const calloutMatch = trimmed.match(CALLOUT_OPEN);
			if (calloutMatch) {
				const { calloutType, title } = parseCalloutAttributes(calloutMatch[1] ?? '');
				const inner: string[] = [];
				i += 1;
				let closed = false;
				while (i < slice.length) {
					if (CALLOUT_CLOSE.test(slice[i]!.trim())) {
						closed = true;
						i += 1;
						break;
					}
					inner.push(slice[i]!);
					i += 1;
				}
				if (!closed) {
					throw new Error('Markdown 中存在未闭合的 <Callout> 标签');
				}
				const childIds: string[] = [];
				if (title) {
					childIds.push(
						addBlock({
							block_type: 2,
							text: { elements: [{ text_run: { content: title, text_element_style: { bold: true } } }] },
						}),
					);
				}
				childIds.push(...compileLines(inner));
				if (childIds.length === 0) {
					childIds.push(addBlock({ block_type: 2, text: { elements: [{ text_run: { content: '' } }] } }));
				}
				const colors = CALLOUT_COLORS[calloutType];
				topIds.push(
					addBlock({
						block_type: 19,
						callout: {
							background_color: colors.background_color,
							border_color: colors.border_color,
						},
						children: childIds,
					}),
				);
				continue;
			}

			// 3. Reject raw standalone HTML
			if (RAW_HTML_TAG.test(trimmed) && trimmed.startsWith('<')) {
				throw new Error(`Markdown 包含不支持的原始 HTML：${trimmed.slice(0, 80)}`);
			}

			// 4. Horizontal rule
			if (HR_LINE.test(trimmed)) {
				topIds.push(addBlock({ block_type: 22, divider: {} }));
				i += 1;
				continue;
			}

			// 5. Headings (# .. ######)
			const headingMatch = trimmed.match(HEADING_LINE);
			if (headingMatch) {
				const level = headingMatch[1]!.length;
				const blockType = 2 + level; // 3=heading1 .. 8=heading6
				const key = `heading${level}`;
				topIds.push(
					addBlock({
						block_type: blockType,
						[key]: { elements: parseInlineElements(headingMatch[2]!) },
					}),
				);
				i += 1;
				continue;
			}

			// 6. Standalone image line ![alt](image:<key>)
			const imageMatch = trimmed.match(IMAGE_LINE);
			if (imageMatch) {
				const target = imageMatch[2]!;
				if (!target.startsWith('image:') || target.length <= 'image:'.length) {
					throw new Error(`正文图片必须使用 image:<key> 占位符上传，不支持外链图片：${target}`);
				}
				const imageKey = target.slice('image:'.length);
				const blockId = addBlock({
					block_type: 27,
					image: { caption: { content: (imageMatch[1] ?? '').trim() } },
				});
				imagePlaceholders.push({ blockId, imageKey });
				topIds.push(blockId);
				i += 1;
				continue;
			}

			// 7. GFM Table
			if (trimmed.includes('|') && i + 1 < slice.length && TABLE_SEP_LINE.test(slice[i + 1]!.trim())) {
				const headerCells = splitTableRow(trimmed);
				const rows: string[][] = [headerCells];
				i += 2;
				while (i < slice.length) {
					const rowLine = slice[i]!.trim();
					if (!rowLine || !rowLine.includes('|')) break;
					rows.push(splitTableRow(rowLine));
					i += 1;
				}
				const colCount = Math.max(...rows.map((r) => r.length));
				const cellIds: string[] = [];
				for (const row of rows) {
					for (let c = 0; c < colCount; c++) {
						const cellText = row[c] ?? '';
						const textBlockId = addBlock({
							block_type: 2,
							text: { elements: parseInlineElements(cellText) },
						});
						cellIds.push(
							addBlock({
								block_type: 32,
								table_cell: {},
								children: [textBlockId],
							}),
						);
					}
				}
				topIds.push(
					addBlock({
						block_type: 31,
						table: {
							property: {
								row_size: rows.length,
								column_size: colCount,
								header_row: true,
							},
						},
						children: cellIds,
					}),
				);
				continue;
			}

			// 8. Blockquote
			if (trimmed.startsWith('>')) {
				const quoteLines: string[] = [];
				while (i < slice.length && slice[i]!.trim().startsWith('>')) {
					quoteLines.push(slice[i]!.trim().replace(/^>\s?/, ''));
					i += 1;
				}
				topIds.push(
					addBlock({
						block_type: 15,
						quote: { elements: parseInlineElements(quoteLines.join(' ').trim()) },
					}),
				);
				continue;
			}

			// 9. Nested bullet / ordered lists (including indented continuation blocks such as fenced code)
			if (LIST_LINE.test(line)) {
				const stack: Array<{ indent: number; ordered: boolean; block: Record<string, unknown>; id: string }> =
					[];
				while (i < slice.length) {
					const currentLine = slice[i]!;
					if (!currentLine.trim()) {
						let nextIdx = i + 1;
						while (nextIdx < slice.length && !slice[nextIdx]!.trim()) {
							nextIdx += 1;
						}
						if (nextIdx >= slice.length || stack.length === 0) break;
						const nextLine = slice[nextIdx]!;
						const nextMatch = nextLine.match(LIST_LINE);
						if (nextMatch) {
							const nextIndent = leadingIndent(nextLine);
							const nextOrdered = nextMatch[3] !== undefined;
							if (nextIndent === stack[0]!.indent && nextOrdered !== stack[0]!.ordered) {
								break;
							}
							i = nextIdx;
							continue;
						}
						if (leadingIndent(nextLine) > stack[0]!.indent) {
							i = nextIdx;
							continue;
						}
						break;
					}

					const match = currentLine.match(LIST_LINE);
					if (match) {
						const indent = match[1]!.replace(/\t/g, '    ').length;
						const ordered = match[3] !== undefined;
						if (stack.length > 0 && indent === stack[0]!.indent && ordered !== stack[0]!.ordered) {
							break;
						}
						const text = match[4]!.trim();
						const id = nextId();
						const block: Record<string, unknown> = ordered
							? { block_id: id, block_type: 13, ordered: { elements: parseInlineElements(text) } }
							: { block_id: id, block_type: 12, bullet: { elements: parseInlineElements(text) } };
						descendants.push(block);

						while (stack.length > 0 && stack[stack.length - 1]!.indent >= indent) {
							stack.pop();
						}
						if (stack.length === 0) {
							topIds.push(id);
						} else {
							const parent = stack[stack.length - 1]!.block;
							const existing = Array.isArray(parent['children']) ? (parent['children'] as string[]) : [];
							existing.push(id);
							parent['children'] = existing;
						}
						stack.push({ indent, ordered, block, id });
						i += 1;
						continue;
					}

					const lineIndent = leadingIndent(currentLine);
					if (stack.length === 0 || lineIndent <= stack[0]!.indent) {
						break;
					}
					while (stack.length > 1 && stack[stack.length - 1]!.indent >= lineIndent) {
						stack.pop();
					}
					const owner = stack[stack.length - 1]!;
					const dedentWidth = lineIndent;
					const nestedLines: string[] = [];
					let openFence: string | null = null;
					let inCallout = false;

					while (i < slice.length) {
						const raw = slice[i]!;
						const rawTrim = raw.trim();
						if (openFence) {
							nestedLines.push(stripLeadingIndent(raw, dedentWidth));
							i += 1;
							if (rawTrim.startsWith(openFence)) {
								openFence = null;
							}
							continue;
						}
						if (inCallout) {
							nestedLines.push(stripLeadingIndent(raw, dedentWidth));
							i += 1;
							if (CALLOUT_CLOSE.test(rawTrim)) {
								inCallout = false;
							}
							continue;
						}
						if (!rawTrim) break;
						if (LIST_LINE.test(raw)) break;
						if (leadingIndent(raw) <= owner.indent) break;

						const innerFence = rawTrim.match(FENCE_OPEN);
						if (innerFence) {
							openFence = innerFence[1]!;
						} else if (CALLOUT_OPEN.test(rawTrim)) {
							inCallout = true;
						}
						nestedLines.push(stripLeadingIndent(raw, dedentWidth));
						i += 1;
					}

					if (nestedLines.length === 0) break;
					const nestedIds = compileLines(nestedLines);
					if (nestedIds.length > 0) {
						const existing = Array.isArray(owner.block['children'])
							? (owner.block['children'] as string[])
							: [];
						existing.push(...nestedIds);
						owner.block['children'] = existing;
					}
				}
				continue;
			}

			// 10. Regular paragraph (collect contiguous text lines)
			const paraLines: string[] = [];
			while (i < slice.length) {
				const next = slice[i]!;
				const nextTrim = next.trim();
				if (
					!nextTrim ||
					FENCE_OPEN.test(nextTrim) ||
					CALLOUT_OPEN.test(nextTrim) ||
					HR_LINE.test(nextTrim) ||
					HEADING_LINE.test(nextTrim) ||
					IMAGE_LINE.test(nextTrim) ||
					nextTrim.startsWith('>') ||
					LIST_LINE.test(next) ||
					(nextTrim.includes('|') && i + 1 < slice.length && TABLE_SEP_LINE.test(slice[i + 1]!.trim()))
				) {
					break;
				}
				paraLines.push(nextTrim);
				i += 1;
			}
			topIds.push(
				addBlock({
					block_type: 2,
					text: { elements: parseInlineElements(paraLines.join(' ')) },
				}),
			);
		}

		return topIds;
	};

	const childrenId = compileLines(lines);
	return { childrenId, descendants, imagePlaceholders };
}
