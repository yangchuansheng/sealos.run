'use client';

import { ctaN8n, ctaNginx } from '../assets';
import styles from '../sections/DownloadContent.module.css';

const ctaRows = ['top', 'middle', 'bottom'].map((id) => ({
	id,
	cards: Array.from({ length: 5 }, (_, column) => ({
		id: `${id}-${column}`,
		image: id === 'middle' && column === 1 ? ctaN8n : ctaNginx,
	})),
}));

export function DownloadCtaBackdrop() {
	return (
		<div
			className={styles['ctaBackdrop']}
			aria-hidden='true'
		>
			{ctaRows.map((row) => (
				<div
					className={styles['ctaBackdropRow']}
					key={row.id}
				>
					{row.cards.map((card) => (
						<img
							src={card.image.src}
							alt=''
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
