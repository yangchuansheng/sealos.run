'use client';

import React from 'react';
import { cn } from '@/libs/utils/styling';

interface NavbarContainerProps {
	children: React.ReactNode;
}

export const NavbarMobileContext = React.createContext<{
	open: boolean;
	setOpen: (open: boolean) => void;
}>({
	open: false,
	setOpen: () => {},
});

export function NavbarContainer({ children }: NavbarContainerProps) {
	const [open, setOpen] = React.useState(false);

	React.useEffect(() => {
		if (!open) return;
		const mediaQuery = window.matchMedia('(min-width: 1024px)');
		if (mediaQuery.matches) {
			setOpen(false);
			return;
		}
		const previousOverflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		const handleViewportChange = (event: MediaQueryListEvent) => {
			if (event.matches) {
				setOpen(false);
			}
		};
		mediaQuery.addEventListener('change', handleViewportChange);
		return () => {
			mediaQuery.removeEventListener('change', handleViewportChange);
			document.body.style.overflow = previousOverflow;
		};
	}, [open]);

	return (
		<NavbarMobileContext.Provider value={{ open, setOpen }}>
			<div
				className={cn(
					'w-full backdrop-blur-lg transition-colors duration-400',
					open ? 'bg-background lg:bg-background/5' : 'bg-background/5',
				)}
			>
				{children}
			</div>
		</NavbarMobileContext.Provider>
	);
}
