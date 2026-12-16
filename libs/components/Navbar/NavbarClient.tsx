'use client';

import { AnimatePresence, motion } from 'motion/react';
import React from 'react';
import { createPortal } from 'react-dom';
import { useTranslations } from '@/libs/i18n/client';
import { Link, usePathname } from '@/libs/i18n/navigation';
import { cn } from '@/libs/utils/styling';
import { filterNavLinks } from './nav-links';
import { useVibegameNavEnabled } from './use-vibegame-nav-enabled';

interface NavLink {
	textI18nKey: string;
	href: string;
	panel?: React.ReactNode;
	feature?: 'vibegame';
}

interface NavbarClientProps {
	links: NavLink[];
	className?: string;
	headerHeight?: number;
	desktopBreakpoint?: 'lg' | 'xl';
}

const PRODUCTS_PANEL_ID = 'navbar-products-panel';

export function NavbarClient({ links, className, headerHeight = 64, desktopBreakpoint = 'lg' }: NavbarClientProps) {
	const desktopVisibility = desktopBreakpoint === 'xl' ? 'xl:block' : 'lg:block';
	const t = useTranslations();
	const pathname = usePathname();
	const vibegameEnabled = useVibegameNavEnabled();
	const visibleLinks = React.useMemo(() => filterNavLinks(links, vibegameEnabled), [links, vibegameEnabled]);
	const [openedPanel, setOpenedPanel] = React.useState('');
	const [mounted, setMounted] = React.useState(false);
	const prevPathnameRef = React.useRef(pathname);
	const closeTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
	const triggerRef = React.useRef<HTMLAnchorElement | null>(null);
	const panelRef = React.useRef<HTMLDivElement | null>(null);
	const suppressFocusOpenRef = React.useRef(false);

	const openedItem = visibleLinks.find((item) => item.href === openedPanel && item.panel);
	const activeHref = React.useMemo(() => {
		let matched = '';
		for (const item of visibleLinks) {
			const isMatch = pathname === item.href || (pathname?.startsWith(`${item.href}/`) ?? false);
			if (isMatch && item.href.length > matched.length) {
				matched = item.href;
			}
		}
		return matched;
	}, [visibleLinks, pathname]);

	const clearCloseTimer = React.useCallback(() => {
		if (closeTimerRef.current !== null) {
			clearTimeout(closeTimerRef.current);
			closeTimerRef.current = null;
		}
	}, []);

	const openPanel = React.useCallback(
		(href: string) => {
			clearCloseTimer();
			setOpenedPanel(href);
		},
		[clearCloseTimer],
	);

	const closeImmediately = React.useCallback(() => {
		clearCloseTimer();
		setOpenedPanel('');
	}, [clearCloseTimer]);

	const scheduleClose = React.useCallback(() => {
		clearCloseTimer();
		closeTimerRef.current = setTimeout(() => {
			closeTimerRef.current = null;
			setOpenedPanel('');
		}, 300);
	}, [clearCloseTimer]);

	React.useEffect(() => {
		setMounted(true);
		return clearCloseTimer;
	}, [clearCloseTimer]);

	React.useEffect(() => {
		if (!openedPanel) return;
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				const isFocusInsidePanel = panelRef.current?.contains(document.activeElement) ?? false;
				closeImmediately();
				if (isFocusInsidePanel && triggerRef.current && document.activeElement !== triggerRef.current) {
					suppressFocusOpenRef.current = true;
					triggerRef.current.focus();
				}
			}
		};
		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	}, [openedPanel, closeImmediately]);

	React.useEffect(() => {
		if (prevPathnameRef.current === pathname) return;
		prevPathnameRef.current = pathname;
		closeImmediately();
	}, [pathname, closeImmediately]);

	return (
		<>
			<nav
				aria-label='主导航'
				className={cn('flex items-center', className)}
			>
				<ul className='flex items-center gap-0'>
					{visibleLinks.map((item) => {
						const isCurrent = activeHref === item.href;
						if (item.panel) {
							const isOpen = openedPanel === item.href;
							return (
								<li
									key={item.href}
									className='relative'
									onMouseEnter={() => {
										suppressFocusOpenRef.current = false;
										openPanel(item.href);
									}}
									onMouseLeave={scheduleClose}
								>
									<Link
										ref={triggerRef}
										href={item.href}
										aria-current={isCurrent ? 'page' : undefined}
										aria-expanded={isOpen}
										aria-haspopup='true'
										aria-controls={isOpen ? PRODUCTS_PANEL_ID : undefined}
										onClick={closeImmediately}
										onFocus={() => {
											if (suppressFocusOpenRef.current) {
												suppressFocusOpenRef.current = false;
												return;
											}
											openPanel(item.href);
										}}
										onBlur={() => {
											suppressFocusOpenRef.current = false;
										}}
										onKeyDown={(event) => {
											if (event.key === ' ') {
												event.preventDefault();
												if (isOpen) {
													closeImmediately();
												} else {
													openPanel(item.href);
												}
											} else if (event.key === 'Enter' && !isOpen) {
												event.preventDefault();
												openPanel(item.href);
											} else if (event.key === 'ArrowDown') {
												event.preventDefault();
												openPanel(item.href);
												window.requestAnimationFrame(() => {
													panelRef.current
														?.querySelector<HTMLElement>('button, a[href]')
														?.focus();
												});
											}
										}}
										className={cn(
											'inline-flex h-auto rounded-md bg-transparent px-3 py-2 text-sm font-normal whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff] xl:px-4',
											isOpen
												? 'bg-accent/50 text-accent-foreground'
												: 'hover:bg-accent hover:text-accent-foreground',
											isCurrent && 'text-brand font-medium',
										)}
									>
										{t(item.textI18nKey)}
									</Link>
								</li>
							);
						}

						return (
							<li
								key={item.href}
								onMouseEnter={closeImmediately}
								onFocus={closeImmediately}
							>
								<Link
									href={item.href}
									aria-current={isCurrent ? 'page' : undefined}
									className={cn(
										'hover:bg-accent hover:text-accent-foreground inline-flex h-auto rounded-md bg-transparent px-3 py-2 text-sm font-normal whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff] xl:px-4',
										isCurrent && 'text-brand font-medium',
									)}
								>
									{t(item.textI18nKey)}
								</Link>
							</li>
						);
					})}
				</ul>
			</nav>

			{mounted &&
				createPortal(
					<>
						<AnimatePresence>
							{openedPanel && (
								<motion.button
									type='button'
									aria-label='关闭产品菜单遮罩'
									onClick={closeImmediately}
									initial={{ opacity: 0 }}
									animate={{ opacity: 1 }}
									exit={{ opacity: 0 }}
									transition={{ duration: 0.2, ease: [0.32, 0.72, 0, 1] }}
									style={{ top: headerHeight }}
									className={cn(
										'fixed inset-x-0 bottom-0 z-40 hidden bg-black/35',
										desktopVisibility,
									)}
								/>
							)}
						</AnimatePresence>

						<AnimatePresence>
							{openedItem?.panel && (
								<motion.div
									ref={panelRef}
									id={PRODUCTS_PANEL_ID}
									role='region'
									aria-label='产品导航菜单'
									initial={{ height: 0 }}
									animate={{ height: 'auto' }}
									exit={{ height: 0 }}
									transition={{ duration: 0.25, ease: [0.32, 0.72, 0, 1] }}
									style={{ top: headerHeight }}
									onMouseEnter={clearCloseTimer}
									onMouseLeave={scheduleClose}
									onFocus={clearCloseTimer}
									onClick={(event) => {
										if (event.target instanceof Element && event.target.closest('a')) {
											closeImmediately();
										}
									}}
									className={cn(
										'bg-card fixed inset-x-0 z-50 hidden w-screen overflow-hidden border-t',
										desktopVisibility,
									)}
								>
									<div className='to-card h-90 bg-linear-to-r from-blue-100/30 from-50% to-50%'>
										{openedItem.panel}
									</div>
								</motion.div>
							)}
						</AnimatePresence>
					</>,
					document.body,
				)}
		</>
	);
}
