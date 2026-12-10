export const ACQUISITION_TRACK_EVENT = 'sealos:track';

export type AcquisitionTrackEventName =
	| 'cta_click'
	| 'template_click'
	| 'console_click'
	| 'downloads_page_view'
	| 'migration_prompt_copy'
	| 'desktop_modal_shown'
	| 'desktop_modal_download_click'
	| 'desktop_modal_deeplink_click'
	| 'desktop_modal_web_continue';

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
