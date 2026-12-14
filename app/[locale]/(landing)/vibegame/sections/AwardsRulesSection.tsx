'use client';

import * as Accordion from '@radix-ui/react-accordion';
import { ChevronDown } from 'lucide-react';
import { useInView } from 'motion/react';
import React from 'react';
import { cn } from '@/libs/utils/styling';
import bountyCss from '../../showcase/sections/BountySection.module.css';
import { useVibeGameStore } from '../components/VibeGameStoreProvider';
import {
	type AwardTrackId,
	awardTiersByTrack,
	awardTracks,
	contestFaqs,
	vibegameLinks,
} from '../utils/vibegame.config';

export function AwardsRulesSection() {
	const { submitFormUrl } = useVibeGameStore();
	const sectionRef = React.useRef<HTMLElement>(null);
	const entered = useInView(sectionRef, { once: true, amount: 0.12 });
	const [track, setTrack] = React.useState<AwardTrackId>('popularity');
	const tiers = awardTiersByTrack[track];

	return (
		<section
			id='rules'
			className={bountyCss['section']}
			ref={sectionRef}
			data-visible={entered}
		>
			<div className={bountyCss['container']}>
				<header className={bountyCss['heading']}>
					<h2>全员算力补贴 · 双轨现金评奖</h2>
					<p>过审即领 ¥20 算力零成本参赛；拼人气冲试玩榜，不善拉票也能靠玩法创意拿官方评审大奖。</p>
				</header>

				<fieldset
					className={bountyCss['tracks']}
					aria-label='查看奖项轨道'
				>
					{awardTracks.map((item) => (
						<button
							key={item.id}
							type='button'
							aria-pressed={track === item.id}
							onClick={() => setTrack(item.id)}
							className={cn(bountyCss['track'], track === item.id && bountyCss['active'])}
						>
							{item.label}
						</button>
					))}
				</fieldset>

				<ol
					key={track}
					className={bountyCss['tiers']}
				>
					{tiers.map((tier, index) => (
						<li
							key={tier.level}
							className={bountyCss['tier']}
							style={
								{
									'--tier': tiers.length === 2 ? index * 2 + 1 : index + 1,
								} as React.CSSProperties
							}
						>
							<div className={bountyCss['tierInfo']}>
								<span>{tier.level}</span>
								<span>{tier.requirement}</span>
							</div>
							<strong className={cn(bountyCss['amount'], tier.top && bountyCss['topAmount'])}>
								{tier.amount}
							</strong>
						</li>
					))}
				</ol>

				<p className={bountyCss['note']}>
					活动周期 {vibegameLinks.contestPeriod} · 结榜后 48 小时公示与人工核验 ·
					双榜同时入围荣誉叠加、现金就高发放并顺延名额
					{' · '}
					{submitFormUrl ? (
						<a
							href={submitFormUrl}
							target='_blank'
							rel='noopener noreferrer'
							className='underline hover:text-[#005bff]'
						>
							立即提交参赛作品
						</a>
					) : (
						<span className='text-zinc-400'>报名通道即将开启</span>
					)}
				</p>

				<div className='mx-auto mt-20 max-w-3xl'>
					<h3 className='text-center text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl'>
						参赛常见问题
					</h3>
					<Accordion.Root
						type='single'
						collapsible
						defaultValue='faq-0'
						className='mt-8 divide-y divide-zinc-200 overflow-hidden rounded-2xl border border-zinc-200 bg-white'
					>
						{contestFaqs.map((faq, index) => (
							<Accordion.Item
								key={faq.question}
								value={`faq-${index}`}
							>
								<Accordion.Header>
									<Accordion.Trigger className='group flex w-full items-center justify-between gap-4 px-6 py-5 text-left text-base font-medium text-zinc-900 transition-colors hover:text-[#005bff]'>
										<span>{faq.question}</span>
										<ChevronDown className='size-4 shrink-0 text-zinc-400 transition-transform duration-200 group-data-[state=open]:rotate-180 group-data-[state=open]:text-[#005bff]' />
									</Accordion.Trigger>
								</Accordion.Header>
								<Accordion.Content className='px-6 pb-5 text-sm leading-relaxed text-zinc-600'>
									{faq.answer}
								</Accordion.Content>
							</Accordion.Item>
						))}
					</Accordion.Root>
				</div>
			</div>
		</section>
	);
}
