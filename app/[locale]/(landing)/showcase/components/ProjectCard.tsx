import Image from 'next/image';
import type React from 'react';
import { Link } from '@/libs/i18n/navigation';
import type { ShowcaseProject } from '@/libs/showcase/project';
import css from '../sections/ShowcaseSection.module.css';
import { ProjectAuthor } from './ProjectAuthor';
import { CrownBadgeSvg, Top1CrownBackdropSvg } from './ShowcaseIcons';
import { VoteButton, type VoteButtonProps } from './VoteButton';

const PLACES = ['人气冠军', '亚军', '季军'];
const SPARKS = ['nw', 'ne', 'sw', 'se'];

type ProjectCardProps = {
	project: ShowcaseProject;
	rank: number;
	vote: Omit<VoteButtonProps, 'name' | 'className'>;
};

export function ProjectCard({ project, rank, vote }: ProjectCardProps) {
	const trackPointer = (event: React.PointerEvent<HTMLElement>) => {
		if (event.pointerType !== 'mouse') return;
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const card = event.currentTarget;
		const rect = card.getBoundingClientRect();
		const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
		const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
		card.style.setProperty('--mx', `${(x * 100).toFixed(2)}%`);
		card.style.setProperty('--my', `${(y * 100).toFixed(2)}%`);
		card.style.setProperty('--rx', `${((0.5 - y) * 7).toFixed(2)}deg`);
		card.style.setProperty('--ry', `${((x - 0.5) * 7).toFixed(2)}deg`);
		card.style.setProperty('--glare', '1');
	};
	const resetPointer = (event: React.PointerEvent<HTMLElement>) => {
		const card = event.currentTarget;
		card.style.setProperty('--rx', '0deg');
		card.style.setProperty('--ry', '0deg');
		card.style.setProperty('--glare', '0');
	};

	return (
		<li
			className={css['slot']}
			data-rank={rank}
			data-project-id={project.id}
		>
			{rank === 1 && <Top1CrownBackdropSvg className={css['crownBackdrop']} />}
			<span
				className={css['rankLabel']}
				aria-hidden='true'
			>
				TOP {rank}
			</span>
			<article
				className={css['card']}
				data-rank={rank}
				onPointerMove={trackPointer}
				onPointerLeave={resetPointer}
				onPointerCancel={resetPointer}
			>
				<span
					className={css['medal']}
					data-medal
					aria-hidden='true'
				>
					<span className={css['disc']}>
						{rank}
						{rank === 1 &&
							SPARKS.map((id) => (
								<span
									key={id}
									className={css['spark']}
								/>
							))}
					</span>
				</span>
				<div className={css['cover']}>
					<Image
						src={project.coverUrl}
						width={1200}
						height={800}
						unoptimized
						alt={`${project.name} 界面预览`}
						sizes='(min-width: 1280px) 480px, (min-width: 901px) 36vw, (min-width: 641px) 50vw, 100vw'
					/>
				</div>
				<div className={css['cardBody']}>
					<div className={css['titleRow']}>
						<h3 className={css['cardTitle']}>
							<Link
								href={`/showcase/${project.id}`}
								className={css['projectLink']}
							>
								{project.name}
							</Link>
						</h3>
						<span className={css['place']}>
							<CrownBadgeSvg className={css['placeIcon']} />
							{PLACES[rank - 1]}
						</span>
					</div>
					<p className={css['cardSummary']}>{project.summary}</p>
					<ProjectAuthor project={project} />
					<div className={css['score']}>
						{vote.votes !== null && (
							<p className={css['count']}>
								<b>{vote.votes}</b>
								<small>票</small>
							</p>
						)}
						<VoteButton
							{...vote}
							name={project.name}
							className={css['cardVote']}
						/>
					</div>
				</div>
				<span
					className={css['reflectiveSheen']}
					aria-hidden='true'
				/>
			</article>
		</li>
	);
}
