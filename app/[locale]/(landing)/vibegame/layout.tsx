import { Geist } from 'next/font/google';
import { cookies } from 'next/headers';
import { parseAuthConfig, parsePhoneLoginConfig, readSessionAccount, SESSION_COOKIE } from '@/libs/showcase/auth';
import { isVibegamePlayEnabled } from '@/libs/vibegame/config';
import { getVibegamePool } from '@/libs/vibegame/db';
import { loadVibegameInitialUser } from '@/libs/vibegame/initial-user';
import { listVibegameGames } from '@/libs/vibegame/load';
import { getVibegameVoteSummary } from '@/libs/vibegame/votes';
import { VibeGameStoreProvider } from './components/VibeGameStoreProvider';

const geist = Geist({ subsets: ['latin'], display: 'swap' });

export default async function VibeGameLayout({ children }: { children: React.ReactNode }) {
	const [gamesResult, cookieStore] = await Promise.all([
		listVibegameGames().then(
			(games) => ({ games, error: null }),
			() => ({ games: [], error: '游戏目录暂时无法读取，请稍后重试' }),
		),
		cookies(),
	]);
	const auth = parseAuthConfig(process.env);
	const session = auth
		? readSessionAccount(cookieStore.get(SESSION_COOKIE)?.value, auth.secret, Math.floor(Date.now() / 1000))
		: null;
	const initialUserResult = await loadVibegameInitialUser(session, async (accountUid) => {
		const pool = getVibegamePool();
		if (!pool) throw new Error('Vibe Game database is unavailable for the signed-in visitor');
		const db = await pool.connect();
		try {
			return await getVibegameVoteSummary(db, { accountUid });
		} finally {
			db.release();
		}
	});
	const initialError = [gamesResult.error, initialUserResult.error].filter(Boolean).join('；') || null;
	const phoneLogin = parsePhoneLoginConfig(process.env);
	const submitFormUrl = process.env['VIBEGAME_FEISHU_FORM_URL']?.trim() || null;

	return (
		<div className={geist.className}>
			<VibeGameStoreProvider
				initialGames={gamesResult.games}
				initialUser={initialUserResult.user}
				phoneLogin={phoneLogin}
				submitFormUrl={submitFormUrl}
				initialError={initialError}
				votingDisabled={process.env['VIBEGAME_VOTING_DISABLED'] === '1'}
				playEnabled={isVibegamePlayEnabled()}
			>
				{children}
			</VibeGameStoreProvider>
		</div>
	);
}
