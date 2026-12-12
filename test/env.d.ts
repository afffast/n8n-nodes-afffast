// Vitest (Vite) loads a file as text with the suffix `?raw`. This avoids node:fs in the tests: the
// lint rules of n8n Cloud refuse that import in the whole package.
declare module '*?raw' {
	const content: string;
	export default content;
}

interface ImportMeta {
	glob(
		pattern: string,
		options?: { query?: string; import?: string; eager?: boolean },
	): Record<string, unknown>;
}
