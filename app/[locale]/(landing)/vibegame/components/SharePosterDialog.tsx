'use client';

import { Check, Copy, Download, Link2, QrCode } from 'lucide-react';
import Image from 'next/image';
import QRCode from 'qrcode';
import React from 'react';
import { Button } from '@/libs/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/libs/components/ui/dialog';
import { SITE_URL } from '@/libs/seo/site';
import { cn } from '@/libs/utils/styling';
import { buildVibegameShareUrl } from '@/libs/vibegame/links';
import type { RankedVibegameGame } from '@/libs/vibegame/types';
import { useVibeGameStore } from './VibeGameStoreProvider';

type SharePosterDialogProps = {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	game: RankedVibegameGame;
};

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
	ctx.beginPath();
	ctx.moveTo(x + r, y);
	ctx.arcTo(x + w, y, x + w, y + h, r);
	ctx.arcTo(x + w, y + h, x, y + h, r);
	ctx.arcTo(x, y + h, x, y, r);
	ctx.arcTo(x, y, x + w, y, r);
	ctx.closePath();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
	const chars = Array.from(text);
	const lines: string[] = [];
	let current = '';
	for (const ch of chars) {
		const candidate = current + ch;
		if (ctx.measureText(candidate).width > maxWidth && current) {
			lines.push(current);
			current = ch;
			if (lines.length === maxLines) break;
		} else {
			current = candidate;
		}
	}
	if (lines.length < maxLines && current) lines.push(current);
	if (lines.length === maxLines && chars.length > lines.join('').length) {
		const last = lines[maxLines - 1] ?? '';
		lines[maxLines - 1] = `${last.slice(0, Math.max(0, last.length - 1))}…`;
	}
	return lines;
}

export function SharePosterDialog({ open, onOpenChange, game }: SharePosterDialogProps) {
	const { playEnabled } = useVibeGameStore();
	const [tab, setTab] = React.useState<'link' | 'poster'>('poster');
	const [copied, setCopied] = React.useState(false);
	const [posterDataUrl, setPosterDataUrl] = React.useState<string | null>(null);
	const [rendering, setRendering] = React.useState(false);
	const [posterError, setPosterError] = React.useState<string | null>(null);

	const shareUrl = React.useMemo(() => {
		const origin = typeof window !== 'undefined' ? window.location.origin : SITE_URL;
		return buildVibegameShareUrl(origin, game.id, playEnabled);
	}, [game.id, playEnabled]);

	React.useEffect(() => {
		if (!open) {
			setCopied(false);
			return;
		}
		let cancelled = false;
		setPosterDataUrl(null);
		setPosterError(null);
		const renderPoster = async () => {
			setRendering(true);
			try {
				const W = 750;
				const H = 1080;
				const canvas = document.createElement('canvas');
				canvas.width = W;
				canvas.height = H;
				const ctx = canvas.getContext('2d');
				if (!ctx) throw new Error('Canvas is unavailable');

				// Official Sealos light paper backdrop + subtle grid
				const bg = ctx.createLinearGradient(0, 0, 0, H);
				bg.addColorStop(0, '#edf3ff');
				bg.addColorStop(0.45, '#fafafa');
				bg.addColorStop(1, '#f5f5f5');
				ctx.fillStyle = bg;
				ctx.fillRect(0, 0, W, H);

				ctx.strokeStyle = 'rgba(0, 0, 0, 0.035)';
				ctx.lineWidth = 1;
				for (let x = 0; x <= W; x += 48) {
					ctx.beginPath();
					ctx.moveTo(x, 0);
					ctx.lineTo(x, 420);
					ctx.stroke();
				}
				for (let y = 0; y <= 420; y += 48) {
					ctx.beginPath();
					ctx.moveTo(0, y);
					ctx.lineTo(W, y);
					ctx.stroke();
				}

				// Eyebrow badge
				ctx.fillStyle = '#005bff';
				drawRoundedRect(ctx, 48, 46, 338, 38, 19);
				ctx.fill();
				ctx.fillStyle = '#ffffff';
				ctx.font = '600 18px "Geist", "PingFang SC", -apple-system, sans-serif';
				ctx.fillText('Sealos · Vibe Game 创作大赛', 70, 71);

				ctx.fillStyle = '#686873';
				ctx.font = '500 18px "Geist", "PingFang SC", -apple-system, sans-serif';
				ctx.textAlign = 'right';
				ctx.fillText(`人气榜 NO.${game.popularityRank}`, W - 48, 71);
				ctx.textAlign = 'left';

				// Main white card
				ctx.save();
				ctx.shadowColor = 'rgba(23, 23, 23, 0.08)';
				ctx.shadowBlur = 32;
				ctx.shadowOffsetY = 12;
				ctx.fillStyle = '#ffffff';
				drawRoundedRect(ctx, 48, 108, W - 96, 680, 26);
				ctx.fill();
				ctx.restore();

				ctx.strokeStyle = '#e5e5e5';
				ctx.lineWidth = 1.5;
				drawRoundedRect(ctx, 48, 108, W - 96, 680, 26);
				ctx.stroke();

				// Cover image (16:9 inside card)
				const imgX = 72;
				const imgY = 132;
				const imgW = W - 144;
				const imgH = Math.round((imgW * 9) / 16);
				const coverImg = await new Promise<HTMLImageElement>((resolve, reject) => {
					const el = new window.Image();
					el.crossOrigin = 'anonymous';
					el.onload = () => resolve(el);
					el.onerror = () => reject(new Error('Cover image is unavailable'));
					el.src = `/api/vibegame/cover/${encodeURIComponent(game.id)}`;
				});
				ctx.save();
				drawRoundedRect(ctx, imgX, imgY, imgW, imgH, 16);
				ctx.clip();
				const scale = Math.max(imgW / coverImg.width, imgH / coverImg.height);
				const dw = coverImg.width * scale;
				const dh = coverImg.height * scale;
				ctx.drawImage(coverImg, imgX + (imgW - dw) / 2, imgY + (imgH - dh) / 2, dw, dh);
				ctx.restore();

				// Category + award pill
				let chipX = 72;
				const chipY = imgY + imgH + 28;
				const chips = [game.category, ...(game.awardBadge ? [game.awardBadge] : [])];
				ctx.font = '600 17px "Geist", "PingFang SC", -apple-system, sans-serif';
				for (const [index, chip] of chips.entries()) {
					const tw = ctx.measureText(chip).width + 28;
					ctx.fillStyle = index === 0 ? '#eef4ff' : '#fff8e6';
					drawRoundedRect(ctx, chipX, chipY, tw, 34, 17);
					ctx.fill();
					ctx.fillStyle = index === 0 ? '#005bff' : '#9a5b07';
					ctx.fillText(chip, chipX + 14, chipY + 23);
					chipX += tw + 10;
				}

				// Title & author
				ctx.fillStyle = '#171717';
				ctx.font = '700 34px "Geist", "PingFang SC", -apple-system, sans-serif';
				ctx.fillText(game.name, 72, chipY + 80, W - 144);

				ctx.fillStyle = '#686873';
				ctx.font = '500 20px "Geist", "PingFang SC", -apple-system, sans-serif';
				ctx.fillText(`@${game.author} · ${game.aiTools.join(' / ')}`, 72, chipY + 116, W - 144);

				// Summary
				ctx.fillStyle = '#52525b';
				ctx.font = '400 21px "Geist", "PingFang SC", -apple-system, sans-serif';
				const lines = wrapLines(ctx, game.summary, W - 144, 2);
				lines.forEach((line, i) => {
					ctx.fillText(line, 72, chipY + 158 + i * 32);
				});

				// Stats row
				const statsY = 746;
				ctx.strokeStyle = '#f0f0f2';
				ctx.lineWidth = 1.5;
				ctx.beginPath();
				ctx.moveTo(72, statsY - 32);
				ctx.lineTo(W - 72, statsY - 32);
				ctx.stroke();

				ctx.fillStyle = '#171717';
				ctx.font = '700 26px "Geist", "PingFang SC", -apple-system, sans-serif';
				ctx.fillText(`${game.votes}`, 72, statsY + 4);
				const vWidth = ctx.measureText(`${game.votes}`).width;
				ctx.fillStyle = '#71717a';
				ctx.font = '500 18px "Geist", "PingFang SC", -apple-system, sans-serif';
				ctx.fillText(' 票支持', 72 + vWidth + 4, statsY + 3);

				ctx.fillStyle = '#171717';
				ctx.font = '700 26px "Geist", "PingFang SC", -apple-system, sans-serif';
				ctx.fillText(`${game.playtests}`, 276, statsY + 4);
				const pWidth = ctx.measureText(`${game.playtests}`).width;
				ctx.fillStyle = '#71717a';
				ctx.font = '500 18px "Geist", "PingFang SC", -apple-system, sans-serif';
				ctx.fillText(' 人次已试玩', 276 + pWidth + 4, statsY + 3);

				// Footer QR card
				ctx.fillStyle = '#ffffff';
				drawRoundedRect(ctx, 48, 818, W - 96, 214, 24);
				ctx.fill();
				ctx.strokeStyle = '#e5e5e5';
				ctx.lineWidth = 1.5;
				drawRoundedRect(ctx, 48, 818, W - 96, 214, 24);
				ctx.stroke();

				ctx.fillStyle = '#171717';
				ctx.font = '700 26px "Geist", "PingFang SC", -apple-system, sans-serif';
				ctx.fillText(playEnabled ? '扫码直接开玩，为 TA 投一票' : '扫码查看作品，为 TA 投一票', 82, 886);

				ctx.fillStyle = '#686873';
				ctx.font = '400 19px "Geist", "PingFang SC", -apple-system, sans-serif';
				ctx.fillText(playEnabled ? '无需下载 · 浏览器 3 秒即玩' : '扫码了解玩法与创作者故事', 82, 926);

				ctx.fillStyle = '#005bff';
				ctx.font = '600 18px "Geist", "PingFang SC", -apple-system, sans-serif';
				ctx.fillText('上 Sealos，用 AI 做出你的第一款游戏 →', 82, 984);

				// Real QR code
				const qrCanvas = document.createElement('canvas');
				await QRCode.toCanvas(qrCanvas, shareUrl, {
					width: 158,
					margin: 1,
					color: { dark: '#171717', light: '#ffffff' },
				});
				ctx.drawImage(qrCanvas, W - 48 - 30 - 158, 846, 158, 158);

				if (!cancelled) {
					setPosterDataUrl(canvas.toDataURL('image/png'));
				}
			} catch (error) {
				console.error('[vibegame] poster render failed', error);
				if (!cancelled) setPosterError('海报生成失败，请稍后重试');
			} finally {
				if (!cancelled) setRendering(false);
			}
		};
		void renderPoster();
		return () => {
			cancelled = true;
		};
	}, [open, game, playEnabled, shareUrl]);

	const copyLink = async () => {
		try {
			await navigator.clipboard.writeText(shareUrl);
			setCopied(true);
			window.setTimeout(() => setCopied(false), 2200);
		} catch {
			setCopied(false);
		}
	};

	const downloadPoster = () => {
		if (!posterDataUrl) return;
		const a = document.createElement('a');
		a.href = posterDataUrl;
		a.download = `vibegame-${game.id}.png`;
		a.click();
	};

	return (
		<Dialog
			open={open}
			onOpenChange={onOpenChange}
		>
			<DialogContent className='max-h-[92dvh] overflow-y-auto p-6 sm:max-w-lg sm:p-7'>
				<DialogHeader className='gap-1.5'>
					<DialogTitle className='text-xl'>分享《{game.name}》</DialogTitle>
					<DialogDescription>
						{playEnabled
							? '发给朋友直接点开试玩，顺手为这款作品拉一票。'
							: '发给朋友查看作品详情，顺手为这款作品拉一票。'}
					</DialogDescription>
				</DialogHeader>

				<div className='bg-muted mt-2 grid grid-cols-2 gap-1 rounded-full p-1'>
					<button
						type='button'
						onClick={() => setTab('poster')}
						className={cn(
							'inline-flex h-9 items-center justify-center gap-1.5 rounded-full text-sm font-medium transition-colors',
							tab === 'poster'
								? 'bg-foreground text-background'
								: 'text-muted-foreground hover:text-foreground',
						)}
					>
						<QrCode className='size-4' />
						分享海报
					</button>
					<button
						type='button'
						onClick={() => setTab('link')}
						className={cn(
							'inline-flex h-9 items-center justify-center gap-1.5 rounded-full text-sm font-medium transition-colors',
							tab === 'link'
								? 'bg-foreground text-background'
								: 'text-muted-foreground hover:text-foreground',
						)}
					>
						<Link2 className='size-4' />
						{playEnabled ? '复制试玩链接' : '复制作品链接'}
					</button>
				</div>

				{tab === 'poster' ? (
					<div className='mt-3 flex flex-col items-center gap-4'>
						<div className='bg-muted/50 flex w-full items-center justify-center overflow-hidden rounded-2xl border p-3'>
							{posterError ? (
								<p
									role='alert'
									className='flex h-[380px] items-center justify-center px-6 text-center text-sm text-red-600'
								>
									{posterError}
								</p>
							) : rendering || !posterDataUrl ? (
								<div className='text-muted-foreground flex h-[380px] items-center justify-center text-sm'>
									正在生成高清海报…
								</div>
							) : (
								<Image
									src={posterDataUrl}
									width={750}
									height={1080}
									unoptimized
									alt={`${game.name} 分享海报`}
									className='max-h-[420px] w-auto rounded-xl shadow-md'
								/>
							)}
						</div>
						<div className='flex w-full gap-2.5'>
							<Button
								type='button'
								className='h-11 flex-1'
								disabled={!posterDataUrl || Boolean(posterError)}
								onClick={downloadPoster}
							>
								<Download className='size-4' />
								保存海报图片
							</Button>
							<Button
								type='button'
								variant='outline'
								className='h-11'
								onClick={copyLink}
							>
								{copied ? <Check className='size-4 text-emerald-600' /> : <Copy className='size-4' />}
								{copied ? '已复制链接' : '复制链接'}
							</Button>
						</div>
					</div>
				) : (
					<div className='mt-4 flex flex-col gap-4'>
						<div className='bg-muted/50 flex items-center gap-2 rounded-xl border p-3'>
							<input
								readOnly
								value={shareUrl}
								aria-label={playEnabled ? '专属试玩链接' : '专属作品链接'}
								className='w-full bg-transparent font-mono text-xs outline-none'
								onFocus={(e) => e.currentTarget.select()}
							/>
							<Button
								type='button'
								size='sm'
								onClick={copyLink}
								className='shrink-0'
							>
								{copied ? <Check className='size-4' /> : <Copy className='size-4' />}
								{copied ? '已复制' : '复制'}
							</Button>
						</div>
						<p className='text-muted-foreground text-xs leading-relaxed'>
							{playEnabled
								? '朋友点开链接无需注册即可 3 秒开玩，游玩结束后可直接为你点赞支持。'
								: '试玩暂未开放。朋友点开链接可查看作品详情，并直接为你点赞支持。'}
						</p>
					</div>
				)}
			</DialogContent>
		</Dialog>
	);
}
