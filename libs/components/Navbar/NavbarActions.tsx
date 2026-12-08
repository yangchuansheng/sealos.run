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
import { cn } from '@/libs/utils/styling';

interface NavbarActionsProps {
	contactLabel: string;
	contactFormConfig: {
		endpoint: string;
		version: string;
	};
	webConsoleHref: string;
	webConsoleLabel: string;
}

export function NavbarActions({
	contactLabel,
	contactFormConfig,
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
								'hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground focus-visible:ring-ring/50 h-10 flex-row border-none bg-transparent px-3 py-2 xl:px-4',
							)}
						>
							<button
								type='button'
								onClick={() => setOpen(true)}
							>
								<Icon
									src={ContactIcon}
									className='size-5'
								/>
								{contactLabel}
							</button>
						</NavigationMenuLink>
					</NavigationMenuItem>

					<NavigationMenuItem>
						<NavigationMenuLink
							asChild
							className={cn(
								buttonVariants({ variant: 'outline' }),
								'border-border bg-card/80 text-foreground hover:border-foreground/25 hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground h-9 flex-row gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition-colors',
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
