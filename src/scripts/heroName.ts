// De naam in de hero: puntjes vormen de letters, en onder de letters zit code.
// In rust zie je de gewone <h1>. Alleen als er iets beweegt, tekenen we op het canvas.

// ---------- 1. Instellingen ----------

const INTRO_TIME = 1500; // puntjes vormen de naam (ms)
const GUIDE_WAIT = 500; // pauze voordat de opening vanzelf over de naam schuift (ms)
const GUIDE_TIME = 2400; // duur daarvan (ms)
const SOLID_TIME = 0.35; // puntjes worden strakke letters (seconden)
const SPRING = 140; // hoe hard een puntje naar zijn plek wordt getrokken
const FRICTION = 15; // lager = meer naveren
const CODE = ['{', '}', '<', '>', '/', ';', '(', ')', '='];

// ---------- 2. Wat we onthouden ----------

interface Line { text: string; x: number; baseline: number; width: number; middle: number }
interface Dot { homeX: number; homeY: number; startX: number; startY: number; delay: number; size: number; x: number; y: number; speedX: number; speedY: number }
interface CodeSign { x: number; y: number; sign: string }

const hero = document.querySelector<HTMLElement>('.hero')!;
const title = hero.querySelector('h1')!;
const canvas = hero.querySelector('canvas')!;
const ctx = canvas.getContext('2d')!;
const calm = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');

let phase: 'intro' | 'guide' | 'free' = 'intro';
let phaseStart = 0;
let frame = 0;
let lastTime = 0;
let visible = true;

let width = 0;
let height = 0;
let font = '';
let lines: Line[] = [];
let dots: Dot[] = [];
let codeSigns: CodeSign[] = [];
let dotSpace = 0; // afstand tussen de puntjes
let codeSize = 0;
let radius = 0; // grootte van de opening
let solid = 0; // 0 = puntjes, 1 = strakke letters

let ink = '';
let accent = '';
let dotImage = new OffscreenCanvas(1, 1);

// De opening volgt de cursor of vinger. open: 0 = dicht, 1 = helemaal open
const opening = { x: 0, y: 0, targetX: 0, targetY: 0, open: 0, active: false };

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

// ---------- 3. Voorbereiden: van letters naar puntjes ----------

function prepare() {
	const box = hero.getBoundingClientRect();
	const style = getComputedStyle(title);
	const fontSize = parseFloat(style.fontSize);
	const sharpness = Math.min(devicePixelRatio, 2);

	width = box.width;
	height = box.height;
	canvas.width = Math.round(width * sharpness);
	canvas.height = Math.round(height * sharpness);
	ctx.scale(sharpness, sharpness);

	font = `${style.fontWeight} ${fontSize}px ${style.fontFamily}`;
	dotSpace = clamp(fontSize / 56, 1.8, 6.5);
	codeSize = clamp(fontSize / 13, 10, 19);
	radius = clamp(fontSize * 0.48, 52, 120);

	const isLetter = readLetters(box, fontSize);
	makeDots(isLetter);
	makeCode(isLetter);
}

// Tekent de naam onzichtbaar, om te kunnen opzoeken waar letters staan
function readLetters(box: DOMRect, fontSize: number) {
	const w = Math.ceil(width);
	const h = Math.ceil(height);
	const hidden = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true })!;
	hidden.font = font;

	lines = [...title.children].map((span) => {
		// Een leeg blokje in de regel staat precies op de lijn waar de letters op staan
		const marker = document.createElement('i');
		marker.style.display = 'inline-block';
		span.append(marker);
		const baseline = Math.round(marker.getBoundingClientRect().bottom) - Math.round(box.top);
		marker.remove();

		const text = span.textContent!.trim();
		const x = span.getBoundingClientRect().left - box.left;
		hidden.fillText(text, x, baseline);
		return { text, x, baseline, width: hidden.measureText(text).width, middle: baseline - fontSize * 0.3 };
	});

	const pixels = hidden.getImageData(0, 0, w, h).data;

	// Elke pixel heeft vier getallen. Het vierde is de dekking: hoog = hier staat een letter
	return (x: number, y: number) => {
		if (x < 0 || y < 0 || x >= w || y >= h) return false;
		return pixels[(Math.floor(y) * w + Math.floor(x)) * 4 + 3] > 128;
	};
}

function makeDots(isLetter: (x: number, y: number) => boolean) {
	dots = [];
	const rowHeight = dotSpace * 0.866; // rijen verspringen, zoals een honingraat
	let row = 0;

	for (let y = dotSpace / 2; y < height; y += rowHeight) {
		const firstX = row % 2 === 0 ? dotSpace / 2 : dotSpace;
		row++;

		for (let x = firstX; x < width; x += dotSpace) {
			// Kijk op negen plekken. Aan de rand van een letter wordt het puntje kleiner
			let hits = 0;
			for (const stepX of [-1, 0, 1]) {
				for (const stepY of [-1, 0, 1]) {
					if (isLetter(x + (stepX * dotSpace) / 3, y + (stepY * dotSpace) / 3)) hits++;
				}
			}
			if (hits < 3) continue;

			dots.push({
				homeX: x,
				homeY: y,
				startX: Math.random() * width,
				startY: Math.random() * height,
				delay: Math.random() * 0.35,
				size: dotSpace * 0.86 * Math.sqrt(hits / 9),
				x,
				y,
				speedX: 0,
				speedY: 0,
			});
		}
	}
}

function makeCode(isLetter: (x: number, y: number) => boolean) {
	codeSigns = [];
	for (let y = codeSize / 2; y < height; y += codeSize * 1.05) {
		for (let x = codeSize / 2; x < width; x += codeSize * 0.85) {
			const sign = CODE[Math.floor(Math.random() * CODE.length)];
			if (isLetter(x, y)) codeSigns.push({ x, y, sign });
		}
	}
}

// ---------- 4. Bewegen ----------

// Laden: elk puntje gaat van een willekeurige plek naar zijn plek in de letter
function moveIntro(now: number) {
	const time = (now - phaseStart) / INTRO_TIME;

	for (const dot of dots) {
		const progress = clamp((time - dot.delay) / 0.65, 0, 1);
		const eased = 1 - (1 - progress) ** 4; // begint snel, eindigt rustig
		dot.x = dot.startX + (dot.homeX - dot.startX) * eased;
		dot.y = dot.startY + (dot.homeY - dot.startY) * eased;
	}

	if (time >= 1) {
		phase = 'guide';
		phaseStart = now;
	}
}

// Geleider: de opening schuift één keer vanzelf over beide regels
function moveGuide(now: number) {
	const time = (now - phaseStart - GUIDE_WAIT) / GUIDE_TIME;
	if (time < 0) return;
	if (time >= 1) {
		phase = 'free';
		opening.active = false;
		return;
	}

	const eased = time < 0.5 ? 2 * time ** 2 : 1 - 2 * (1 - time) ** 2; // rustig begin en eind
	const [first, second] = lines;
	aimAt(
		curve(eased, first.x - radius * 0.4, first.x + first.width * 1.1, second.x + second.width * 0.25, second.x + second.width + radius * 0.4),
		curve(eased, first.middle, first.middle - radius * 0.3, second.middle + radius * 0.3, second.middle),
	);
}

// Vloeiende lijn van a naar d, die onderweg naar b en c toe buigt (bezier)
function curve(time: number, a: number, b: number, c: number, d: number) {
	const rest = 1 - time;
	return rest ** 3 * a + 3 * rest ** 2 * time * b + 3 * rest * time ** 2 * c + time ** 3 * d;
}

function aimAt(x: number, y: number) {
	opening.targetX = x;
	opening.targetY = y;
	if (!opening.active && opening.open < 0.05) {
		opening.x = x;
		opening.y = y;
	}
	opening.active = true;
}

// De opening gaat soepel open of dicht en loopt achter de cursor aan
function moveOpening(seconds: number) {
	const target = opening.active ? 1 : 0;
	const follow = 1 - Math.exp(-seconds * 22);
	opening.open += (target - opening.open) * (1 - Math.exp(-seconds * 9));
	opening.x += (opening.targetX - opening.x) * follow;
	opening.y += (opening.targetY - opening.y) * follow;
}

// Puntjes in de opening worden naar de rand geduwd, de rest veert terug naar zijn plek
function moveDots(seconds: number) {
	const reach = radius * opening.open;
	let moving = false;

	for (const dot of dots) {
		let targetX = dot.homeX;
		let targetY = dot.homeY;
		const fromX = dot.homeX - opening.x;
		const fromY = dot.homeY - opening.y;
		const distance = Math.hypot(fromX, fromY) || 1;

		if (distance < reach) {
			const push = (reach * 0.8 + distance * 0.2) / distance;
			targetX = opening.x + fromX * push;
			targetY = opening.y + fromY * push;
		}

		dot.speedX += ((targetX - dot.x) * SPRING - dot.speedX * FRICTION) * seconds;
		dot.speedY += ((targetY - dot.y) * SPRING - dot.speedY * FRICTION) * seconds;
		dot.x += dot.speedX * seconds;
		dot.y += dot.speedY * seconds;

		if (Math.abs(dot.speedX) + Math.abs(dot.speedY) > 0.3 || isAway(dot)) moving = true;
	}
	return moving;
}

// Is dit puntje van zijn plek, of ligt het in de opening?
function isAway(dot: Dot) {
	const moved = Math.abs(dot.x - dot.homeX) + Math.abs(dot.y - dot.homeY) > 0.4;
	return moved || Math.hypot(dot.homeX - opening.x, dot.homeY - opening.y) < radius * opening.open;
}

// ---------- 5. Tekenen ----------

function draw() {
	readColors();
	ctx.clearRect(0, 0, width, height);
	if (solid > 0) drawLetters();
	drawDots();
	if (phase !== 'intro') drawCode();
}

// De kleuren komen uit de CSS, zodat ze meekleuren van licht naar donker
function readColors() {
	const style = getComputedStyle(title.parentElement!);
	accent = style.getPropertyValue('--accent');
	if (style.color === ink) return;
	ink = style.color;

	// Eén puntje vooraf tekenen en kopiëren is sneller dan duizenden cirkels tekenen
	dotImage = new OffscreenCanvas(16, 16);
	const dot = dotImage.getContext('2d')!;
	dot.fillStyle = ink;
	dot.arc(8, 8, 8, 0, Math.PI * 2);
	dot.fill();
}

function drawLetters() {
	ctx.globalAlpha = solid;
	ctx.fillStyle = ink;
	ctx.font = font;
	ctx.textAlign = 'left';
	ctx.textBaseline = 'alphabetic';
	for (const line of lines) ctx.fillText(line.text, line.x, line.baseline);
	ctx.globalAlpha = 1;

	// Gum de letter weg op elke plek waar het puntje weg is
	const hole = dotSpace * 1.5;
	ctx.globalCompositeOperation = 'destination-out';
	for (const dot of dots) {
		if (isAway(dot)) ctx.drawImage(dotImage, dot.homeX - hole / 2, dot.homeY - hole / 2, hole, hole);
	}
	ctx.globalCompositeOperation = 'source-over';
}

function drawDots() {
	for (const dot of dots) {
		if (solid === 1 && !isAway(dot)) continue; // ligt al onder een strakke letter
		ctx.drawImage(dotImage, dot.x - dot.size / 2, dot.y - dot.size / 2, dot.size, dot.size);
	}
}

function drawCode() {
	const reach = radius * 0.82 * opening.open;
	ctx.fillStyle = accent;
	ctx.font = `600 ${codeSize}px ui-monospace, Menlo, Consolas, monospace`;
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';

	for (const code of codeSigns) {
		const distance = Math.hypot(code.x - opening.x, code.y - opening.y);
		if (distance >= reach) continue;
		ctx.globalAlpha = Math.min((1 - distance / reach) * 4, 1) * opening.open; // vager aan de rand
		ctx.fillText(code.sign, code.x, code.y);
	}
	ctx.globalAlpha = 1;
}

// ---------- 6. Afspelen: elk beeldje bewegen en tekenen ----------

function tick(now: number) {
	frame = 0;
	const seconds = Math.min((now - lastTime) / 1000, 1 / 30);
	lastTime = now;
	let busy = true;

	if (phase === 'intro') {
		moveIntro(now);
	} else {
		if (phase === 'guide') moveGuide(now);
		moveOpening(seconds);
		const dotsMoving = moveDots(seconds);
		solid = Math.min(solid + seconds / SOLID_TIME, 1);
		busy = phase === 'guide' || opening.active || opening.open > 0.01 || dotsMoving || solid < 1;
	}

	// Beweegt er niets meer, dan nemen de echte letters het over en stopt de animatie
	if (busy) {
		draw();
		play();
	} else {
		ctx.clearRect(0, 0, width, height);
	}
	hero.classList.toggle('is-drawn', busy);
}

function play() {
	if (frame === 0 && visible) frame = requestAnimationFrame(tick);
}

function begin() {
	if (calm.matches) return;
	prepare();
	phase = 'intro';
	phaseStart = performance.now();
	play();
}

// ---------- 7. Cursor, vinger en scherm ----------

function isNear(event: PointerEvent, margin: number) {
	const box = title.getBoundingClientRect();
	const besideX = event.clientX < box.left - margin || event.clientX > box.right + margin;
	const besideY = event.clientY < box.top - margin || event.clientY > box.bottom + margin;
	return !besideX && !besideY;
}

function follow(event: PointerEvent) {
	if (calm.matches || phase === 'intro') return;

	// De geleider maakt het af, tenzij je echt op de naam zit
	if (phase === 'guide' && !isNear(event, 0)) return;
	if (!isNear(event, radius)) return release();

	phase = 'free';
	const box = hero.getBoundingClientRect();
	aimAt(event.clientX - box.left, event.clientY - box.top);
	play();
}

function release() {
	if (phase === 'free') opening.active = false;
}

hero.addEventListener('pointermove', follow);
hero.addEventListener('pointerdown', follow);
hero.addEventListener('pointerleave', release);

// Uit beeld? Dan staat de animatie stil
new IntersectionObserver(([entry]) => {
	visible = entry.isIntersecting;
	if (visible && hero.classList.contains('is-drawn')) play();
}).observe(hero);

// Ander formaat, bijvoorbeeld bij het draaien van je telefoon? Dan opnieuw voorbereiden
new ResizeObserver(() => {
	const changed = hero.clientWidth !== Math.round(width) || hero.clientHeight !== Math.round(height);
	if (changed && dots.length > 0) prepare();
}).observe(hero);

// Begin zodra het lettertype er is
document.fonts.load('800 1em Archivo').finally(begin);
