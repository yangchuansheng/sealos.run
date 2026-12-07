import { AIPROXY_CAPABILITY_LABELS, AIPROXY_MODEL_TYPE_LABELS, AIPROXY_OWNER_LABELS } from './constants.ts';
import type {
	AiproxyModel,
	AiproxyModelCapability,
	AiproxyModelListItem,
	AiproxyModelType,
	AiproxyOwnerKey,
} from './types.ts';

export const AIPROXY_INITIAL_VISIBLE_ROWS = 10;
export const AIPROXY_LOAD_MORE_STEP = 40;

export type AiproxyModelRow =
	| [
			slug: string,
			name: string,
			ownerKey: string,
			type: AiproxyModelType,
			rpm: number,
			inputPrice: number,
			outputPrice: number,
			capabilities: AiproxyModelCapability[],
	  ]
	| [
			slug: string,
			name: string,
			ownerKey: string,
			type: AiproxyModelType,
			rpm: number,
			inputPrice: number,
			outputPrice: number,
			capabilities: AiproxyModelCapability[],
			contextSize: number | null,
			maxOutputTokens?: number | null,
	  ];

export function getAiproxyOwnerLabel(ownerKey: string): string {
	return AIPROXY_OWNER_LABELS[ownerKey as AiproxyOwnerKey] ?? ownerKey;
}

export function getAiproxyModelTypeLabel(type: AiproxyModelType): string {
	return AIPROXY_MODEL_TYPE_LABELS[type];
}

export function getAiproxyCapabilityLabel(capability: AiproxyModelCapability): string {
	return AIPROXY_CAPABILITY_LABELS[capability];
}

export function toAiproxyModelListItem(model: AiproxyModel): AiproxyModelListItem {
	const item: AiproxyModelListItem = {
		slug: model.slug,
		name: model.name,
		ownerKey: model.ownerKey,
		type: model.type,
		rpm: model.rpm,
		inputPrice: model.inputPrice,
		outputPrice: model.outputPrice,
		capabilities: model.capabilities,
	};

	if (model.contextSize !== undefined) {
		item.contextSize = model.contextSize;
	}
	if (model.maxOutputTokens !== undefined) {
		item.maxOutputTokens = model.maxOutputTokens;
	}

	return item;
}

export function packAiproxyModels(models: readonly AiproxyModel[]): AiproxyModelRow[] {
	return models.map((model) => {
		if (model.maxOutputTokens !== undefined) {
			return [
				model.slug,
				model.name,
				model.ownerKey,
				model.type,
				model.rpm,
				model.inputPrice,
				model.outputPrice,
				model.capabilities,
				model.contextSize ?? null,
				model.maxOutputTokens,
			];
		}
		if (model.contextSize !== undefined) {
			return [
				model.slug,
				model.name,
				model.ownerKey,
				model.type,
				model.rpm,
				model.inputPrice,
				model.outputPrice,
				model.capabilities,
				model.contextSize,
			];
		}
		return [
			model.slug,
			model.name,
			model.ownerKey,
			model.type,
			model.rpm,
			model.inputPrice,
			model.outputPrice,
			model.capabilities,
		];
	});
}

export function unpackAiproxyModels(rows: readonly AiproxyModelRow[]): AiproxyModelListItem[] {
	return rows.map((row) => {
		const item: AiproxyModelListItem = {
			slug: row[0],
			name: row[1],
			ownerKey: row[2],
			type: row[3],
			rpm: row[4],
			inputPrice: row[5],
			outputPrice: row[6],
			capabilities: row[7],
		};
		if (row[8] != null) {
			item.contextSize = row[8];
		}
		if (row[9] != null) {
			item.maxOutputTokens = row[9];
		}
		return item;
	});
}

export function sliceVisibleModels<T>(
	models: readonly T[],
	visibleCount: number,
): {
	items: T[];
	remainingCount: number;
	nextBatchSize: number;
} {
	const clamped = Math.max(0, Math.min(visibleCount, models.length));
	const items = models.slice(0, clamped);
	const remainingCount = models.length - items.length;
	const nextBatchSize = Math.min(AIPROXY_LOAD_MORE_STEP, remainingCount);

	return { items, remainingCount, nextBatchSize };
}
