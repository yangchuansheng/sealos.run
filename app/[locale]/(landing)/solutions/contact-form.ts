import { z } from 'zod';

export const contactFormInputSchema = z.object({
	companyName: z.string().trim().min(1, '请输入企业名称').max(127, '企业名称不能超过 127 个字符'),
	serverCount: z
		.string()
		.trim()
		.min(1, '请输入机器数量')
		.refine((value) => /^\d+$/.test(value), '机器数量必须是整数')
		.refine((value) => Number(value) >= 1, '机器数量至少为 1')
		.refine((value) => Number(value) <= 65535, '机器数量不能超过 65535'),
	scenario: z.string().trim().max(127, '场景描述不能超过 127 个字符').optional(),
	contactName: z.string().trim().min(1, '请输入联系人姓名').max(127, '联系人姓名不能超过 127 个字符'),
	contactTel: z.string().trim().min(1, '请输入联系人电话').max(127, '联系人电话不能超过 127 个字符'),
});

export type ContactFormValues = z.infer<typeof contactFormInputSchema>;

export const contactFormSchema = z.object({
	companyName: z.string().min(1).max(127),
	serverCount: z.number().int().min(1).max(65535),
	scenario: z.string().trim().max(127).optional(),
	contactName: z.string().min(1).max(127),
	contactTel: z.string().min(1).max(127),
	contactDate: z.date(),
});

export const submitContactFormRequestSchema = z.object({
	meta: z.object({
		formVersion: z.string().min(1),
	}),
	formValues: contactFormSchema,
});

export function buildContactFormRequestBody(values: ContactFormValues, formVersion: string) {
	const scenario = values.scenario?.trim();

	return {
		meta: {
			formVersion,
		},
		formValues: {
			companyName: values.companyName.trim(),
			serverCount: Number(values.serverCount),
			...(scenario ? { scenario } : {}),
			contactName: values.contactName.trim(),
			contactTel: values.contactTel.trim(),
			contactDate: new Date(),
		},
	};
}
