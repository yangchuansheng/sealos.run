'use client';

import React from 'react';
import type { z } from 'zod';
import { FramedCheckIcon } from '@/assets/icons';
import { Button } from '@/libs/components/ui/button';
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from '@/libs/components/ui/dialog';
import { Icon } from '@/libs/components/ui/icon';
import { Input } from '@/libs/components/ui/input';
import {
	buildContactFormRequestBody,
	type ContactFormValues,
	contactFormInputSchema,
	submitContactFormRequestSchema,
} from '../contact-form';

type SolutionsLeadDialogProps = {
	endpoint: string;
	formVersion: string;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	trigger?: React.ReactNode;
	returnFocusRef?: React.RefObject<HTMLElement | null>;
};

type FormFieldName = keyof ContactFormValues;
type FormErrors = Partial<Record<FormFieldName | 'form', string>>;

const initialValues: ContactFormValues = {
	companyName: '',
	serverCount: '',
	scenario: '',
	contactName: '',
	contactTel: '',
};

function Field({
	htmlFor,
	label,
	error,
	children,
}: {
	htmlFor: string;
	label: string;
	error?: string;
	children: React.ReactNode;
}) {
	return (
		<div className='flex w-full flex-col gap-2'>
			<label
				id={`${htmlFor}-label`}
				htmlFor={htmlFor}
				className='text-sm leading-none font-medium'
			>
				{label}
			</label>
			{children}
			{error ? <p className='text-destructive text-sm leading-5'>{error}</p> : null}
		</div>
	);
}

function parseFieldErrors(error: z.ZodError<ContactFormValues>) {
	const fieldErrors = error.flatten().fieldErrors;

	return {
		companyName: fieldErrors.companyName?.[0],
		serverCount: fieldErrors.serverCount?.[0],
		scenario: fieldErrors.scenario?.[0],
		contactName: fieldErrors.contactName?.[0],
		contactTel: fieldErrors.contactTel?.[0],
	} satisfies Partial<Record<FormFieldName, string | undefined>>;
}

export function SolutionsLeadDialog({
	endpoint,
	formVersion,
	open,
	onOpenChange,
	trigger,
	returnFocusRef,
}: SolutionsLeadDialogProps) {
	const [values, setValues] = React.useState<ContactFormValues>(initialValues);
	const [errors, setErrors] = React.useState<FormErrors>({});
	const [isSubmitting, setIsSubmitting] = React.useState(false);
	const [isSubmitted, setIsSubmitted] = React.useState(false);
	const fallbackFocusRef = React.useRef<HTMLElement | null>(null);

	const handleOpenAutoFocus = React.useCallback(() => {
		fallbackFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
	}, []);

	const handleCloseAutoFocus = React.useCallback(
		(event: Event) => {
			const target = returnFocusRef?.current ?? fallbackFocusRef.current;
			if (!target) return;
			event.preventDefault();
			target.focus();
		},
		[returnFocusRef],
	);

	const updateField = React.useCallback(<K extends FormFieldName>(field: K, value: ContactFormValues[K]) => {
		setValues((current) => ({
			...current,
			[field]: value,
		}));
		setErrors((current) => ({
			...current,
			[field]: undefined,
			form: undefined,
		}));
	}, []);

	const resetForm = React.useCallback(() => {
		setValues(initialValues);
		setErrors({});
		setIsSubmitting(false);
		setIsSubmitted(false);
	}, []);

	const handleOpenChange = React.useCallback(
		(nextOpen: boolean) => {
			onOpenChange(nextOpen);

			if (!nextOpen) {
				resetForm();
			}
		},
		[onOpenChange, resetForm],
	);

	const handleSubmit = React.useCallback(
		async (event: React.FormEvent<HTMLFormElement>) => {
			event.preventDefault();

			const parsedFormValues = contactFormInputSchema.safeParse(values);

			if (!parsedFormValues.success) {
				setErrors(parseFieldErrors(parsedFormValues.error));
				return;
			}

			if (!endpoint) {
				setErrors({
					form: '提交服务暂不可用，请稍后再试。',
				});
				return;
			}

			const requestBody = buildContactFormRequestBody(parsedFormValues.data, formVersion);

			const parsedRequest = submitContactFormRequestSchema.safeParse(requestBody);

			if (!parsedRequest.success) {
				setErrors({ form: '表单信息校验未通过，请检查填写内容后重试。' });
				return;
			}

			setIsSubmitting(true);
			setErrors({});

			try {
				const response = await fetch(endpoint, {
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
					},
					body: JSON.stringify(parsedRequest.data),
				});

				if (!response.ok) {
					setErrors({
						form: '提交未能完成，请检查表单内容或稍后再试。',
					});
					return;
				}

				setIsSubmitted(true);
			} catch {
				setErrors({ form: '网络连接异常，提交未能完成，请稍后再试。' });
			} finally {
				setIsSubmitting(false);
			}
		},
		[endpoint, formVersion, values],
	);

	return (
		<Dialog
			open={open}
			onOpenChange={handleOpenChange}
		>
			{trigger ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
			<DialogContent
				id='solutions-lead-dialog'
				onOpenAutoFocus={handleOpenAutoFocus}
				onCloseAutoFocus={handleCloseAutoFocus}
				className='max-h-[calc(100svh-2rem)] w-full max-w-2xl overflow-y-auto p-6 shadow-lg sm:p-7'
			>
				{isSubmitted ? (
					<div className='flex flex-col items-center gap-6 py-8 text-center sm:py-12'>
						<div className='bg-brand/10 text-brand flex size-16 items-center justify-center rounded-full'>
							<Icon
								src={FramedCheckIcon}
								className='size-8'
							/>
						</div>
						<DialogHeader className='items-center gap-3'>
							<DialogTitle className='text-foreground text-3xl leading-none font-semibold tracking-tight'>
								提交成功
							</DialogTitle>
							<DialogDescription className='text-muted-foreground max-w-md text-sm leading-6'>
								Sealos 商务会在 2小时内与您联系
							</DialogDescription>
						</DialogHeader>
						<DialogFooter>
							<DialogClose asChild>
								<Button
									type='button'
									variant='outline'
									className='h-10 min-w-24 text-sm font-medium'
								>
									返回
								</Button>
							</DialogClose>
						</DialogFooter>
					</div>
				) : (
					<form
						data-clarity-mask='true'
						className='flex flex-col gap-6'
						onSubmit={handleSubmit}
					>
						<DialogHeader className='items-center gap-3 text-center'>
							<DialogTitle className='text-foreground text-3xl leading-none font-semibold tracking-tight'>
								获取解决方案
							</DialogTitle>
							<DialogDescription asChild>
								<div className='text-muted-foreground max-w-xl text-sm leading-6'>
									<p>
										如果您的团队计划在私有云或公有云环境中部署与使用 Sealos，请填写如下信息，Sealos
										商务顾问将在 2 小时内与您联系。
									</p>
								</div>
							</DialogDescription>
						</DialogHeader>

						{errors.form ? <p className='text-destructive text-sm leading-5'>{errors.form}</p> : null}

						<div className='mx-auto grid w-full max-w-lg grid-cols-1 gap-4'>
							<Field
								htmlFor='solutions-company-name'
								label='企业名称'
								error={errors.companyName}
							>
								<Input
									id='solutions-company-name'
									name='companyName'
									value={values.companyName}
									onChange={(event) => updateField('companyName', event.target.value)}
									placeholder='请输入您的企业名称'
									aria-invalid={Boolean(errors.companyName)}
									className='border-border h-10 rounded-md px-3 text-sm shadow-none'
								/>
							</Field>

							<Field
								htmlFor='solutions-server-count'
								label='集群规模（机器数量）'
								error={errors.serverCount}
							>
								<Input
									id='solutions-server-count'
									name='serverCount'
									type='number'
									min='1'
									max='65535'
									inputMode='numeric'
									value={values.serverCount}
									onChange={(event) => updateField('serverCount', event.target.value)}
									placeholder='例如：10'
									aria-invalid={Boolean(errors.serverCount)}
									className='border-border h-10 rounded-md px-3 text-sm shadow-none'
								/>
							</Field>

							<Field
								htmlFor='solutions-contact-name'
								label='联系人姓名'
								error={errors.contactName}
							>
								<Input
									id='solutions-contact-name'
									name='contactName'
									value={values.contactName}
									onChange={(event) => updateField('contactName', event.target.value)}
									placeholder='请输入您的姓名'
									aria-invalid={Boolean(errors.contactName)}
									className='border-border h-10 rounded-md px-3 text-sm shadow-none'
								/>
							</Field>

							<Field
								htmlFor='solutions-contact-tel'
								label='联系电话'
								error={errors.contactTel}
							>
								<Input
									id='solutions-contact-tel'
									name='contactTel'
									inputMode='tel'
									value={values.contactTel}
									onChange={(event) => updateField('contactTel', event.target.value)}
									placeholder='请输入联系人电话'
									aria-invalid={Boolean(errors.contactTel)}
									className='border-border h-10 rounded-md px-3 text-sm shadow-none'
								/>
							</Field>

							<Field
								htmlFor='solutions-scenario'
								label='场景描述（选填）'
								error={errors.scenario}
							>
								<textarea
									id='solutions-scenario'
									name='scenario'
									rows={4}
									value={values.scenario ?? ''}
									onChange={(event) => updateField('scenario', event.target.value)}
									placeholder='请简要描述您的使用场景'
									maxLength={127}
									aria-invalid={Boolean(errors.scenario)}
									className='border-border min-h-24 w-full resize-y rounded-md border border-dashed px-3 py-2 text-sm font-normal shadow-none'
								/>
							</Field>
						</div>

						<DialogFooter className='gap-3'>
							<DialogClose asChild>
								<Button
									type='button'
									variant='outline'
									disabled={isSubmitting}
									className='border-border bg-background h-10 w-24 text-sm font-medium'
								>
									取消
								</Button>
							</DialogClose>
							<Button
								type='submit'
								disabled={isSubmitting}
								className='bg-[#171717] h-10 w-24 text-sm font-medium text-white hover:bg-black active:bg-black'
							>
								{isSubmitting ? '提交中...' : '提交'}
							</Button>
						</DialogFooter>
					</form>
				)}
			</DialogContent>
		</Dialog>
	);
}
