import Image from 'next/image';
import { Link } from '@/libs/i18n/navigation';
import type { ShowcaseProject } from '@/libs/showcase/project';
import css from '../sections/ShowcaseSection.module.css';
import { ProjectAuthor } from './ProjectAuthor';
import { VoteButton, type VoteButtonProps } from './VoteButton';

type ProjectRowProps = {
	project: ShowcaseProject;
	position: number | null;
	vote: Omit<VoteButtonProps, 'name' | 'className'>;
};

export function ProjectRow({ project, position, vote }: ProjectRowProps) {
	return (
		<li
			className={css['row']}
			data-project-id={project.id}
		>
			<span className={css['position']}>
				<span aria-hidden='true'>{position === null ? '—' : `No.${position}`}</span>
				<span className='sr-only'>{position === null ? '暂无排名' : `第 ${position} 名`}</span>
			</span>
			<div className={css['rowCover']}>
				<Image
					src={project.coverUrl}
					width={1200}
					height={800}
					unoptimized
					alt=''
					sizes='(min-width: 1025px) 176px, (min-width: 768px) 132px, 112px'
					className={css['thumbnail']}
				/>
			</div>
			<div className={css['projectText']}>
				<h3 className={css['name']}>
					<Link
						href={`/showcase/${project.id}`}
						className={css['projectLink']}
					>
						{project.name}
					</Link>
				</h3>
				<p className={css['summary']}>{project.summary}</p>
			</div>
			<ProjectAuthor
				project={project}
				className={css['rowAuthor']}
			/>
			{vote.votes !== null && (
				<p className={css['rowCount']}>
					<b>{vote.votes}</b>
					<small>票</small>
				</p>
			)}
			<VoteButton
				{...vote}
				name={project.name}
				className={css['rowVote']}
			/>
		</li>
	);
}
