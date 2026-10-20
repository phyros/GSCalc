# GSCalc — Terminal Calculator

**GSCalc** is a keyboard-driven, offline-first terminal calculator application built with **React**, **TypeScript**, **Vite**, **Tailwind CSS**, and **Decimal.js**, architected for desktop distribution via **Tauri 2** and Windows.

---

## Features

### 1. High-Precision Mathematical Calculation Engine
- **Arbitrary precision arithmetic** powered by `decimal.js` (64-digit precision).
- Custom AST / Pratt parser with controlled grammar — **strictly no `eval()` or `new Function()`**.
- Full support for operator precedence, unary signs, parentheses, exponentiation (`2^8`), and scientific notation (`1.5e-6`).
- **Percentage handling**:
  - `10%` = `0.10`
  - `200 * 10%` = `20`
  - `200 + 10%` = `200.1`
  - `200 + 10% of 200` = `220`
- **Mathematical Functions**:
  - `sqrt(x)`, `abs(x)`, `round(x, [decimals])`, `floor(x)`, `ceil(x)`
  - `sin(x)`, `cos(x)`, `tan(x)`, `asin(x)`, `acos(x)`, `atan(x)` (respects `DEG` / `RAD` angle mode)
  - `log(x)` (base-10), `ln(x)` (natural logarithm), `exp(x)`, `factorial(x)`
  - `min(...)`, `max(...)`, `sum(...)`, `avg(...)`
- **Constants**:
  - `pi` (high-precision π)
  - `e` (Euler's number)
  - `ans` (previous calculation result)

### 2. Automatic Previous-Result Reuse (`ans`)
- Whenever you submit a successful calculation, the result becomes `ans`.
- Starting the next input with a binary arithmetic operator (`+`, `-`, `*`, `/`, `^`) automatically prepends `ans`:
  ```text
  > 100 + 50
  = 150

  > * 2
  (resolved: ans * 2)
  = 300

  > / 3
  (resolved: ans / 3)
  = 100

  > + 25
  (resolved: ans + 25)
  = 125
  ```

### 3. User-Defined Persistent Variables
- Define variables using `name = expression`:
  ```text
  > price = 1250
  price = 1250

  > tax = 0.1
  tax = 0.1

  > price * (1 + tax)
  = 1375
  ```
- Variables can be purged anytime with `clear-vars` (or from the memory drawer).
- **Clear Variables on Close / Exit**: Toggleable setting in the Settings menu to automatically purge temporary variables when closing or reloading.

### 4. Permanent User Constants
- Define permanent constants using `const name = value`:
  ```text
  > const column = 85
  const column = 85
  ```
- **Preserved across variable purges**: Constants are never wiped when clearing variables or on exit.
- Calling `column` returns `85`.
- Can be used in any formula or expression, e.g. `column * 2` → `170`.
- Commands: `constants` (or `consts`), `delete-const <name>`, `clear-consts`.

### 5. Categorized Formula Library & 'calc' Solver
The formulas area is organized into a searchable folder library:
- ⚡ **Electronics**:
  - *Ohm's Law*: `V = I * R`
  - *Electric Power*: `P = V * I`
  - *Joule's Power Dissipation*: `P = (I^2) * R`
  - *Capacitive Reactance*: `Xc = 1 / (2 * pi * f * C)`
  - *Parallel Resistors*: `Req = (R1 * R2) / (R1 + R2)`
- 💰 **Finance**:
  - *Simple Interest*: `I = P * r * t`
  - *Compound Amount*: `A = P * (1 + r)^t`
  - *Profit Margin*: `M = ((R - C) / R) * 100`
  - *Break-Even Units*: `BE = FC / (P - VC)`
- 📐 **Geometry**:
  - *Circle Area*: `A = pi * (r^2)`
  - *Cylinder Volume*: `V = pi * (r^2) * h`
  - *Pythagorean Hypotenuse*: `c = sqrt((a^2) + (b^2))`
  - *Sphere Volume*: `V = (4 / 3) * pi * (r^3)`
  - *Rectangle Perimeter*: `P = 2 * (l + w)`
- 📁 **Automotive & Custom**:
  - *Rear Camera Distance*: `D = (H * 2) + CL`

**Execute & solve for ANY variable using `'calc'`**:
```text
> formula Ohm's Law
Enter Voltage (V): 12
Enter Current (I): calc
Enter Resistance (R): 4

= Current (Amperes) (I) = 3
```
- Commands: `formulas` (or `library`), `formulas <category>`, `formula <name>`, `formula-new <expr>`, `delete-formula <name>`.
- In the **Library drawer**, formulas are organized into expandable folders with instant search, category filters, and 1-click **Run** buttons.

### 6. Dimensional Unit Conversion Engine
- Human-readable syntax: `<expr> [unit] to [target_unit]` or `<expr> in [target_unit]`:
  - `100 km to mi`
  - `32 c to f`
  - `5 GB in MB`
  - `(10 + 5) * 2 m to ft`
- Supported categories:
  - **Length & Distance**: `m`, `km`, `cm`, `mm`, `um`, `nm`, `in`, `ft`, `yd`, `mi`, `nmi`
  - **Mass & Weight**: `kg`, `g`, `mg`, `ug`, `lb`, `oz`, `ton`, `stone`
  - **Temperature**: `c` (Celsius), `f` (Fahrenheit), `k` (Kelvin)
  - **Time & Duration**: `s`, `ms`, `us`, `ns`, `min`, `h`, `d`, `wk`, `mo`, `yr`
  - **Digital Storage**: `b`, `B`, `KB`, `MB`, `GB`, `TB`, `PB`, `KiB`, `MiB`, `GiB`, `TiB`
  - **Speed & Velocity**: `m/s`, `km/h`, `mph`, `knot`, `ft/s`
  - **Area**: `m2`, `km2`, `cm2`, `ft2`, `yd2`, `acre`, `ha`
  - **Volume & Fluid**: `l`, `ml`, `m3`, `gal`, `qt`, `pt`, `cup`, `floz`, `tbsp`, `tsp`
- Interactive **Unit Reference Guide** modal with search and click-to-insert.

### 5. Foreign Exchange Currency Conversion
- Offline-first: ships with built-in cached exchange rates.
- Automatically refreshes in the background when internet connection is available (or manually via `refresh-rates` command / status bar click).
- Syntax:
  - `100 USD to EUR`
  - `50 EUR in GBP`
  - `1200 JPY to USD`

### 6. Interactive Terminal User Interface
- **History list**:
  - Sequential calculation number `[#001]`, `[#002]`, etc.
  - Timestamp, original input vs resolved input.
  - Hover actions: Copy Expression, Copy Result, Insert Expression, Edit & Recalculate, Star Favorite, Delete.
  - **Double-click result** to immediately insert value into the command prompt.
- **Command prompt**:
  - Live autocomplete suggestions overlay for functions, commands, units, currencies, and variables.
  - Keyboard history navigation using `↑` and `↓` arrow keys.
  - Live visual preview when previous result `ans` will be automatically prepended.
- **Themes**:
  - *Matrix Phosphor* (Retro green phosphor CRT)
  - *Cyber Amber* (Warm cyberpunk amber)
  - *Sleek Slate Cyan* (Modern developer slate)
  - *Tokyo Night* (Deep neon blue/purple)
  - *Dracula Purple* (High-contrast purple)
- **Data Persistence & SQLite Export**:
  - Full local storage database.
  - One-click JSON backup export and import.

---

## Getting Started

### Development
```bash
# Install dependencies
npm install

# Start development server
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### Production Build
```bash
npm run build
```

---

## Desktop Packaging with Tauri 2

When you are ready to produce a native Windows `.exe` / MSI installer:
1. Ensure Rust and Cargo are installed from [rustup.rs](https://rustup.rs/).
2. Run:
   ```bash
   npx @tauri-apps/cli init
   npx @tauri-apps/cli build
   ```
The frontend is already configured with relative paths, offline-first storage, and clean abstractions to bundle seamlessly into Tauri 2.
