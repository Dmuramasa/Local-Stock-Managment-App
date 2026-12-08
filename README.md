# My Store Tracker

My Store Tracker is a local-first desktop application for perfume and fragrance shops that need a reliable way to manage inventory, process sales, and monitor business performance without relying on cloud services.

Built with Electron, Vue 3, Prisma, and SQLite, the app combines a polished desktop experience with a simple offline-first data model suitable for day-to-day store operations.

## Highlights

- POS workflow for fast in-store sales and basket management
- Inventory management for oils and glassware bottles
- Real-time stock tracking and stock reduction on checkout
- Sales history, refunds, and daily dashboard metrics
- Multilingual UI with English, Arabic, and French support
- Fully local data storage using SQLite and Prisma

## Tech Stack

- Frontend: Vue 3, Vite
- Desktop shell: Electron
- Database: SQLite
- ORM: Prisma
- Internationalization: vue-i18n
- Packaging: electron-builder

## Core Features

### Sales and checkout

- Create and finalize sales from the POS view
- Track item quantities, unit prices, and free/fidelity items
- Restore stock correctly when a sale is voided

### Inventory management

- Manage oil concentrates with stock volume and pricing tiers
- Manage bottle and glassware options with capacity, pricing, and stock quantity
- Keep product and bottle data synchronized with the sales workflow

### Reporting and dashboard

- View daily revenue and net profit
- Review sales history and transaction details
- Compare products and track performance trends

## Project Structure

- electron/: Electron main process and IPC handlers
- prisma/: Prisma schema and migrations
- src/main/: Electron main process entry
- src/preload/: Preload bridge for secure IPC
- src/renderer/: Vue renderer UI and components

## Prerequisites

- Node.js 18 or newer
- npm 9 or newer

## Installation

```bash
npm install
```

## Database Setup

Apply the Prisma schema and generate the client:

```bash
npx prisma db push
npx prisma generate
```

If you need a fresh local database during development:

```bash
npx prisma db push --force-reset
```

Generate sample inventory, sales, and low-stock notifications:

```bash
npm run seed:mock
# or
npm run reset:mock
```

The script uses the project's `dev.db` by default and can be pointed at another SQLite database with `MOCK_DATABASE_URL`. Re-running it replaces the previous database contents with the clean mock dataset.

The mock seed script performs a full database reset first. It removes users, settings, categories, products, bottles, sales, sale items, and notifications, then recreates clean mock inventory data plus the default admin account:

- Username: `admin`
- Password: `admin123`

## Run the App

Start the desktop application in development mode:

```bash
npm run dev
```

## Build for Production

Create a production build:

```bash
npm run build
```

Optional packaging commands are also available:

```bash
npm run build:win
npm run build:mac
npm run build:linux
```

## Development Notes

- The renderer communicates with Electron through the preload bridge using window.api.
- Sales and inventory operations are handled through dedicated IPC modules.
- The UI supports runtime language switching through the i18n configuration.

## License

This project is intended for internal or small-business use and is not distributed as a commercial product by default.
