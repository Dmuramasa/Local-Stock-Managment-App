# 🏪 Store Tracker

A fast, lightweight, local-first desktop application designed for single sellers to trace sales, manage product inventory, and monitor net benefits offline.

---

## 🛠️ Tech Stack

* **Frontend UI:** Nuxt (Vue 3, Single Page Application mode) styled with TailwindCSS.
* **Desktop Shell:** Electron (Node.js background process layer).
* **Database Engine:** SQLite (Self-contained local binary file `store.db`).
* **Database ORM:** Prisma v7 (Type-safe JavaScript database management client).

---

## 📦 Database Design & Tables

The system manages metrics cleanly by separating the product definitions from the transactional entries. It utilizes a **Historical Snapshot Pattern** to keep financial logic accurate over time.

### 1. `Product` Table
Stores your master catalog items and their current financial bounds.

| Column Name   | Data Type | Description                                 |
| :------------ | :-------- | :------------------------------------------ |
| `id`          | Int (PK)  | Auto-incremented unique identity identifier.|
| `barcode`     | String    | The physical product barcode (Unique index). |
| `name`        | String    | Plain name text for the item.               |
| `buyingCost`  | Float     | Current baseline cost paid to the supplier.|
| `sellingPrice`| Float     | Current retail price charged to customers.  |

### 2. `Sale` Table
Your digital transaction ledger. Each entry holds a permanent historical copy of costs to protect reports from future price increases.

| Column Name    | Data Type | Description                                  |
| :------------- | :-------- | :------------------------------------------- |
| `id`           | Int (PK)  | Unique transaction identifier.               |
| `productId`    | Int (FK)  | Connects back to the related `Product.id`.   |
| `quantitySold` | Int       | Number of units moved.                       |
| `priceAtSale`  | Float     | **Snapshot:** Retail price at point of sale. |
| `costAtSale`   | Float     | **Snapshot:** Supplier cost at point of sale.|
| `createdAt`    | DateTime  | Automated database tracking timestamp.        |

---

## ⚙️ Communication Architecture (IPC API)

Because Nuxt cannot touch your hard drive directly, Electron acts as a secure local API server using **Inter-Process Communication (IPC)** channels:

### Product Channel Handles
* `products:create` -> Accepts item data properties and writes a new row into SQLite.
* `products:get-all` -> Fetches all registered items sorted alphabetically.

### Sales & Analytics Channel Handles
* `sales:log` -> Finds current item costs, duplicates them as historical snapshots, and records a transaction.
* `sales:get-report` -> Filters transactions dynamically by date range, specific product, or overall activity while computing net benefits:
    $$\text{Net Benefit} = (\text{Price At Sale} - \text{Cost At Sale}) \times \text{Quantity Sold}$$

---

## 🚀 Getting Started & Execution

### 1. Project Initialization
```bash
# Install package dependencies
npm install

2. Database Synchronization (Prisma 7)

Prisma read and writes are configured dynamically via prisma.config.ts. To apply the blueprint migrations and deploy your local database file, run:
Bash

# Generate structural migrations and database build file
npx prisma migrate dev --name init_store_tables

3. Running the Data Control Panel (Optional Testing)

To view, modify, or add records to your SQLite database tables using a local web browser interface, run:
Bash

# Launch visual admin studio
npx prisma studio

4. Running the Development Application
Bash

# Boot up Electron and Nuxt together in development mode
npm run dev


---

