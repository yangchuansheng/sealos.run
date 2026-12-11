import { Config } from '@/libs/config';
import { getTranslations } from '@/libs/i18n/server';
import { Logo } from '../Logo';
import { NavbarActions } from './NavbarActions';
import { NavbarBrand } from './NavbarBrand';
import { NavbarClient } from './NavbarClient';
import { NavbarContainer } from './NavbarContainer';
import { NavbarMobileNav } from './NavbarMobileNav';

export async function Navbar() {
	const t = await getTranslations();
	const downloadHref = '/downloads';
	const downloadLabel = '下载 Sealos';

	return (
		<NavbarContainer>
			<div className='container mx-auto flex h-16 items-center justify-between gap-3 px-4 xl:grid xl:grid-cols-[1fr_auto_1fr]'>
				{/* Brand */}
				<div className='shrink-0'>
					<NavbarBrand>
						<Logo withLogotype />
					</NavbarBrand>
				</div>

				{/* Links */}
				<div className='mx-auto hidden lg:block'>
					<div className='items-center gap-12 lg:flex'>
						<NavbarClient links={Config.components.navbar.links} />
					</div>
				</div>

				{/* Actions */}
				<div className='flex shrink-0 items-center justify-end gap-2'>
					<div className='hidden lg:flex'>
						<NavbarActions
							contactLabel={t('components.navbar.buttons.contact')}
							contactFormConfig={Config.pages.solutions.contactForm}
							downloadHref={downloadHref}
							downloadLabel={downloadLabel}
							webConsoleHref={Config.components.navbar.webConsoleLink}
							webConsoleLabel={t('components.navbar.buttons.webConsole')}
						/>
					</div>
					<div className='lg:hidden'>
						<NavbarMobileNav
							links={Config.components.navbar.links}
							contactLabel={t('components.navbar.buttons.contact')}
							contactFormConfig={Config.pages.solutions.contactForm}
							downloadHref={downloadHref}
							downloadLabel={downloadLabel}
							webConsoleHref={Config.components.navbar.webConsoleLink}
							webConsoleLabel={t('components.navbar.buttons.webConsole')}
						/>
					</div>
				</div>
			</div>
		</NavbarContainer>
	);
}
