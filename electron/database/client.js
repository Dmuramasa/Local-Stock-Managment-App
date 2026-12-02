// electron/database/client.js
import 'dotenv/config';
import path from 'path';
import { fileURLToPath } from 'url';
import { app } from 'electron';
import { createRequire } from 'module';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 1. Check environment
const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

// 2. Set up the correct database path
let dbPath;
if (isDev) {
  dbPath = path.resolve(__dirname, '../../dev.db');
} else {
  dbPath = path.join(app.getPath('userData'), 'database.db');
}

const computedUrl = `file:${dbPath}`;
process.env.DATABASE_URL = computedUrl;

// 3. THE ULTIMATE FIX: Hide the import from Vite's compiler string analysis
let PrismaClient;

if (isDev) {
  // We obfuscate the module name with a variable so Vite doesn't try to bundle it
  const moduleName = '@prisma/client';
  const pkg = await import(moduleName);
  PrismaClient = pkg.PrismaClient;
} else {
  // In production, force a pure Node CommonJS require directly from the uncompressed extraResources
  const prodRequire = createRequire(import.meta.url);
  
  // Point straight to the uncompressed node_modules folder outside the ASAR
  const prodPrismaPath = path.join(
    process.resourcesPath, 
    'node_modules', 
    '@prisma', 
    'client', 
    'default.js'
  );
  
  const pkg = prodRequire(prodPrismaPath);
  PrismaClient = pkg.PrismaClient;
}

// 4. Instantiate the client safely
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: computedUrl
    }
  }
});

export default prisma;