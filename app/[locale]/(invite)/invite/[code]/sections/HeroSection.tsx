import Image from 'next/image';
import { ChevronRightIcon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { getTranslations } from '@/libs/i18n/server';
import { avatarDefault, inviteRocket } from '../assets';
import { GiftBadgeIcon, InviteDownloadIcon, InviteUsersIcon } from '../components/DesignIcons';
import { FirstLoginGift } from '../components/FirstLoginGift';
import { GiftCard } from '../components/GiftCard';
import type { InvitePreview } from '../utils/invite-preview';
import styles from './HeroSection.module.css';

export async function HeroSection({ preview }: { preview: InvitePreview }) {
	const t = await getTranslations('pages.invite.hero');
	const steps = [
		{
			key: 'verify',
			icon: (
				<InviteUsersIcon
					aria-hidden
					className='size-5 shrink-0'
				/>
			),
		},
		{
			key: 'download',
			icon: <InviteDownloadIcon className='size-5 shrink-0' />,
		},
		{
			key: 'reward',
			icon: (
				<GiftBadgeIcon
					aria-hidden
					className='size-5 shrink-0'
				/>
			),
		},
		{
			key: 'deploy',
			icon: (
				<Icon
					src={inviteRocket}
					className='size-5 shrink-0'
				/>
			),
		},
	] as const;

	const invalidMessage =
		preview.status === 'not_found' || preview.status === 'disabled' || preview.status === 'unavailable'
			? t(`invalid.${preview.status}`)
			: null;
	const rewardStep = preview.status === 'valid' ? t('journey.reward') : t('journey.rewardInvalid');

	return (
		<section className={styles['hero']}>
			<div className={styles['content']}>
				<div className={styles['copy']}>
					<div className='min-h-15.5'>
						{preview.status === 'valid' && (
							<div className='flex items-center gap-2.5 text-lg leading-[1.7] text-neutral-500'>
								<Image
									src={avatarDefault}
									alt=''
									className='size-11.5 shrink-0 rounded-full bg-white object-cover'
								/>
								<div>
									<p data-clarity-mask='true'>{preview.inviterNickname ?? '***'}</p>
									<p>{t('inviterLine')}</p>
								</div>
							</div>
						)}
					</div>
					<h1 className={styles['title']}>
						{t('titleLine1')}
						<br />
						{t('titleLine2')}
					</h1>
					<p className={styles['subtitle']}>{t('subtitle')}</p>
					<ol className={styles['steps']}>
						{steps.map(({ key, icon }, index) => (
							<li
								key={key}
								className='flex items-center gap-2.5'
							>
								{index > 0 && (
									<Icon
										src={ChevronRightIcon}
										className='hidden size-5 shrink-0 text-neutral-500 sm:block'
									/>
								)}
								{icon}
								<span>{key === 'reward' ? rewardStep : t(`journey.${key}`)}</span>
							</li>
						))}
					</ol>
					{invalidMessage && (
						<output className='block max-w-xl rounded-lg border-hairline border-solid border-destructive/30 bg-[#FCE8E8] px-4 py-3 text-sm text-destructive'>
							{invalidMessage}
						</output>
					)}
					<div className='mt-6 flex flex-col items-start gap-2'>
						<Link
							href='/downloads?from=/invite'
							data-track='cta_click'
							data-track-label='invite_hero_download'
							className='inline-flex h-12 items-center justify-center rounded-full bg-[#171717] px-7 text-base font-medium text-white transition-colors hover:bg-black active:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
						>
							下载 Sealos
						</Link>
						<p className='text-xs text-neutral-500'>首次下载登录并完成实名，赠 ¥10 余额</p>
					</div>
				</div>
				<div className={styles['reward']}>{preview.status === 'valid' && <GiftCard />}</div>
			</div>
			<FirstLoginGift />
		</section>
	);
}
