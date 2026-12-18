# Styles

All CSS is loaded once, from `index.css` (imported in `main.jsx`).

```
styles/
  index.css        entry point: layer order + import list
  tokens.css       colors, type, spacing tokens (+ dark-mode values)
  base.css         element defaults, focus rings, reduced motion
  components/      styles for a reusable component (menu, calendar, forms...)
  pages/           styles for one route's page
```

## How the cascade works

Files are imported into [cascade layers](https://developer.mozilla.org/docs/Web/CSS/@layer),
lowest priority first:

| Layer        | Contains                               |
| ------------ | -------------------------------------- |
| `theme`      | Tailwind's default theme               |
| `base`       | `base.css`                             |
| `components` | everything in `components/`, `pages/`  |
| `utilities`  | Tailwind utility classes               |

A Tailwind class in JSX therefore always beats a rule in our stylesheets,
regardless of selector specificity. **Never use Tailwind's `!` modifier**;
if a utility seems to lose, the rule it is fighting is unlayered or uses
`!important`.

## Where should a style go?

- **Layout and simple spacing/typography on one element:** Tailwind
  utilities in the JSX (`flex`, `gap-4`, `text-2xl`, `text-heading`).
- **Anything with states (`:hover`, `[open]`), media queries, or shared
  by several elements:** the component's or page's stylesheet, scoped
  under its root class (`.clients-page .client-directory-link`).
- **A new component:** add `components/<name>.css` and import it in
  `index.css` with `layer(components)`.

## Pages

Every signed-in page's root element gets `app-page` plus its own class:

```jsx
<main className="app-page clients-page">
```

`.app-page` (in `components/layout.css`) provides the page padding, the
gap between sections, and the space reserved for the fixed GooeyMenu.
Don't put padding utilities on the page root; override
`--page-gap`, `--page-padding-block` or `--page-padding-inline` in the
page's stylesheet instead (see `pages/dashboard.css`).

## Colors and dark mode

- Use a semantic token (`--text`, `--card-bg`, `--success-text`...) or
  its Tailwind name (`text-heading`, `bg-surface`). Semantic tokens
  already switch in dark mode, so most components need no
  `prefers-color-scheme` rules at all.
- Brand colors (`--midnight-blue`, `--hot-pink`...) are fine for
  intentionally fixed colors that look the same in both modes.
- Never write a hex value outside `tokens.css`. If no token fits, add
  one there with both a light and a dark value.

Panels that keep their own color scheme regardless of the page (for
example the teal duration panel in the appointment form) redefine the
semantic tokens on their root element, so everything inside follows.

## Motion and accessibility

- `base.css` disables transitions and animations globally for
  `prefers-reduced-motion`; components don't need their own blocks.
- Visible focus: use `outline: 3px solid var(--focus-ring)` on
  `:focus-visible`.
- Visually hidden text: Tailwind's `sr-only`.

## Icons

Use the shared icons in `src/components/icons.jsx` instead of inline
`<svg>` elements. Add new icons there.
