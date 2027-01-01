import cors from 'cors';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { fileURLToPath } from 'node:url';
import { env } from './config/env.js';
import { errorHandler } from './middleware/error-handler.js';
import { healthRouter } from './routes/health.route.js';
import { authRouter } from './routes/auth.route.js';
import { accountRouter } from './routes/account.route.js';
import { publicStoresRouter, vendorRouter } from './routes/vendor.route.js';
import { adminRouter } from './routes/admin.route.js';
import { vendorProductsRouter } from './routes/vendor-products.route.js';
import { productsRouter } from './routes/products.route.js';
import { adminCategoriesRouter, categoriesRouter } from './routes/categories.route.js';
import { cartRouter } from './routes/cart.route.js';
import { adminOrdersRouter, ordersRouter, vendorOrdersRouter } from './routes/orders.route.js';
import { adminPaymentsRouter, customerPaymentsRouter, vendorPaymentsRouter } from './routes/payments.route.js';

export const app = express();

app.disable('x-powered-by');
app.use(helmet());
const corsOrigins = new Set(
  (env.CORS_ORIGINS ?? env.FRONTEND_ORIGIN)
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
);
app.use(cors({
  origin(origin, callback) {
    if (!origin || corsOrigins.has(origin)) {
      callback(null, true);
      return;
    }
    callback(new Error('CORS_ORIGIN_NOT_ALLOWED'));
  },
  credentials: true,
}));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use('/uploads', express.static(fileURLToPath(new URL('../uploads/', import.meta.url))));

app.use('/api/v1/health', healthRouter);
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/account', accountRouter);
app.use('/api/v1/vendor', vendorRouter);
app.use('/api/v1/stores', publicStoresRouter);
app.use('/api/v1/vendor/products', vendorProductsRouter);
app.use('/api/v1/admin', adminRouter);
app.use('/api/v1/admin/categories', adminCategoriesRouter);
app.use('/api/v1/products', productsRouter);
app.use('/api/v1/categories', categoriesRouter);
app.use('/api/v1/cart', cartRouter);
app.use('/api/v1/orders', customerPaymentsRouter);
app.use('/api/v1/orders', ordersRouter);
app.use('/api/v1/vendor/payments', vendorPaymentsRouter);
app.use('/api/v1/vendor/orders', vendorOrdersRouter);
app.use('/api/v1/admin/payments', adminPaymentsRouter);
app.use('/api/v1/admin/orders', adminOrdersRouter);

app.use((_req, res) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'The requested API resource was not found.',
    },
  });
});

app.use(errorHandler);
