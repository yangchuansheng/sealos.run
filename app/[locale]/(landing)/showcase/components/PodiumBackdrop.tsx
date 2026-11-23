import { cn } from '@/libs/utils/styling';
import css from '../sections/ShowcaseSection.module.css';

/** Decorative ice-blue ambient field with four diagonal pixel-dot matrices. */
export function PodiumBackdrop() {
	return (
		<div
			className={css['backdrop']}
			aria-hidden='true'
		>
			<span className={cn(css['pixelField'], css['pixelTopLeft'])} />
			<span className={cn(css['pixelField'], css['pixelTopRight'])} />
			<span className={cn(css['pixelField'], css['pixelBottomLeft'])} />
			<span className={cn(css['pixelField'], css['pixelBottomRight'])} />
			<span className={css['backdropFade']} />
		</div>
	);
}
