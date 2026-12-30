// Gedeeld door heroName.ts en contactTitle.ts: opzoeken waar de letters van een titel staan

export interface Line { text: string; x: number; baseline: number; width: number }

export const CODE = ['{', '}', '<', '>', '/', ';', '(', ')', '='];
export const randomSign = () => CODE[Math.floor(Math.random() * CODE.length)];

// Wil de bezoeker minder beweging of eigen kleuren? Dan geen animatie
export const calm = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');

export const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

// Maakt het canvas groter dan je het ziet, zodat het scherp blijft op een telefoon
export function sizeCanvas(canvas: HTMLCanvasElement | OffscreenCanvas, width: number, height: number) {
	const sharpness = Math.min(devicePixelRatio, 2);
	canvas.width = Math.round(width * sharpness);
	canvas.height = Math.round(height * sharpness);
	const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
	ctx.scale(sharpness, sharpness);
	return ctx;
}

// Meet waar elke regel van de titel staat, binnen het vlak van het canvas
export function readLines(title: HTMLElement, box: DOMRect): Line[] {
	return [...title.querySelectorAll('span')].map((span) => {
		const rect = span.getBoundingClientRect();

		// Een leeg blokje in de regel staat precies op de lijn waar de letters op staan
		const marker = document.createElement('i');
		marker.style.display = 'inline-block';
		span.append(marker);
		const baseline = Math.round(marker.getBoundingClientRect().bottom) - Math.round(box.top);
		marker.remove();

		return { text: span.textContent!.trim(), x: rect.left - box.left, baseline, width: rect.width };
	});
}

export function drawLines(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, lines: Line[], font: string) {
	ctx.font = font;
	ctx.textAlign = 'left';
	ctx.textBaseline = 'alphabetic';
	for (const line of lines) ctx.fillText(line.text, line.x, line.baseline);
}

// Tekent de titel onzichtbaar en geeft een functie terug die zegt: staat hier een letter?
export function findLetters(lines: Line[], font: string, box: DOMRect) {
	const width = Math.ceil(box.width);
	const height = Math.ceil(box.height);
	const hidden = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true })!;
	drawLines(hidden, lines, font);
	const pixels = hidden.getImageData(0, 0, width, height).data;

	// Elke pixel heeft vier getallen. Het vierde is de dekking: hoog = hier staat een letter
	return (x: number, y: number) => {
		if (x < 0 || y < 0 || x >= width || y >= height) return false;
		return pixels[(Math.floor(y) * width + Math.floor(x)) * 4 + 3] > 128;
	};
}
