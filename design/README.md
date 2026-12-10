# Design: Pill Calculator

![Design sheet](design-sheet.png)

A clean, single-screen calculator: a display on top and a 4-column keypad of rounded "pill" keys. Plain CSS only, no UI library. The colours, sizes and radii are CSS variables in [`tokens.css`](tokens.css), with light and dark themes.

## Layout

```
 [ AC ] [ ⌫ ] [ ± ] [ ÷ ]
 [ 7  ] [ 8 ] [ 9 ] [ × ]
 [ 4  ] [ 5 ] [ 6 ] [ − ]
 [ 1  ] [ 2 ] [ 3 ] [ + ]
 [    0     ] [ . ] [ = ]
```

- **Display:** a small secondary line for the pending expression ("12 ÷") and a large main line for the input or result. Both lines are right-aligned, and the display keeps a fixed height of 112px.
- **Keypad:** CSS grid, `repeat(4, 1fr)`, with a 12px gap. "0" spans two columns, and keys are 56px tall.
- **Width:** fluid up to 360px, and centred.

## Basic guidelines

1. **Three key roles.** Digits use `--key-digit` (grey). Operators and AC, ⌫ and ± use `--key-op` (light blue tint). Only "=" uses `--accent` (solid blue).
2. **One line, always.** The result never wraps. It shrinks from 48px to 34px to 24px, then scrolls sideways. A copy icon appears whenever a result is shown.
3. **Visible focus.** On `:focus-visible`, keys show a 2px `--focus` ring with a 2px gap. Never remove it.
4. **States:** hover is one step darker, and pressed is darker again with `scale(.97)`. A selected operator stays pressed until the next number is typed.
5. **Errors stay in the display.** The panel uses `--danger-soft` with a `--danger` border, plus an icon and short text ("Division by zero"). The next key clears it.
6. **Pending "=".** While the API call runs, "=" shows a spinner and sets `aria-busy="true"`. Its fill stays the same, and presses are ignored.
7. **Real signs.** Use ÷ × − + (the minus is U+2212, not a hyphen). After "=" the expression reads "12 ÷ 4 =".
8. **Contrast.** All text meets WCAG AA in both themes. Don't add colours outside `tokens.css`.

## Tokens (light / dark)

| Token | Light | Dark | Use |
|---|---|---|---|
| `--surface` | #ffffff | #121417 | Page / calculator body |
| `--surface-display` | #ffffff | #1b1e23 | Display panel |
| `--line` | #dadce0 | #3a3f47 | Display border |
| `--ink` / `--ink-muted` | #1f2328 / #5f6670 | #eef0f3 / #a4abb5 | Main text / expression line |
| `--key-digit` (+ `-hover`, `-pressed`) | #f1f3f4 | #2a2e35 | Digit keys |
| `--key-op` (+ `-hover`, `-pressed`), `--on-key-op` | #e3eafd, #0b3a8f | #232f4a, #c9d8ff | Operator keys and label |
| `--accent` (+ `-hover`, `-pressed`), `--on-accent` | #2f63e6, #ffffff | #8ab0ff, #0b1a3a | "=" key and label |
| `--focus` | #1d4ed8 | #9cc0ff | Focus ring |
| `--danger` / `--danger-soft` | #b3261e / #fdecea | #ffb4ab / #3a1613 | Error |

Spacing: 4 / 8 / 12 / 16 / 20px · Radius: 8px (copy button), 20px (panels), 999px (keys) · Font sizes: result 48/34/24, error 20, expression 18, key 20 (weight 500), with tabular figures on the display.

The full interactive design system (all states and live previews) is a private Claude artifact: https://claude.ai/artifact/2VZFUkJCVe3uZEnxeWKNW4
