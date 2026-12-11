'use client';

import React from 'react';
import { SolutionsLeadDialog } from '@/app/[locale]/(landing)/solutions/components/SolutionsLeadDialog';
import { ArrowUpRightIcon, ContactIcon } from '@/assets/icons';
import { buttonVariants } from '@/libs/components/ui/button';
import { Icon } from '@/libs/components/ui/icon';
import {
	NavigationMenu,
	NavigationMenuItem,
	NavigationMenuLink,
	NavigationMenuList,
} from '@/libs/components/ui/navigation-menu';
import { Link } from '@/libs/i18n/navigation';
import { cn } from '@/libs/utils/styling';

interface NavbarActionsProps {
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

export function NavbarActions({
	contactLabel,
	contactFormConfig,
	downloadHref,
	downloadLabel,
	webConsoleHref,
	webConsoleLabel,
}: NavbarActionsProps) {
	const [open, setOpen] = React.useState(false);

	return (
		<>
			<NavigationMenu viewport={false}>
				<NavigationMenuList className='gap-2'>
					<NavigationMenuItem>
						<NavigationMenuLink
							asChild
							className={cn(
								buttonVariants({ variant: 'secondary' }),
								'hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground h-9 flex-row border-none bg-transparent px-3 py-2 text-sm whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]',
							)}
						>
							<button
								type='button'
								onClick={() => setOpen(true)}
							>
								<Icon
									src={ContactIcon}
									className='size-4'
								/>
								<span>{contactLabel}</span>
							</button>
						</NavigationMenuLink>
					</NavigationMenuItem>

					<NavigationMenuItem>
						<NavigationMenuLink
							asChild
							className={cn(
								buttonVariants({ variant: 'outline' }),
								'border-border bg-card/80 text-muted-foreground hover:border-foreground/25 hover:bg-accent hover:text-foreground focus:bg-accent focus:text-foreground h-9 flex-row gap-1 rounded-full px-3.5 py-2 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]',
							)}
						>
							<a
								href={webConsoleHref}
								target='_blank'
								rel='noopener noreferrer'
								data-track='cta_click'
								data-track-label='navbar_console'
							>
								<span>{webConsoleLabel}</span>
								<Icon
									src={ArrowUpRightIcon}
									className='size-3.5'
								/>
							</a>
						</NavigationMenuLink>
					</NavigationMenuItem>

					<NavigationMenuItem>
						<NavigationMenuLink
							asChild
							className={cn(
								buttonVariants({ variant: 'default' }),
								'bg-[#171717] hover:bg-black focus:bg-black active:bg-black h-9 flex-row rounded-full px-4 py-2 text-sm font-medium whitespace-nowrap text-white shadow-none transition-colors hover:text-white focus:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]',
							)}
						>
							<Link
								href={downloadHref}
								data-track='cta_click'
								data-track-label='navbar_download'
							>
								<span>{downloadLabel}</span>
							</Link>
						</NavigationMenuLink>
					</NavigationMenuItem>
				</NavigationMenuList>
			</NavigationMenu>

			<SolutionsLeadDialog
				endpoint={contactFormConfig.endpoint}
				formVersion={contactFormConfig.version}
				open={open}
				onOpenChange={setOpen}
			/>
		</>
	);
}
