'use client';

import { AnimatePresence, motion } from 'motion/react';
import React from 'react';
import { SolutionsLeadDialog } from '@/app/[locale]/(landing)/solutions/components/SolutionsLeadDialog';
import {
	ArrowUpRightIcon,
	BoxIcon,
	ChevronUpIcon,
	ContactIcon,
	CubesIcon,
	DatabaseIcon,
	MenuIcon,
	ModelIcon,
	ObjectStorageIcon,
	RocketIcon,
	XIcon,
} from '@/assets/icons';
import { buttonVariants } from '@/libs/components/ui/button';
import { Icon } from '@/libs/components/ui/icon';
import {
	NavigationMenu,
	NavigationMenuItem,
	NavigationMenuLink,
	NavigationMenuList,
} from '@/libs/components/ui/navigation-menu';
import { useTranslations } from '@/libs/i18n/client';
import { Link, usePathname } from '@/libs/i18n/navigation';
import { cn } from '@/libs/utils/styling';
import { NavbarMobileContext } from './NavbarContainer';

interface NavLink {
	textI18nKey: string;
	href: string;
	panel?: React.ReactNode;
}

interface NavbarMobileNavProps {
	links: NavLink[];
	contactLabel: string;
	contactFormConfig: {
		endpoint: string;
		version: string;
	};
	downloadHref: string;
	downloadLabel: string;
	webConsoleHref: string;
	webConsoleLabel: string;
}

const MOBILE_DRAWER_ID = 'navbar-mobile-drawer';
const FOCUSABLE_SELECTOR =
	'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const productItems = [
	{
		id: 'launchpad',
		label: '应用管理',
		href: '/products/launchpad',
		icon: BoxIcon,
	},
	{
		id: 'database',
		label: '数据库',
		href: '/products/database',
		icon: DatabaseIcon,
	},
	{ id: 'oss', label: '对象存储', href: '/products/oss', icon: ObjectStorageIcon },
	{ id: 'devbox', label: 'DevBox', href: '/products/devbox', icon: RocketIcon },
	{
		id: 'aiproxy',
		label: 'AI 网关',
		href: '/products/aiproxy',
		icon: ModelIcon,
	},
	{ id: 'app', label: '应用商店', href: '/products/app-store', icon: CubesIcon },
] as const;

export function NavbarMobileNav({
	links,
	contactLabel,
	contactFormConfig,
	downloadHref,
	downloadLabel,
	webConsoleHref,
	webConsoleLabel,
}: NavbarMobileNavProps) {
	const t = useTranslations();
	const pathname = usePathname();
	const { open, setOpen } = React.useContext(NavbarMobileContext);

	const [productsOpen, setProductsOpen] = React.useState(true);
	const [contactOpen, setContactOpen] = React.useState(false);
	const prevPathnameRef = React.useRef(pathname);
	const menuButtonRef = React.useRef<HTMLButtonElement | null>(null);
	const drawerRef = React.useRef<HTMLDivElement | null>(null);
	const shouldReturnFocusRef = React.useRef(false);

	const closeDrawer = React.useCallback(
		(restoreFocus: boolean) => {
			shouldReturnFocusRef.current = restoreFocus;
			setOpen(false);
		},
		[setOpen],
	);

	React.useEffect(() => {
		if (!open) {
			if (shouldReturnFocusRef.current) {
				shouldReturnFocusRef.current = false;
				menuButtonRef.current?.focus();
			}
			return;
		}

		const focusTimer = window.requestAnimationFrame(() => {
			const firstFocusable = drawerRef.current?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
			firstFocusable?.focus();
		});

		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				event.preventDefault();
				closeDrawer(true);
				return;
			}
			if (event.key !== 'Tab' || !drawerRef.current) return;

			const focusables = Array.from(drawerRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
				(el) => el.offsetParent !== null,
			);

			if (focusables.length === 0) return;

			const first = focusables[0];
			const last = focusables[focusables.length - 1];
			const active = document.activeElement;

			if (event.shiftKey) {
				if (active === first || !focusables.includes(active as HTMLElement)) {
					event.preventDefault();
					last?.focus();
				}
			} else if (active === last || !focusables.includes(active as HTMLElement)) {
				event.preventDefault();
				first?.focus();
			}
		};

		window.addEventListener('keydown', onKeyDown);
		return () => {
			window.cancelAnimationFrame(focusTimer);
			window.removeEventListener('keydown', onKeyDown);
		};
	}, [open, closeDrawer]);

	React.useEffect(() => {
		if (prevPathnameRef.current === pathname) return;
		prevPathnameRef.current = pathname;
		// Close the panel after navigation.
		closeDrawer(false);
	}, [pathname, closeDrawer]);

	const menuLinks = links.filter((l) => !l.panel && l.href !== '/products/app-store');
	const productsLink = links.find((l) => l.panel);

	return (
		<div className='relative flex items-center gap-2'>
			<Link
				href={downloadHref}
				data-track='cta_click'
				data-track-label='navbar_mobile_header_download'
				className='bg-[#171717] inline-flex h-9 items-center justify-center rounded-full px-3.5 text-xs font-medium whitespace-nowrap text-white transition-colors hover:bg-black active:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
			>
				{downloadLabel}
			</Link>

			<button
				ref={menuButtonRef}
				type='button'
				aria-label={open ? '关闭导航菜单' : '打开导航菜单'}
				aria-expanded={open}
				aria-controls={MOBILE_DRAWER_ID}
				onClick={() => (open ? closeDrawer(true) : setOpen(true))}
				className={cn(
					buttonVariants({ variant: 'ghost', size: 'icon' }),
					'size-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]',
				)}
			>
				<Icon
					src={open ? XIcon : MenuIcon}
					className='size-6'
				/>
			</button>

			<AnimatePresence>
				{open && (
					<motion.div
						ref={drawerRef}
						id={MOBILE_DRAWER_ID}
						role='dialog'
						aria-modal='true'
						aria-label='移动端导航菜单'
						initial={{ opacity: 0 }}
						animate={{ opacity: 1 }}
						exit={{ opacity: 0 }}
						transition={{ duration: 0.25, ease: [0.32, 0.72, 0, 1] }}
						className='bg-background fixed inset-x-0 top-16 bottom-0 z-50 w-screen shadow-sm'
					>
						<motion.div
							initial={{ height: 0 }}
							animate={{ height: 'calc(100dvh - 4rem)' }}
							exit={{ height: 0 }}
							transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
							className='w-screen overflow-hidden'
						>
							<div className='bg-background h-full w-screen overflow-y-auto pt-3 pb-8'>
								<div className='container flex w-full flex-col px-4'>
									{/* Primary Download CTA */}
									<div className='border-border mb-3 rounded-xl border bg-[#f5f8ff]/80 p-3.5'>
										<Link
											href={downloadHref}
											onClick={() => closeDrawer(false)}
											data-track='cta_click'
											data-track-label='navbar_mobile_drawer_download'
											className='bg-[#171717] inline-flex h-10 w-full items-center justify-center rounded-full px-4 text-sm font-medium text-white transition-colors hover:bg-black active:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
										>
											{downloadLabel}
										</Link>
										<p className='text-muted-foreground mt-2 text-center text-xs leading-relaxed'>
											首次下载登录并完成实名，赠{' '}
											<strong className='text-brand font-semibold tabular-nums'>¥10</strong> 余额
										</p>
									</div>

									{/* Products */}
									<div className='flex w-full flex-col'>
										<div className='flex w-full items-center justify-between gap-2'>
											<Link
												href={productsLink?.href ?? '/products'}
												onClick={() => closeDrawer(false)}
												className={cn(
													'flex-1 rounded-md px-2 py-3 text-sm',
													pathname === (productsLink?.href ?? '/products')
														? 'text-brand font-medium'
														: 'text-foreground',
												)}
											>
												{productsLink ? t(productsLink.textI18nKey) : '产品'}
											</Link>
											<button
												type='button'
												aria-label={productsOpen ? '收起产品列表' : '展开产品列表'}
												aria-expanded={productsOpen}
												onClick={() => setProductsOpen((v) => !v)}
												className='text-muted-foreground hover:text-foreground rounded-md p-2 transition-colors'
											>
												<Icon
													src={ChevronUpIcon}
													className={cn(
														'size-4 transition-transform',
														productsOpen ? '' : 'rotate-180',
													)}
												/>
											</button>
										</div>

										{productsOpen && (
											<NavigationMenu
												viewport={false}
												className='w-full max-w-none flex-none justify-start pb-3 [&>div]:w-full'
											>
												<NavigationMenuList className='w-full flex-col items-stretch justify-start gap-2'>
													{productItems.map((item) => {
														const isActive =
															pathname === item.href ||
															(pathname?.startsWith(`${item.href}/`) ?? false);
														return (
															<NavigationMenuItem
																key={item.id}
																className='w-full'
															>
																<NavigationMenuLink
																	asChild
																	className={cn(
																		'flex h-9 w-full flex-row items-center gap-2 rounded-md px-2 py-2 text-sm',
																		isActive
																			? 'bg-accent text-brand font-medium'
																			: 'text-muted-foreground hover:text-foreground',
																	)}
																>
																	<Link
																		href={item.href}
																		onClick={() => closeDrawer(false)}
																	>
																		<Icon
																			src={item.icon}
																			className={cn(
																				'size-4',
																				isActive ? 'text-brand' : '',
																			)}
																		/>
																		{item.label}
																	</Link>
																</NavigationMenuLink>
															</NavigationMenuItem>
														);
													})}
												</NavigationMenuList>
											</NavigationMenu>
										)}
									</div>

									{/* Links */}
									<NavigationMenu
										viewport={false}
										className='w-full max-w-none flex-none justify-start [&>div]:w-full'
									>
										<NavigationMenuList className='w-full flex-col items-stretch justify-start gap-0'>
											{menuLinks.map((item) => {
												const isActive =
													pathname === item.href ||
													(pathname?.startsWith(`${item.href}/`) ?? false);
												return (
													<React.Fragment key={item.href}>
														<div className='border-border/60 my-0.5 h-px w-full border-b' />
														<NavigationMenuItem className='w-full'>
															<NavigationMenuLink
																asChild
																className={cn(
																	'flex w-full items-start rounded-md px-2 py-3 text-sm',
																	isActive
																		? 'text-brand font-medium'
																		: 'text-foreground',
																)}
															>
																<Link
																	href={item.href}
																	onClick={() => closeDrawer(false)}
																>
																	{t(item.textI18nKey)}
																</Link>
															</NavigationMenuLink>
														</NavigationMenuItem>
													</React.Fragment>
												);
											})}
											<div className='border-border/60 my-0.5 h-px w-full border-b' />
										</NavigationMenuList>
									</NavigationMenu>

									{/* Actions */}
									<NavigationMenu
										viewport={false}
										className='w-full max-w-none flex-none justify-start pt-3 [&>div]:w-full'
									>
										<NavigationMenuList className='w-full flex-col items-stretch justify-start gap-3'>
											<NavigationMenuItem className='w-full'>
												<NavigationMenuLink
													asChild
													className={cn(
														buttonVariants({ variant: 'secondary' }),
														'bg-accent text-foreground hover:bg-accent/80 h-9 w-full flex-row justify-center',
													)}
												>
													<button
														type='button'
														onClick={() => {
															closeDrawer(false);
															setContactOpen(true);
														}}
													>
														<Icon
															src={ContactIcon}
															className='size-4'
														/>
														{contactLabel}
													</button>
												</NavigationMenuLink>
											</NavigationMenuItem>

											<NavigationMenuItem className='w-full'>
												<NavigationMenuLink
													asChild
													className={cn(
														buttonVariants({ variant: 'outline' }),
														'border-border bg-card text-muted-foreground hover:border-foreground/25 hover:bg-accent hover:text-foreground h-9 w-full flex-row justify-center gap-1.5 rounded-full font-medium',
													)}
												>
													<a
														href={webConsoleHref}
														target='_blank'
														rel='noopener noreferrer'
														data-track='cta_click'
														data-track-label='navbar_mobile_console'
														onClick={() => closeDrawer(false)}
													>
														<span>{webConsoleLabel}</span>
														<Icon
															src={ArrowUpRightIcon}
															className='size-3.5'
														/>
													</a>
												</NavigationMenuLink>
											</NavigationMenuItem>
										</NavigationMenuList>
									</NavigationMenu>
								</div>
							</div>
						</motion.div>
					</motion.div>
				)}
			</AnimatePresence>

			<SolutionsLeadDialog
				endpoint={contactFormConfig.endpoint}
				formVersion={contactFormConfig.version}
				open={contactOpen}
				onOpenChange={setContactOpen}
				returnFocusRef={menuButtonRef}
			/>
		</div>
	);
}
