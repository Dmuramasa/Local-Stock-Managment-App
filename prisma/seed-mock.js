import { resolve } from 'node:path';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const databaseUrl =
  process.env.MOCK_DATABASE_URL || `file:${resolve(process.cwd(), 'dev.db')}`;
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: databaseUrl,
    },
  },
});

const categoryData = [
  { name: 'Mock: Floral', color: '#ec4899' },
  { name: 'Mock: Woody', color: '#a16207' },
  { name: 'Mock: Fresh', color: '#06b6d4' },
  { name: 'Mock: Oriental', color: '#8b5cf6' },
  { name: 'Mock: Citrus', color: '#f59e0b' },
];

const productData = [
  {
    name: 'Mock: Rose Velvet',
    costPerMl: 45,
    priceMultiplier: 2,
    stockMl: 1200,
    categories: ['Mock: Floral', 'Mock: Oriental'],
  },
  {
    name: 'Mock: Oud Noir',
    costPerMl: 80,
    priceMultiplier: 3,
    stockMl: 800,
    categories: ['Mock: Woody', 'Mock: Oriental'],
  },
  {
    name: 'Mock: Citrus Bloom',
    costPerMl: 35,
    priceMultiplier: 1,
    stockMl: 950,
    categories: ['Mock: Citrus', 'Mock: Fresh'],
  },
  {
    name: 'Mock: Azure Sea',
    costPerMl: 40,
    priceMultiplier: 2,
    stockMl: 650,
    categories: ['Mock: Fresh'],
  },
  {
    name: 'Mock: Vanilla Musk',
    costPerMl: 55,
    priceMultiplier: 2,
    stockMl: 500,
    categories: ['Mock: Oriental'],
  },
  {
    name: 'Mock: Cedar Trail',
    costPerMl: 48,
    priceMultiplier: 2,
    stockMl: 420,
    categories: ['Mock: Woody'],
  },
  {
    name: 'Mock: Jasmine Veil',
    costPerMl: 42,
    priceMultiplier: 1,
    stockMl: 70,
    categories: ['Mock: Floral'],
  },
  {
    name: 'Mock: Bergamot',
    costPerMl: 30,
    priceMultiplier: 1,
    stockMl: 35,
    categories: ['Mock: Citrus'],
  },
];

const bottleData = [
  {
    name: 'Mock: Classic Glass 30ml',
    capacityMl: 30,
    oilPercentage: 30,
    bottleCost: 70,
    baseRetailPrice: 700,
    stock: 40,
  },
  {
    name: 'Mock: Amber Bottle 50ml',
    capacityMl: 50,
    oilPercentage: 25,
    bottleCost: 100,
    baseRetailPrice: 1100,
    stock: 25,
  },
  {
    name: 'Mock: Crystal Bottle 100ml',
    capacityMl: 100,
    oilPercentage: 20,
    bottleCost: 180,
    baseRetailPrice: 2100,
    stock: 3,
  },
  {
    name: 'Mock: Travel Spray 10ml',
    capacityMl: 10,
    oilPercentage: 30,
    bottleCost: 45,
    baseRetailPrice: 350,
    stock: 60,
  },
  {
    name: 'Mock: Luxury Atomizer 50ml',
    capacityMl: 50,
    oilPercentage: 35,
    bottleCost: 240,
    baseRetailPrice: 1800,
    stock: 8,
  },
];

const saleData = [
  {
    lines: [
      {
        product: 'Mock: Rose Velvet',
        bottle: 'Mock: Classic Glass 30ml',
        quantity: 2,
        price: 1400,
        cost: 420,
      },
      {
        product: 'Mock: Oud Noir',
        bottle: 'Mock: Amber Bottle 50ml',
        quantity: 1,
        price: 3300,
        cost: 580,
      },
    ],
  },
  {
    lines: [
      {
        product: 'Mock: Citrus Bloom',
        bottle: 'Mock: Travel Spray 10ml',
        quantity: 3,
        price: 350,
        cost: 180,
      },
      {
        product: 'Mock: Azure Sea',
        bottle: 'Mock: Classic Glass 30ml',
        quantity: 1,
        price: 1400,
        cost: 360,
      },
    ],
  },
  {
    lines: [
      {
        product: 'Mock: Vanilla Musk',
        bottle: 'Mock: Luxury Atomizer 50ml',
        quantity: 1,
        price: 3600,
        cost: 760,
      },
      {
        product: 'Mock: Cedar Trail',
        bottle: 'Mock: Amber Bottle 50ml',
        quantity: 2,
        price: 2200,
        cost: 600,
      },
    ],
  },
  {
    lines: [
      {
        product: 'Mock: Jasmine Veil',
        bottle: 'Mock: Crystal Bottle 100ml',
        quantity: 1,
        price: 2100,
        cost: 900,
      },
      {
        product: 'Mock: Bergamot',
        bottle: null,
        quantity: 2,
        price: 900,
        cost: 180,
      },
    ],
  },
];

async function findOrCreateByName(
  tx,
  model,
  item,
  updateRelationData = {},
  createRelationData = updateRelationData
) {
  const existing = await tx[model].findFirst({
    where: { name: item.name },
    select: { id: true },
  });

  if (existing) {
    return tx[model].update({
      where: { id: existing.id },
      data: { ...item, ...updateRelationData },
    });
  }

  return tx[model].create({
    data: { ...item, ...createRelationData },
  });
}

async function seedMockData() {
  const createdAtBase = new Date();
  createdAtBase.setUTCDate(1);
  createdAtBase.setUTCMonth(createdAtBase.getUTCMonth() - 1);

  await prisma.$transaction(async (tx) => {
    await tx.saleItem.deleteMany();
    await tx.notification.deleteMany();
    await tx.sale.deleteMany();
    await tx.product.deleteMany();
    await tx.bottle.deleteMany();
    await tx.category.deleteMany();
    await tx.setting.deleteMany();
    await tx.user.deleteMany();
    await tx.$executeRawUnsafe('DELETE FROM sqlite_sequence');

    await tx.setting.createMany({
      data: [
        { key: 'alcohol_price_per_liter', value: '1200' },
        { key: 'default_oil_percentage', value: '20' },
        { key: 'alcohol_stock_ml', value: '10000' },
      ],
    });

    await tx.user.create({
      data: {
        username: 'admin',
        password: await bcrypt.hash('admin123', 10),
      },
    });

    const categories = new Map();
    for (const category of categoryData) {
      const saved = await tx.category.upsert({
        where: { name: category.name },
        update: { color: category.color },
        create: category,
      });
      categories.set(saved.name, saved.id);
    }

    const products = new Map();
    for (const product of productData) {
      const { categories: productCategories, ...data } = product;
      const saved = await findOrCreateByName(
        tx,
        'product',
        data,
        {
          categories: {
            set: productCategories.map((name) => ({
              id: categories.get(name),
            })),
          },
        },
        {
          categories: {
            connect: productCategories.map((name) => ({
              id: categories.get(name),
            })),
          },
        }
      );
      products.set(saved.name, saved.id);
    }

    const bottles = new Map();
    for (const bottle of bottleData) {
      const saved = await findOrCreateByName(tx, 'bottle', bottle);
      bottles.set(saved.name, saved.id);
    }

    for (const [index, sale] of saleData.entries()) {
      const createdAt = new Date(createdAtBase);
      createdAt.setUTCDate(4 + index * 7);
      createdAt.setUTCHours(12, 0, 0, 0);

      const items = sale.lines.map((line) => ({
        productId: products.get(line.product),
        bottleId: line.bottle ? bottles.get(line.bottle) : null,
        quantitySold: line.quantity,
        priceAtSale: line.price,
        costAtSale: line.cost,
      }));
      const totalRevenue = sale.lines.reduce(
        (total, line) => total + line.price * line.quantity,
        0
      );
      const totalCost = sale.lines.reduce(
        (total, line) => total + line.cost * line.quantity,
        0
      );

      const saleSignature = sale.lines.map((line) => ({
        items: {
          some: {
            productId: products.get(line.product),
            bottleId: line.bottle ? bottles.get(line.bottle) : null,
            quantitySold: line.quantity,
            priceAtSale: line.price,
            costAtSale: line.cost,
          },
        },
      }));
      const existingSale = await tx.sale.findFirst({
        where: { totalRevenue, totalCost, AND: saleSignature },
        select: { id: true },
      });

      if (!existingSale) {
        await tx.sale.create({
          data: {
            createdAt,
            totalRevenue,
            totalCost,
            items: { create: items },
          },
        });
      }
    }

    for (const [index, product] of productData.entries()) {
      if (product.stockMl > 100) continue;

      const productId = products.get(product.name);
      const type = 'LOW_STOCK_PRODUCT';
      const message = `Low stock: ${product.name} (${product.stockMl} ml remaining)`;
      const notification = await tx.notification.findFirst({
        where: { type, productId, message },
        select: { id: true },
      });

      if (!notification) {
        await tx.notification.create({
          data: { type, message, productId, isRead: index % 2 === 0 },
        });
      }
    }

    for (const bottle of bottleData) {
      if (bottle.stock > 5) continue;

      const bottleId = bottles.get(bottle.name);
      const type = 'LOW_STOCK_BOTTLE';
      const message = `Low stock: ${bottle.name} (${bottle.stock} remaining)`;
      const notification = await tx.notification.findFirst({
        where: { type, bottleId, message },
        select: { id: true },
      });

      if (!notification) {
        await tx.notification.create({
          data: { type, message, bottleId, isRead: false },
        });
      }
    }
  });

  console.log(`Mock data is ready in ${databaseUrl}.`);
}

try {
  await seedMockData();
} catch (error) {
  console.error('Failed to generate mock data:', error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
