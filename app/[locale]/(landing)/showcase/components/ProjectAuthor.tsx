import type { ShowcaseProject } from '@/libs/showcase/project';
import { cn } from '@/libs/utils/styling';
import css from '../sections/ShowcaseSection.module.css';

export function ProjectAuthor({ project, className }: { project: ShowcaseProject; className?: string }) {
	return (
		<span className={cn(css['author'], className)}>
			<span className={css['authorName']}>@{project.author}</span>
			{project.role && <span className={css['authorRole']}>{project.role}</span>}
		</span>
	);
}
