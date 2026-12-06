import type React from 'react';
import { tokenizeCode } from '@/libs/blog/code-highlight';
import type { BlogBodyNode, BlogInlineSpan, BlogTableRow } from '@/libs/blog/schema';
import { Callout, Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from '@/libs/components/prose';
import { Link } from '@/libs/i18n/navigation';
import { CodeBlockClient } from './CodeBlockClient';

function isSafeBlogHref(href: string): boolean {
	if (href.startsWith('#')) return true;
	if (href.startsWith('/') && !href.startsWith('//')) return true;
	const lower = href.trim().toLowerCase();
	return lower.startsWith('https://') || lower.startsWith('http://') || lower.startsWith('mailto:');
}

function renderSpan(span: BlogInlineSpan, key: string): React.ReactNode {
	let content: React.ReactNode = span.text;

	if (span.code) {
		content = <code className='bg-muted rounded px-1.5 py-0.5 font-mono text-sm'>{content}</code>;
	}
	if (span.bold) {
		content = <strong>{content}</strong>;
	}
	if (span.italic) {
		content = <em>{content}</em>;
	}
	if (span.strikethrough) {
		content = <s>{content}</s>;
	}

	if (span.href && isSafeBlogHref(span.href)) {
		const isMailto = span.href.toLowerCase().startsWith('mailto:');
		const isExternal =
			span.external === true ||
			isMailto ||
			span.href.toLowerCase().startsWith('https://') ||
			span.href.toLowerCase().startsWith('http://');

		if (isExternal) {
			return (
				<a
					key={key}
					href={span.href}
					target={isMailto ? undefined : '_blank'}
					rel={isMailto ? undefined : 'noopener noreferrer'}
				>
					{content}
				</a>
			);
		}

		return (
			<Link
				key={key}
				href={span.href}
			>
				{content}
			</Link>
		);
	}

	return <span key={key}>{content}</span>;
}

function renderSpans(spans: readonly BlogInlineSpan[], prefix: string): React.ReactNode {
	return spans.map((span, idx) => renderSpan(span, `${prefix}-s${idx}`));
}

function renderCellNodes(cellNodes: readonly BlogBodyNode[], prefix: string): React.ReactNode {
	if (cellNodes.length === 1 && cellNodes[0]?.type === 'paragraph') {
		return renderSpans(cellNodes[0].spans, `${prefix}-p0`);
	}
	return renderNodes(cellNodes, prefix);
}

function renderTableRow(row: BlogTableRow, isHeader: boolean, prefix: string): React.ReactNode {
	return (
		<TableRow key={prefix}>
			{row.cells.map((cellNodes, colIdx) => {
				const cellKey = `${prefix}-c${colIdx}`;
				if (isHeader) {
					return <TableHeaderCell key={cellKey}>{renderCellNodes(cellNodes, cellKey)}</TableHeaderCell>;
				}
				return <TableCell key={cellKey}>{renderCellNodes(cellNodes, cellKey)}</TableCell>;
			})}
		</TableRow>
	);
}

function renderHeading(
	level: 2 | 3 | 4 | 5 | 6,
	id: string,
	spans: readonly BlogInlineSpan[],
	key: string,
): React.ReactNode {
	const children = renderSpans(spans, key);
	const className = 'scroll-mt-24';
	switch (level) {
		case 2:
			return (
				<h2
					key={key}
					id={id}
					className={className}
				>
					{children}
				</h2>
			);
		case 3:
			return (
				<h3
					key={key}
					id={id}
					className={className}
				>
					{children}
				</h3>
			);
		case 4:
			return (
				<h4
					key={key}
					id={id}
					className={className}
				>
					{children}
				</h4>
			);
		case 5:
			return (
				<h5
					key={key}
					id={id}
					className={className}
				>
					{children}
				</h5>
			);
		case 6:
			return (
				<h6
					key={key}
					id={id}
					className={className}
				>
					{children}
				</h6>
			);
	}
}

function renderNode(node: BlogBodyNode, key: string): React.ReactNode {
	switch (node.type) {
		case 'heading':
			return renderHeading(node.level, node.id, node.spans, key);

		case 'paragraph':
			return <p key={key}>{renderSpans(node.spans, key)}</p>;

		case 'list': {
			const ListTag = node.ordered ? 'ol' : 'ul';
			return (
				<ListTag key={key}>
					{node.items.map((item, idx) => {
						const itemKey = `${key}-li${idx}`;
						return (
							<li key={itemKey}>
								{renderSpans(item.spans, itemKey)}
								{item.children &&
									item.children.length > 0 &&
									renderNodes(item.children, `${itemKey}-sub`)}
							</li>
						);
					})}
				</ListTag>
			);
		}

		case 'code': {
			const tokens = tokenizeCode(node.code, node.language);
			let offset = 0;
			const keyedTokens = tokens.map((token) => {
				const start = offset;
				offset += token.text.length;
				return { start, token };
			});
			return (
				<CodeBlockClient
					key={key}
					code={node.code}
					language={node.language}
				>
					<code className='hljs'>
						{keyedTokens.map(({ start, token }) =>
							token.className ? (
								<span
									key={`${key}-o${start}`}
									className={token.className}
								>
									{token.text}
								</span>
							) : (
								<span key={`${key}-o${start}`}>{token.text}</span>
							),
						)}
					</code>
				</CodeBlockClient>
			);
		}

		case 'quote':
			return <blockquote key={key}>{renderNodes(node.children, `${key}-q`)}</blockquote>;

		case 'callout':
			return (
				<Callout
					key={key}
					type={node.calloutType}
					title={node.title}
				>
					{renderNodes(node.children, `${key}-c`)}
				</Callout>
			);

		case 'divider':
			return <hr key={key} />;

		case 'image':
			return (
				<figure
					key={key}
					className='my-6'
				>
					{/* biome-ignore lint/performance/noImgElement: serve runtime OSS blog body images directly with intrinsic dimensions */}
					<img
						src={node.url}
						width={node.width}
						height={node.height}
						alt={node.alt}
						loading='lazy'
						className='h-auto max-w-full rounded-sm'
					/>
				</figure>
			);

		case 'table': {
			const headerRow = node.hasHeaderRow ? node.rows[0] : undefined;
			const bodyRows = node.hasHeaderRow ? node.rows.slice(1) : node.rows;
			return (
				<div
					key={key}
					className='my-6'
				>
					<Table>
						{headerRow && <TableHead>{renderTableRow(headerRow, true, `${key}-th`)}</TableHead>}
						{bodyRows.length > 0 && (
							<TableBody>
								{bodyRows.map((row, rowIdx) => renderTableRow(row, false, `${key}-tr${rowIdx}`))}
							</TableBody>
						)}
					</Table>
				</div>
			);
		}
	}
}

function renderNodes(nodes: readonly BlogBodyNode[], prefix: string): React.ReactNode {
	return nodes.map((node, idx) => renderNode(node, `${prefix}-n${idx}`));
}

export function FeishuBlogRenderer({ blocks }: { blocks: BlogBodyNode[] }): React.JSX.Element {
	return <>{renderNodes(blocks, 'blog')}</>;
}
