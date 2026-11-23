import type React from 'react';

type SvgProps = React.ComponentProps<'svg'>;

/** Outline thumbs-up matching the Paper vote pill. */
export function ThumbsUpSvg(props: SvgProps) {
	return (
		<svg
			viewBox='0 0 16 16'
			width='16'
			height='16'
			fill='none'
			stroke='currentColor'
			strokeWidth='1.4'
			strokeLinecap='round'
			strokeLinejoin='round'
			aria-hidden='true'
			focusable='false'
			{...props}
		>
			<path d='M5.5 7.2V13.3H3.2a.9.9 0 0 1-.9-.9V8.1a.9.9 0 0 1 .9-.9h2.3Z' />
			<path d='M5.5 7.2 8 2.6a1.2 1.2 0 0 1 2.2.7l-.4 2.7h2.7a1.3 1.3 0 0 1 1.3 1.6l-.8 4.4a1.4 1.4 0 0 1-1.4 1.3H5.5' />
		</svg>
	);
}

/** Small outline crown shown inside the podium rank badge. */
export function CrownBadgeSvg(props: SvgProps) {
	return (
		<svg
			viewBox='0 0 14 14'
			width='14'
			height='14'
			fill='none'
			stroke='currentColor'
			strokeWidth='1.2'
			strokeLinecap='round'
			strokeLinejoin='round'
			aria-hidden='true'
			focusable='false'
			{...props}
		>
			<path d='M2.1 4.7 4.5 6.6 7 3.4l2.5 3.2 2.4-1.9-1 5.5H3.1L2.1 4.7Z' />
			<path d='M3.9 11.1h6.2' />
		</svg>
	);
}

/** Large soft-gold crown silhouette sitting behind the TOP 1 wordmark. */
export function Top1CrownBackdropSvg(props: SvgProps) {
	return (
		<svg
			viewBox='0 0 280 190'
			fill='none'
			aria-hidden='true'
			focusable='false'
			{...props}
		>
			<defs>
				<linearGradient
					id='showcase-top1-crown-gold'
					x1='140'
					y1='18'
					x2='140'
					y2='176'
					gradientUnits='userSpaceOnUse'
				>
					<stop stopColor='#ffeda8' />
					<stop
						offset='0.55'
						stopColor='#f8d35c'
					/>
					<stop
						offset='1'
						stopColor='#e9b640'
					/>
				</linearGradient>
			</defs>
			<path
				d='M28 158 40 54q4-16 18-6l42 42 24-60q16-22 32 0l24 60 42-42q14-10 18 6l12 104q-112 24-224 0Z'
				fill='url(#showcase-top1-crown-gold)'
			/>
		</svg>
	);
}
