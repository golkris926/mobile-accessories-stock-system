import { createCrudController } from '../controllers/crudFactory.js';
import { buildCrudRouter } from './crudRouter.js';
import { simpleRules, partyRules } from '../validators/masterValidators.js';
import { Category, Brand, Supplier, Customer, Product, Purchase, Sale } from '../models/index.js';

export const categoryRoutes = buildCrudRouter({
  controller: createCrudController({
    Model: Category, entity: 'Category', fields: ['name', 'description'], searchFields: ['name', 'description'],
    usedBy: [{ Model: Product, field: 'category', label: 'product(s)' }],
  }),
  rules: simpleRules('Category'),
  writeRoles: ['admin'],
});

export const brandRoutes = buildCrudRouter({
  controller: createCrudController({
    Model: Brand, entity: 'Brand', fields: ['name', 'description'], searchFields: ['name', 'description'],
    usedBy: [{ Model: Product, field: 'brand', label: 'product(s)' }],
  }),
  rules: simpleRules('Brand'),
  writeRoles: ['admin'],
});

const partyFields = ['name', 'phone', 'email', 'address', 'gstin', 'notes'];
const partySearch = ['name', 'phone', 'email'];

export const supplierRoutes = buildCrudRouter({
  controller: createCrudController({
    Model: Supplier, entity: 'Supplier', fields: partyFields, searchFields: partySearch,
    usedBy: [
      { Model: Product, field: 'supplier', label: 'product(s)' },
      { Model: Purchase, field: 'supplier', label: 'purchase(s)' },
    ],
    history: { Model: Purchase, field: 'supplier', extraMatch: { status: { $ne: 'cancelled' } } },
  }),
  rules: partyRules('Supplier'),
  writeRoles: ['admin'],
  withHistory: true,
});

// Staff may add/edit customers at the counter
export const customerRoutes = buildCrudRouter({
  controller: createCrudController({
    Model: Customer, entity: 'Customer', fields: partyFields, searchFields: partySearch,
    usedBy: [{ Model: Sale, field: 'customer', label: 'sale(s)' }],
    history: { Model: Sale, field: 'customer', extraMatch: { status: { $ne: 'cancelled' } } },
  }),
  rules: partyRules('Customer'),
  writeRoles: ['admin', 'staff'],
  withHistory: true,
});
