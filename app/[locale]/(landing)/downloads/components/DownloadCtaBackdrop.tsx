'use client';

import { ctaN8n, ctaNginx } from '../assets';
import styles from '../sections/DownloadContent.module.css';

const ctaRows = ['top', 'middle', 'bottom'].map((id) => ({
	id,
	cards: Array.from({ length: 5 }, (_, column) => {
		const isN8n = id === 'middle' && column === 1;
		const isPrimaryNginx = id === 'top' && column === 0;
		return {
			id: `${id}-${column}`,
			image: isN8n ? ctaN8n : ctaNginx,
			alt: isN8n ? 'n8n' : isPrimaryNginx ? 'Nginx' : '',
			decorative: !isN8n && !isPrimaryNginx,
		};
	}),
}));

export function DownloadCtaBackdrop() {
	return (
		<div className={styles['ctaBackdrop']}>
			{ctaRows.map((row) => (
				<div
					className={styles['ctaBackdropRow']}
					key={row.id}
				>
					{row.cards.map((card) => (
						<img
							src={card.image.src}
							alt={card.alt}
							aria-hidden={card.decorative ? 'true' : undefined}
							width={317}
							height={170}
							loading='lazy'
							decoding='async'
							key={card.id}
						/>
					))}
				</div>
			))}
		</div>
	);
}
