export const ACQUISITION_TRACK_EVENT = 'sealos:track';

export type AcquisitionTrackEventName = 'cta_click' | 'template_click' | 'console_click' | 'migration_prompt_copy';

export interface AcquisitionTrackDetail {
	name: AcquisitionTrackEventName;
	properties?: Record<string, string | undefined>;
}

export function dispatchAcquisitionEvent(
	name: AcquisitionTrackEventName,
	properties?: Record<string, string | undefined>,
): void {
	if (typeof window === 'undefined') return;
	window.dispatchEvent(
		new CustomEvent<AcquisitionTrackDetail>(ACQUISITION_TRACK_EVENT, {
			detail: { name, properties },
		}),
	);
}
