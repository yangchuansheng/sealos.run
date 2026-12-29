import { pathToFileURL } from 'node:url';

const MANIFEST_ACCEPT = [
	'application/vnd.oci.image.index.v1+json',
	'application/vnd.docker.distribution.manifest.list.v2+json',
	'application/vnd.oci.image.manifest.v1+json',
	'application/vnd.docker.distribution.manifest.v2+json',
].join(', ');

function parseImageRef(imageName, imageTag) {
	const match = /^ghcr\.io\/([a-z0-9._-]+\/[a-z0-9._/-]+)$/u.exec(imageName);
	if (!match || !/^[A-Za-z0-9_.:-]+$/u.test(imageTag)) {
		throw new Error(`Invalid GHCR image reference: ${imageName}:${imageTag}`);
	}
	return { repoPath: match[1], imageTag };
}

export async function hasImageForRevision({ imageName, imageTag, siteSha, fetchImpl = fetch }) {
	const { repoPath, imageTag: tag } = parseImageRef(imageName, imageTag);

	const tokenRes = await fetchImpl(`https://ghcr.io/token?scope=repository:${repoPath}:pull`, {
		signal: AbortSignal.timeout(15_000),
	});
	if (!tokenRes.ok) {
		throw new Error(`GHCR token request failed (HTTP ${tokenRes.status})`);
	}
	const tokenBody = await tokenRes.json();
	if (typeof tokenBody?.token !== 'string' || tokenBody.token.length === 0) {
		throw new Error('GHCR token response missing token');
	}
	const authHeaders = { authorization: `Bearer ${tokenBody.token}` };

	const manifestRes = await fetchImpl(`https://ghcr.io/v2/${repoPath}/manifests/${tag}`, {
		headers: { ...authHeaders, accept: MANIFEST_ACCEPT },
		signal: AbortSignal.timeout(15_000),
	});
	if (manifestRes.status === 404) {
		return false;
	}
	if (!manifestRes.ok) {
		throw new Error(`GHCR manifest request failed for ${tag} (HTTP ${manifestRes.status})`);
	}

	let manifest = await manifestRes.json();
	if (Array.isArray(manifest?.manifests)) {
		const platformEntry =
			manifest.manifests.find((m) => m?.platform?.os === 'linux' && m?.platform?.architecture === 'amd64') ??
			manifest.manifests[0];
		if (typeof platformEntry?.digest !== 'string') {
			throw new Error(`GHCR manifest list for ${tag} has no child manifest digest`);
		}
		const childRes = await fetchImpl(`https://ghcr.io/v2/${repoPath}/manifests/${platformEntry.digest}`, {
			headers: { ...authHeaders, accept: MANIFEST_ACCEPT },
			signal: AbortSignal.timeout(15_000),
		});
		if (!childRes.ok) {
			throw new Error(`GHCR child manifest request failed (HTTP ${childRes.status})`);
		}
		manifest = await childRes.json();
	}

	const configDigest = manifest?.config?.digest;
	if (typeof configDigest !== 'string' || configDigest.length === 0) {
		throw new Error(`GHCR image manifest for ${tag} has no config digest`);
	}

	const blobRes = await fetchImpl(`https://ghcr.io/v2/${repoPath}/blobs/${configDigest}`, {
		headers: authHeaders,
		redirect: 'follow',
		signal: AbortSignal.timeout(15_000),
	});
	if (!blobRes.ok) {
		throw new Error(`GHCR config blob request failed (HTTP ${blobRes.status})`);
	}
	const config = await blobRes.json();
	const revision = config?.config?.Labels?.['io.sealos.site-revision'];
	return typeof revision === 'string' && revision === siteSha;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const [imageName, imageTag, siteSha] = process.argv.slice(2);
	try {
		const exists = await hasImageForRevision({ imageName, imageTag, siteSha });
		if (exists) {
			console.log('exists');
			process.exit(0);
		}
		console.log('missing');
		process.exit(2);
	} catch (error) {
		console.error(error instanceof Error ? error.message : String(error));
		process.exit(1);
	}
}
