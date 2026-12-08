export function GET() {
	return new Response(null, {
		status: 410,
		headers: {
			'Cache-Control': 'public, max-age=86400',
		},
	});
}

export function HEAD() {
	return GET();
}
