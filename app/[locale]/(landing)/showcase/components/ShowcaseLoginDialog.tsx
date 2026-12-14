'use client';

import Image from 'next/image';
import Script from 'next/script';
import React from 'react';
import { siGithub, siWechat } from 'simple-icons';
import { z } from 'zod';
import SealosLogoImage from '@/assets/sealos.svg';
import { Button } from '@/libs/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/libs/components/ui/dialog';
import { SimpleIcon } from '@/libs/components/ui/simple-icon';

export type PhoneLoginConfig = { sceneId: string; prefix: string };

type ShowcaseLoginDialogProps = {
	open: boolean;
	onLogin: () => void;
	onDismiss: () => void;
	onSuccess: () => void;
	phoneLogin: PhoneLoginConfig | null;
	description?: string;
};

type CloudFailure = { reason: string; retryAfter?: number; remainingAttempts?: number };

type AliyunCaptchaOptions = {
	SceneId: string;
	prefix: string;
	mode: 'embed';
	element: string;
	button: string;
	slideStyle: { width: number; height: number };
	immediate: boolean;
	language: string;
	region: string;
	getInstance: (instance: object) => void;
	success: (captchaVerifyParam: string) => void;
	fail: () => void;
	onError: (error: unknown) => void;
};

declare global {
	interface Window {
		initAliyunCaptcha?: (options: AliyunCaptchaOptions) => void;
	}
}

const CAPTCHA_SCRIPT = 'https://o.alicdn.com/captcha-frontend/aliyunCaptcha/AliyunCaptcha.js';
const CAPTCHA_HEIGHT = 40;
const PHONE_PATTERN = /^1[3-9]\d{9}$/;
const CODE_PATTERN = /^\d{6}$/;

const challengeSchema = z.object({ challengeId: z.string().uuid(), resendAfter: z.number() });
const failureSchema = z.object({
	reason: z.string(),
	retryAfter: z.number().optional(),
	remainingAttempts: z.number().optional(),
});

function failureMessage(failure: CloudFailure): string {
	switch (failure.reason) {
		case 'invalid':
			return '请检查手机号和验证码是否正确';
		case 'captcha':
			return '安全验证未通过，请重新验证';
		case 'expired_code':
			return '验证码已过期，请重新获取';
		case 'invalid_code':
			return typeof failure.remainingAttempts === 'number'
				? `验证码不正确，还可尝试 ${failure.remainingAttempts} 次`
				: '验证码不正确';
		case 'send_rate_limited':
			return typeof failure.retryAfter === 'number'
				? `发送太频繁，请 ${failure.retryAfter} 秒后再试`
				: '发送太频繁，请稍后再试';
		case 'attempts_exhausted':
		case 'rate_limited':
			return '操作太频繁，请稍后再试';
		case 'unauthorized':
			return '该账号暂时无法登录';
		default:
			return '登录暂时不可用，请稍后再试';
	}
}

export function ShowcaseLoginDialog({
	open,
	onLogin,
	onDismiss,
	onSuccess,
	phoneLogin,
	description,
}: ShowcaseLoginDialogProps) {
	const [step, setStep] = React.useState<'phone' | 'code'>('phone');
	const [phone, setPhone] = React.useState('');
	const [code, setCode] = React.useState('');
	const [challengeId, setChallengeId] = React.useState<string | null>(null);
	const [countdown, setCountdown] = React.useState(0);
	const [captchaToken, setCaptchaToken] = React.useState<string | null>(null);
	const [captchaScriptReady, setCaptchaScriptReady] = React.useState(false);
	const [captchaBroken, setCaptchaBroken] = React.useState(false);
	const [captchaAttempt, setCaptchaAttempt] = React.useState(0);
	const [busy, setBusy] = React.useState<'send' | 'verify' | null>(null);
	const [failure, setFailure] = React.useState<CloudFailure | null>(null);
	const captchaElement = React.useRef<HTMLDivElement>(null);
	const captcha = React.useRef<object | null>(null);
	// The captcha attempt this open dialog has initialised; React StrictMode replays effects on mount.
	const captchaInitialized = React.useRef(-1);
	const phoneValid = PHONE_PATTERN.test(phone);
	const codeComplete = CODE_PATTERN.test(code);

	const captchaSuccessRef = React.useRef((token: string) => {
		setCaptchaToken(token);
		setFailure(null);
	});
	const captchaFailRef = React.useRef(() => {
		setCaptchaToken(null);
	});
	const captchaErrorRef = React.useRef((error: unknown) => {
		console.error('[showcase] captcha unavailable', error);
		setCaptchaBroken(true);
	});

	React.useEffect(() => {
		if (open) return;
		setStep('phone');
		setPhone('');
		setCode('');
		setChallengeId(null);
		setCountdown(0);
		setCaptchaToken(null);
		setCaptchaBroken(false);
		setCaptchaAttempt(0);
		setBusy(null);
		setFailure(null);
		captcha.current = null;
		captchaInitialized.current = -1;
	}, [open]);

	React.useEffect(() => {
		if (!open || countdown <= 0) return;
		const timer = window.setInterval(() => setCountdown((value) => Math.max(value - 1, 0)), 1000);
		return () => window.clearInterval(timer);
	}, [open, countdown]);

	// Same integration as the cloud's own sign-in form: an embedded widget whose success token
	// is what the cloud verifies when the SMS is requested.
	React.useEffect(() => {
		if (!open || !phoneLogin || !captchaScriptReady || captchaBroken) return;
		const element = captchaElement.current;
		const init = window.initAliyunCaptcha;
		if (!element || !init) return;
		if (captchaInitialized.current === captchaAttempt) return;
		captchaInitialized.current = captchaAttempt;
		try {
			init({
				SceneId: phoneLogin.sceneId,
				prefix: phoneLogin.prefix,
				mode: 'embed',
				element: '#showcase-captcha-element',
				button: '#showcase-captcha-button',
				slideStyle: { width: element.clientWidth, height: CAPTCHA_HEIGHT },
				immediate: false,
				language: 'cn',
				region: 'cn',
				getInstance: (instance) => {
					captcha.current = instance;
				},
				success: (captchaVerifyParam) => captchaSuccessRef.current(captchaVerifyParam),
				fail: () => captchaFailRef.current(),
				onError: (error) => captchaErrorRef.current(error),
			});
		} catch (error) {
			captchaErrorRef.current(error);
		}
	}, [open, phoneLogin, captchaScriptReady, captchaBroken, captchaAttempt]);

	const resetCaptcha = () => {
		// Each SMS request consumes its captcha token, so a rejected send needs a fresh verification.
		captcha.current = null;
		setCaptchaToken(null);
		setCaptchaAttempt((value) => value + 1);
	};

	const post = async (path: string, payload: Record<string, string>): Promise<unknown> => {
		try {
			const response = await fetch(path, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(payload),
			});
			return await response.json();
		} catch {
			console.error('[showcase] phone login request failed', path);
			return { reason: 'network' };
		}
	};

	const sendCode = async () => {
		if (!phoneValid || captchaToken === null || busy) return;
		setBusy('send');
		setFailure(null);
		const result = await post('/api/showcase/auth/phone/code', { phone, captchaVerifyParam: captchaToken });
		setBusy(null);
		const challenge = challengeSchema.safeParse(result);
		if (challenge.success) {
			setChallengeId(challenge.data.challengeId);
			setCountdown(challenge.data.resendAfter);
			setStep('code');
			return;
		}
		const rejected = failureSchema.safeParse(result);
		setFailure(rejected.success ? rejected.data : { reason: 'upstream' });
		resetCaptcha();
	};

	const verifyCode = async () => {
		if (!challengeId || !codeComplete || busy) return;
		setBusy('verify');
		setFailure(null);
		const result = await post('/api/showcase/auth/phone/login', { phone, code, challengeId });
		setBusy(null);
		if (result && typeof result === 'object' && 'ok' in result) {
			onSuccess();
			return;
		}
		const rejected = failureSchema.safeParse(result);
		setFailure(rejected.success ? rejected.data : { reason: 'upstream' });
	};

	return (
		<Dialog
			open={open}
			onOpenChange={(next) => {
				if (!next) onDismiss();
			}}
		>
			<DialogContent
				showCloseButton={false}
				className='max-h-dvh gap-0 overflow-y-auto p-8 sm:max-w-md sm:p-10'
			>
				<Image
					src={SealosLogoImage}
					alt='Sealos'
					className='mx-auto size-12'
				/>
				<DialogHeader className='mt-6 gap-3 sm:text-center'>
					<DialogTitle className='text-2xl leading-tight'>登录 Sealos 账号</DialogTitle>
					<DialogDescription className='leading-relaxed'>
						{description ?? '用 Sealos 账号登录后，就能为喜欢的作品点赞，每个账号每天一票。'}
					</DialogDescription>
				</DialogHeader>
				<div className='mt-8 flex flex-col gap-3'>
					{phoneLogin && step === 'phone' && (
						<form
							data-clarity-mask='true'
							className='flex flex-col gap-3'
							onSubmit={(event) => {
								event.preventDefault();
								void sendCode();
							}}
						>
							<div className='flex h-12 items-center gap-2 rounded-md border px-3'>
								<span className='text-muted-foreground shrink-0 text-sm'>+86</span>
								<input
									value={phone}
									onChange={(event) => setPhone(event.target.value.replace(/\D/g, ''))}
									type='tel'
									inputMode='numeric'
									maxLength={11}
									autoComplete='tel'
									aria-label='手机号'
									placeholder='请输入手机号'
									className='h-full w-full bg-transparent text-base outline-none'
								/>
							</div>
							<div className='h-10'>
								<button
									id='showcase-captcha-button'
									type='button'
									hidden
								/>
								<div
									id='showcase-captcha-element'
									ref={captchaElement}
								/>
							</div>
							{captchaBroken && (
								<output
									role='alert'
									className='text-destructive text-sm'
								>
									安全验证暂时不可用，请使用其他方式登录
								</output>
							)}
							<Button
								className='h-12 w-full'
								disabled={!phoneValid || captchaToken === null || busy !== null}
							>
								{busy === 'send' ? '正在发送…' : '登录'}
							</Button>
						</form>
					)}
					{phoneLogin && step === 'code' && (
						<form
							data-clarity-mask='true'
							className='flex flex-col gap-3'
							onSubmit={(event) => {
								event.preventDefault();
								void verifyCode();
							}}
						>
							<p className='text-muted-foreground text-sm'>
								验证码已发送至 {phone.slice(0, 3)}****{phone.slice(-4)}
							</p>
							<div className='flex h-12 items-center rounded-md border px-3'>
								<input
									value={code}
									onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
									inputMode='numeric'
									maxLength={6}
									autoComplete='one-time-code'
									aria-label='短信验证码'
									placeholder='请输入 6 位验证码'
									className='h-full w-full bg-transparent text-base outline-none'
								/>
							</div>
							<Button
								className='h-12 w-full'
								disabled={!codeComplete || busy !== null}
							>
								{busy === 'verify' ? '正在登录…' : '登录'}
							</Button>
							<button
								type='button'
								className='text-muted-foreground hover:text-foreground text-sm disabled:cursor-not-allowed'
								disabled={countdown > 0}
								onClick={() => {
									setStep('phone');
									resetCaptcha();
								}}
							>
								{countdown > 0 ? `${countdown} 秒后可重新发送` : '重新发送验证码'}
							</button>
						</form>
					)}
					{failure && (
						<output
							role='alert'
							className='text-destructive text-sm'
						>
							{failureMessage(failure)}
						</output>
					)}
					{phoneLogin && (
						<div
							className='flex items-center gap-3'
							aria-hidden='true'
						>
							<span className='bg-border h-px flex-1' />
							<span className='text-muted-foreground text-xs'>或使用以下方式登录</span>
							<span className='bg-border h-px flex-1' />
						</div>
					)}
					<Button
						variant='outline'
						className='h-12 w-full'
						onClick={onLogin}
					>
						<SimpleIcon
							d={siWechat.path}
							className='size-4'
						/>
						微信登录
					</Button>
					<Button
						variant='outline'
						className='h-12 w-full'
						onClick={onLogin}
					>
						<SimpleIcon
							d={siGithub.path}
							className='size-4'
						/>
						GitHub 登录
					</Button>
				</div>
			</DialogContent>
			{open && phoneLogin && (
				<Script
					src={CAPTCHA_SCRIPT}
					onReady={() => setCaptchaScriptReady(true)}
					onError={() => captchaErrorRef.current(new Error('captcha script failed to load'))}
				/>
			)}
		</Dialog>
	);
}
