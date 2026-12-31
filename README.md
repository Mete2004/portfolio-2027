# Portfolio Mete Sariguney

My personal portfolio as a front-end designer & developer. A one-page website that shows who I am, how I build and what I have made.

**Live:** [metesariguney.netlify.app](https://metesariguney.netlify.app)

## The idea

I design and I code, and the website shows both:

- **Hero:** my name is made of solid letters. Move over it and you see the code behind it.
- **Contact:** the opposite. The title is made of code and turns into solid letters.
- **From light to dark:** the page changes color when you scroll past the hero.

## Built with

- [Astro](https://astro.build)
- HTML and CSS, without a CSS framework
- TypeScript and canvas for the animations, without an animation library
- [Netlify](https://www.netlify.com) for hosting

## How I build

- **Mobile first:** the small screen is the starting point.
- **Progressive enhancement:** the content and links also work without JavaScript.
- **Reduced motion:** the animations are off for visitors who prefer less motion.
- **Performance:** images in AVIF and WebP, and self-hosted fonts.

## Run it locally

You need [Node.js](https://nodejs.org) 24.

```sh
npm install
npm run dev
```

The terminal shows the address of the website, usually `http://localhost:4321`.

| Command | What it does |
| :-- | :-- |
| `npm run dev` | Starts the website locally |
| `npm run build` | Builds the website in `dist/` |
| `npm run preview` | Shows the built website locally |

## Structure

```text
src/
├── assets/       photo and project screenshots
├── components/   one component per section
├── layouts/      the base of the page
├── pages/        the page itself
├── scripts/      the canvas animations
└── styles/       colors, fonts and shared styles
```
