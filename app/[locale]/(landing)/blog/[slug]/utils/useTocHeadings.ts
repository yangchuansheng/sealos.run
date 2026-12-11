'use client';

import React from 'react';

export interface TOCItem {
	id: string;
	text: string;
	level: number;
}

export interface VisibleHeading {
	id: string;
	level: number;
	content: string;
}

export function useTocHeadings() {
	const [toc, setToc] = React.useState<TOCItem[]>([]);
	const [activeId, setActiveId] = React.useState<string>('');
	const [visibleHeadings, setVisibleHeadings] = React.useState<VisibleHeading[]>([]);

	React.useEffect(() => {
		const rawHeadings = Array.from(document.querySelectorAll('article h2[id], article h3[id]'));
		const seenIds = new Set<string>();
		const validHeadings: Element[] = [];
		const items: TOCItem[] = [];

		for (const heading of rawHeadings) {
			const id = heading.id.trim();
			const text = (heading.textContent ?? '').trim();
			if (!id || !text || seenIds.has(id)) {
				continue;
			}
			seenIds.add(id);
			validHeadings.push(heading);
			items.push({
				id,
				text,
				level: Number(heading.tagName.charAt(1)),
			});
		}

		setToc(items);
		if (items.length === 0) {
			setActiveId('');
			setVisibleHeadings([]);
			return;
		}

		const headingDataMap = new Map<string, VisibleHeading>();
		for (const item of items) {
			headingDataMap.set(item.id, {
				id: item.id,
				level: item.level,
				content: item.text,
			});
		}

		const sortByTocOrder = (list: VisibleHeading[]) => {
			list.sort((a, b) => {
				const indexA = items.findIndex((item) => item.id === a.id);
				const indexB = items.findIndex((item) => item.id === b.id);
				return indexA - indexB;
			});
			return list;
		};

		const observer = new IntersectionObserver(
			(entries) => {
				setVisibleHeadings((prev) => {
					const next = new Map<string, VisibleHeading>();
					for (const heading of prev) {
						next.set(heading.id, heading);
					}

					for (const entry of entries) {
						const data = headingDataMap.get(entry.target.id.trim());
						if (!data) continue;

						if (entry.isIntersecting) {
							next.set(data.id, data);
						} else {
							next.delete(data.id);
						}
					}

					const visibleArray = sortByTocOrder(Array.from(next.values()));
					if (visibleArray[0]) {
						setActiveId(visibleArray[0].id);
					}
					return visibleArray;
				});
			},
			{ rootMargin: '0px' },
		);

		for (const heading of validHeadings) {
			observer.observe(heading);
		}

		const checkAllHeadings = () => {
			const visibleSet = new Set<string>();
			for (const heading of validHeadings) {
				const rect = heading.getBoundingClientRect();
				const isVisible = rect.bottom > 0 && rect.top < window.innerHeight;
				if (isVisible) {
					visibleSet.add(heading.id.trim());
				}
			}

			if (visibleSet.size > 0) {
				const nextVisible: VisibleHeading[] = [];
				for (const headingId of visibleSet) {
					const data = headingDataMap.get(headingId);
					if (data) nextVisible.push(data);
				}
				const visibleArray = sortByTocOrder(nextVisible);
				setVisibleHeadings(visibleArray);
				if (visibleArray[0]) {
					setActiveId(visibleArray[0].id);
				}
			}
		};

		const timer = setTimeout(checkAllHeadings, 100);

		return () => {
			clearTimeout(timer);
			observer.disconnect();
		};
	}, []);

	return { toc, activeId, visibleHeadings };
}
