'use client';

import { cn } from '@/libs/utils/styling';
import { marketplaceApps } from '../assets';
import styles from './MarketplaceShowcase.module.css';

// Paper uses five rows of nine tiles, with each row offset to vary the pattern.
const seenMarketplaceApps = new Set<string>();
const iconRows = Array.from({ length: 5 }, (_, row) => ({
	id: `row-${row}`,
	apps: Array.from({ length: 9 }, (_, column) => {
		const app = marketplaceApps[(row * 3 + column) % marketplaceApps.length];
		if (!app) {
			return undefined;
		}
		const isPrimary = !seenMarketplaceApps.has(app.name);
		if (isPrimary) {
			seenMarketplaceApps.add(app.name);
		}
		return {
			...app,
			isPrimary,
		};
	}),
}));

export function MarketplaceShowcase({ className }: { className?: string }) {
	return (
		<section
			className={cn(styles['showcase'], className)}
			aria-label={`Sealos 应用商店模板：${marketplaceApps.map((app) => app.name).join('、')}`}
		>
			<div className={styles['grid']}>
				{iconRows.flatMap((row) =>
					row.apps.map(
						(app) =>
							app && (
								<div
									className={cn(styles['tile'], 'border-hairline')}
									key={`${row.id}-${app.name}`}
								>
									<img
										src={app.image.src}
										alt={app.isPrimary ? app.name : ''}
										aria-hidden={app.isPrimary ? undefined : 'true'}
										width={24}
										height={24}
										loading='lazy'
										decoding='async'
									/>
								</div>
							),
					),
				)}
			</div>
		</section>
	);
}
