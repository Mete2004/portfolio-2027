// De titel bij Contact: letters van code, die strak worden waar je komt.
// Dit is de hero omgedraaid.

import { CODE, calm, clamp, drawLines, findLetters, randomSign, readLines, sizeCanvas, type Line } from './letters';

// ---------- 1. Instellingen ----------

const GUIDE_WAIT = 300; // pauze voordat de titel vanzelf strak wordt (ms)
const GUIDE_TIME = 2600; // duur daarvan (ms)
const TO_SOLID = 0.14; // van code naar strak (seconden)
const STAY_SOLID = 0.7; // zo lang blijft het strak (seconden)
const TO_CODE = 1.1; // van strak terug naar code (seconden)

// ---------- 2. Wat we onthouden ----------

// solid: 0 = code, 1 = strakke letter
interface Cell { x: number; y: number; sign: string; solid: number; wait: number }

const title = document.querySelector<HTMLElement>('#contact h2')!;
const canvas = title.querySelector('canvas')!;
let ctx = canvas.getContext('2d')!;

let frame = 0;
let lastTime = 0;
let visible = false;
let playUntil = 0;

let guide: 'waiting' | 'playing' | 'done' = 'waiting';
let guideStart = 0;

let width = 0;
let height = 0;
let cellSize = 0;
let capHeight = 0; // hoogte van een hoofdletter
let radius = 0; // hoe ver om de cursor heen het strak wordt
let lines: Line[] = [];
let cells: Cell[] = [];
const letters = new OffscreenCanvas(1, 1); // de strakke titel, als sjabloon

let accent = '';
const signImages = new Map<string, OffscreenCanvas>();

const pointer = { x: 0, y: 0, active: false };

// ---------- 3. Voorbereiden: van letters naar vakjes met code ----------

function prepare() {
	const box = title.getBoundingClientRect();
	const style = getComputedStyle(title);
	const fontSize = parseFloat(style.fontSize);
	const font = `${style.fontWeight} ${fontSize}px ${style.fontFamily}`;

	width = box.width;
	height = box.height;
	cellSize = clamp(fontSize / 24, 4.5, 11);
	capHeight = fontSize * 0.72;
	radius = clamp(fontSize * 0.42, 44, 110);
	lines = readLines(title, box);
	ctx = sizeCanvas(canvas, width, height);
	drawLines(sizeCanvas(letters, width, height), lines, font);
	accent = ''; // tekent de codetekens opnieuw, in het nieuwe formaat

	const isLetter = findLetters(lines, font, box);
	cells = [];
	for (let y = cellSize / 2; y < height; y += cellSize) {
		for (let x = cellSize / 2; x < width; x += cellSize) {
			if (isLetter(x, y)) cells.push({ x, y, sign: randomSign(), solid: 0, wait: 0 });
		}
	}
}

// ---------- 4. Bewegen ----------

// Geleider: gaat één keer vanzelf over de eerste regel en daarna over de tweede
function moveGuide(now: number) {
	const time = (now - guideStart - GUIDE_WAIT) / GUIDE_TIME;
	if (time < 0) return;
	if (time >= 1) {
		guide = 'done';
		pointer.active = false;
		return;
	}

	const onFirst = time < 0.42; // de eerste regel is korter
	const line = onFirst ? lines[0] : lines[1];
	const progress = onFirst ? time / 0.42 : (time - 0.42) / 0.58;
	pointer.x = line.x + line.width * progress;
	pointer.y = line.baseline - capHeight / 2; // het midden van de letters
	pointer.active = true;
}

// Vakjes bij de cursor worden strak, de rest wordt langzaam weer code
function moveCells(seconds: number) {
	// Vanzelf: nooit groter dan de regel, anders wordt op mobiel de tweede regel al strak
	const reach = guide === 'playing' ? Math.min(radius * 1.2, capHeight * 0.7) : radius;
	let moving = false;

	for (const cell of cells) {
		const near = pointer.active && Math.hypot(cell.x - pointer.x, cell.y - pointer.y) < reach;

		if (near) {
			if (cell.solid < 1) moving = true;
			cell.solid = Math.min(cell.solid + seconds / TO_SOLID, 1);
			cell.wait = STAY_SOLID;
		} else if (cell.solid > 0) {
			moving = true;
			if (cell.wait > 0) {
				cell.wait -= seconds;
			} else {
				cell.solid = Math.max(cell.solid - seconds / TO_CODE, 0);
				if (cell.solid === 0) cell.sign = randomSign();
			}
		}
	}
	return moving;
}

// ---------- 5. Tekenen ----------

function draw() {
	const style = getComputedStyle(title.parentElement!);
	if (style.getPropertyValue('--accent') !== accent) {
		accent = style.getPropertyValue('--accent');
		drawSignImages();
	}

	ctx.clearRect(0, 0, width, height);
	drawSolid(style.color);
	drawCode();
}

// Elk codeteken één keer tekenen en daarna kopiëren, dat is sneller
function drawSignImages() {
	for (const sign of CODE) {
		const image = new OffscreenCanvas(1, 1);
		const signCtx = sizeCanvas(image, cellSize * 2, cellSize * 2);
		signCtx.fillStyle = accent;
		signCtx.font = `700 ${cellSize * 1.45}px ui-monospace, Menlo, Consolas, monospace`;
		signCtx.textAlign = 'center';
		signCtx.textBaseline = 'middle';
		signCtx.fillText(sign, cellSize, cellSize);
		signImages.set(sign, image);
	}
}

// Rondjes die groeien, uitgesneden in de vorm van de letters
function drawSolid(ink: string) {
	ctx.fillStyle = ink;
	ctx.beginPath();
	for (const cell of cells) {
		if (cell.solid === 0) continue;
		const size = cellSize * 1.25 * cell.solid;
		ctx.moveTo(cell.x + size, cell.y);
		ctx.arc(cell.x, cell.y, size, 0, Math.PI * 2);
	}
	ctx.fill();

	ctx.globalCompositeOperation = 'destination-in'; // bewaar alleen wat binnen een letter valt
	ctx.drawImage(letters, 0, 0, width, height);
	ctx.globalCompositeOperation = 'source-over';
}

// De code krimpt weg achter de strakke letters
function drawCode() {
	ctx.globalCompositeOperation = 'destination-over'; // teken achter wat er al staat
	for (const cell of cells) {
		if (cell.solid === 1) continue;
		const size = cellSize * 2 * (1 - cell.solid);
		ctx.drawImage(signImages.get(cell.sign)!, cell.x - size / 2, cell.y - size / 2, size, size);
	}
	ctx.globalCompositeOperation = 'source-over';
}

// ---------- 6. Afspelen: elk beeldje bewegen en tekenen ----------

function tick(now: number) {
	frame = 0;
	const seconds = Math.min((now - lastTime) / 1000, 1 / 30);
	lastTime = now;

	if (guide === 'playing') moveGuide(now);
	const moving = moveCells(seconds);
	draw();
	title.classList.add('is-drawn');

	if (moving || guide === 'playing' || now < playUntil) play();
}

function play() {
	if (frame === 0 && visible) frame = requestAnimationFrame(tick);
}

// ---------- 7. Cursor, vinger en scherm ----------

function follow(event: PointerEvent) {
	const box = title.getBoundingClientRect();
	pointer.x = event.clientX - box.left;
	pointer.y = event.clientY - box.top;
	pointer.active = true;
	guide = 'done';
	play();
}

function release() {
	if (guide !== 'playing') pointer.active = false;
	play();
}

function begin() {
	if (calm.matches) return;
	prepare();

	title.addEventListener('pointermove', follow);
	title.addEventListener('pointerdown', follow);
	title.addEventListener('pointerleave', release);

	// Speelt alleen als de titel in beeld is
	new IntersectionObserver(([entry]) => {
		visible = entry.isIntersecting;
		playUntil = performance.now() + 1000; // de pagina kan nog van kleur verlopen

		if (guide === 'waiting' && entry.intersectionRatio > 0.6) {
			guide = 'playing';
			guideStart = performance.now();
		}
		play();
	}, { threshold: [0, 0.65] }).observe(title);

	// Ander formaat, bijvoorbeeld bij het draaien van je telefoon? Dan opnieuw voorbereiden
	new ResizeObserver(() => {
		if (title.clientWidth === Math.round(width) && title.clientHeight === Math.round(height)) return;
		prepare();
		play();
	}).observe(title);
}

// Begin zodra het lettertype er is
document.fonts.load('800 1em Archivo').finally(begin);
