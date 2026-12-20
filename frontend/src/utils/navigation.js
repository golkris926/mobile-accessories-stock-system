import {
  LayoutDashboard, Package, PlusSquare, Tags, Award, Boxes, ArrowDownToLine,
  ArrowUpFromLine, SlidersHorizontal, History, AlertTriangle, ShoppingCart,
  Truck, Users, Factory, Undo2, Receipt, BarChart3, Bell, UserCog, Settings,
} from 'lucide-react';

// Single source of truth for sidebar + routes
export const navItems = [
  { label: 'Dashboard', path: '/', icon: LayoutDashboard },
  { label: 'All Products', path: '/products', icon: Package },
  { label: 'Add Product', path: '/products/new', icon: PlusSquare },
  { label: 'Categories', path: '/categories', icon: Tags },
  { label: 'Brands', path: '/brands', icon: Award },
  { label: 'Stock Overview', path: '/stock', icon: Boxes },
  { label: 'Stock In', path: '/stock/in', icon: ArrowDownToLine },
  { label: 'Stock Out', path: '/stock/out', icon: ArrowUpFromLine },
  { label: 'Stock Adjustment', path: '/stock/adjustment', icon: SlidersHorizontal },
  { label: 'Movement History', path: '/stock/history', icon: History },
  { label: 'Low Stock Alerts', path: '/stock/alerts', icon: AlertTriangle },
  { label: 'Sales', path: '/sales', icon: ShoppingCart },
  { label: 'Purchases', path: '/purchases', icon: Truck },
  { label: 'Customers', path: '/customers', icon: Users },
  { label: 'Suppliers', path: '/suppliers', icon: Factory },
  { label: 'Returns', path: '/returns', icon: Undo2 },
  { label: 'Expenses', path: '/expenses', icon: Receipt },
  { label: 'Reports', path: '/reports', icon: BarChart3 },
  { label: 'Notifications', path: '/notifications', icon: Bell },
  { label: 'Users', path: '/users', icon: UserCog, adminOnly: true },
  { label: 'Settings', path: '/settings', icon: Settings, adminOnly: true },
];
