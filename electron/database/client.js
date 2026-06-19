// electron/database/client.js
import 'dotenv/config';
import path from 'path';
import { fileURLToPath } from 'url';
import { PrismaClient } from '@prisma/client';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.resolve(__dirname, '../../dev.db');

// Set DATABASE_URL for Prisma Client
process.env.DATABASE_URL = `file:${dbPath}`;

const prisma = new PrismaClient();

export default prisma;