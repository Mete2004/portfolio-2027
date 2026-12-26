// @ts-check
import { defineConfig, fontProviders } from 'astro/config';

// https://astro.build/config
export default defineConfig({
	fonts: [
		{
			// Naam en titels: smal (75%) en extra vet (800)
			name: 'Archivo',
			cssVariable: '--font-archivo',
			provider: fontProviders.google(),
			weights: [800],
			styles: ['normal'],
			subsets: ['latin'],
			fallbacks: ['Arial Narrow', 'sans-serif'],
			options: { experimental: { variableAxis: { wdth: ['75'] } } },
		},
		{
			// Lopende tekst, knoppen en menu
			name: 'Instrument Sans',
			cssVariable: '--font-instrument',
			provider: fontProviders.google(),
			weights: [400, 600],
			styles: ['normal'],
			subsets: ['latin'],
			fallbacks: ['system-ui', 'sans-serif'],
		},
	],
});