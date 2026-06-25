# 🏪 Scent Tracker (Lab System v2.0)

A fast, lightweight, local-first desktop application designed for custom perfume mixing shops to trace sales, manage product inventory barrels, configure glassware assets, and monitor net benefits completely offline.

---

## 🛠️ Tech Stack

* **Frontend UI:** Vue 3 (Vite / Electron Renderer layer) styled with clean TailwindCSS styles.
* **Desktop Shell:** Electron (Node.js background main process layer handling local files).
* **Database Engine:** SQLite (Self-contained local binary file database `dev.db`).
* **Database ORM:** Prisma v7 (Type-safe Node.js database management client engine).

---

## 📦 Database Design & Tables

The system manages metrics cleanly by separating raw perfume oil definitions from structural glassware physical sizes. It utilizes a **Historical Snapshot Pattern** inside the line-item rows to keep financial ledger analytics accurate over time.

### 1. `Product` Table (Perfume Oils)
Stores your master catalog of liquid perfume oil concentrates and their pricing multiplier tiers.

| Column Name       | Data Type | Description                                 |
| :---------------- | :-------- | :------------------------------------------ |
| `id`              | Int (PK)  | Auto-incremented unique identity identifier.|
| `barcode`         | String    | The physical product barcode (Unique index).|
| `name`            | String    | Plain text name of the perfume oil concentrate.|
| `costPerMl`       | Float     | Raw supplier wholesale purchase cost per milliliter (DA).|
| `priceMultiplier` | Float     | Retail price multiplier scaling factor (e.g., 1.0, 2.0, 3.0).|
| `stockMl`         | Float     | Remaining physical oil volume inside the shop barrel.|

### 2. `Bottle` Table (Glassware Options)
Stores physical empty glass bottle variants and target compound mixing balances.

| Column Name       | Data Type | Description                                 |
| :---------------- | :-------- | :------------------------------------------ |
| `id`              | Int (PK)  | Auto-incremented unique identity identifier.|
| `name`            | String    | Display description (e.g., Imperial Flask). |
| `capacityMl`      | Int       | Total fluid capacity capability of the glass.|
| `oilPercentage`   | Int       | Target scent concentration formula ratio (%).|
| `bottleCost`      | Float     | Expense cost to buy the empty glass shape.  |
| `baseRetailPrice` | Float     | Base baseline customer retail price bound (DA).|

### 3. `Sale` Table (Macro Invoices)
The main transaction record tracking global information about a completed checkout receipt.

| Column Name    | Data Type | Description                                  |
| :------------- | :-------- | :------------------------------------------- |
| `id`           | Int (PK)  | Unique transaction invoice reference ID.     |
| `totalRevenue` | Float     | Total gross money paid across this receipt.   |
| `totalCost`    | Float     | Combined base cost of oils and glassware used.|
| `createdAt`    | DateTime  | Database timestamp of the checkout visit.    |

### 4. `SaleItem` Table (Basket Breakdown)
Individual basket rows representing unique custom mixtures. It utilizes snapshotting to lock prices in place against future inventory updates.

| Column Name    | Data Type | Description                                  |
| :------------- | :-------- | :------------------------------------------- |
| `id`           | Int (PK)  | Auto-incremented line-item identifier.       |
| `saleId`       | Int (FK)  | Links to the parent transaction `Sale.id`.    |
| `productId`    | Int (FK)  | Links to the compound `Product.id`.          |
| `bottleId`     | Int (FK)  | Links to the configuration `Bottle.id`.       |
| `quantitySold` | Int       | Number of matching custom bottles mixed.     |
| `priceAtSale`  | Float     | **Snapshot:** Unit retail price at checkout. |
| `costAtSale`   | Float     | **Snapshot:** Production unit cost at checkout.|

---

## ⚙️ Communication Architecture (IPC API API)

Because your Vue frontend code running inside a browser cannot interact with local system storage directly, Electron acts as a secure native desktop API gateway using **Inter-Process Communication (IPC)** channels mapped directly across the context bridge layer (`window.api`):

### 🧪 Products & Oils Channel
* `window.api.createProduct(data)` $\rightarrow$ Registers a new oil compound row inside SQLite.
* `window.api.getProducts()` $\rightarrow$ Fetches all available oils sorted with live milliliter counts.

### 🍾 Glassware Bottles Channel
* `window.api.createBottle(data)` $\rightarrow$ Commits a new glassware size structural template matrix.
* `window.api.getBottles()` $\rightarrow$ Loads structural options to populate cashier selection drop-downs.

### 💳 Cart, Checkout & Ledger Channel
* `window.api.logSale(cartArray)` $\rightarrow$ Accepts clean shopping cart objects, calculates margins, saves invoice line rows, and subtracts liquid amounts from barrels.
* `window.api.getDashboardSummary()` $\rightarrow$ Compiles daily KPI cards showing gross sales and net margins.
* `window.api.getSalesReport(filters)` $\rightarrow$ Extracts historical lists with nested components for transaction histories.
* `window.api.deleteSale(id)` $\rightarrow$ Voids a receipt and automatically returns raw oil volumes back to inventory.

$$\text{Net Laboratory Benefit} = \sum (\text{Price At Sale} - \text{Cost At Sale}) \times \text{Quantity Sold}$$

---

## 🚀 Execution & Maintenance

Follow these sequential workflow instructions to start up, test, or repair your offline management hub terminal.

### 1. Project Initialization
Download package structural dependencies to construct your workspace node paths environment:
```bash
npm install

2. Database Synchronization & Resets

Apply code blueprints to deploy or update your local SQLite database tables via Prisma:
Bash

# Push schema updates directly down into your local dev.db file
npx prisma db push

# Regenerate your type-safe Prisma client cache engine mapping strings
npx prisma generate

    ⚠️ Database Maintenance Reset: If you make destructive database layout adjustments and get a structural configuration crash error, drop lock boundaries completely by running: npx prisma db push --force-reset

3. Running the Data Control Panel Studio

To view, update values, or modify stock records inside your SQLite database sheets manually via an interactive local browser GUI dashboard, spin up:
Bash

npx prisma studio

4. Running the Desktop Application Terminal

Boot up Electron alongside your Vue UI renderer framework layer together in interactive offline development mode:
Bash

npm run dev

***