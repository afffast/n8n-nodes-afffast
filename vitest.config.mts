import { defineConfig } from 'vitest/config';

export default defineConfig({
	test: {
		name: 'n8n-nodes-afffast',
		include: ['test/**/*.test.ts'],
		environment: 'node',
	},
});
