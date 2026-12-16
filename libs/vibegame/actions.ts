'use server';

import { isVibegameEnabled } from './config.ts';

export async function readVibegameNavEnabled(): Promise<boolean> {
	return isVibegameEnabled();
}
