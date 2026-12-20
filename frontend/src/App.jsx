import { Routes, Route } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Profile from './pages/Profile';
import ComingSoon from './pages/ComingSoon';
import Products from './pages/Products';
import ProductForm from './pages/ProductForm';
import StockOverview from './pages/StockOverview';
import StockIn from './pages/StockIn';
import StockOut from './pages/StockOut';
import StockAdjustment from './pages/StockAdjustment';
import StockHistory from './pages/StockHistory';
import LowStockAlerts from './pages/LowStockAlerts';
import Notifications from './pages/Notifications';
import Purchases from './pages/Purchases';
import PurchaseForm from './pages/PurchaseForm';
import PurchaseDetail from './pages/PurchaseDetail';
import Sales from './pages/Sales';
import SaleForm from './pages/SaleForm';
import SaleDetail from './pages/SaleDetail';
import Returns from './pages/Returns';
import ReturnForm from './pages/ReturnForm';
import ReturnDetail from './pages/ReturnDetail';
import Expenses from './pages/Expenses';
import Categories from './pages/Categories';
import Brands from './pages/Brands';
import Suppliers from './pages/Suppliers';
import Customers from './pages/Customers';
import { navItems } from './utils/navigation';

// Pages built so far; everything else shows ComingSoon
const pages = {
  '/returns': <Returns />,
  '/expenses': <Expenses />,
  '/sales': <Sales />,
  '/purchases': <Purchases />,
  '/stock/alerts': <LowStockAlerts />,
  '/notifications': <Notifications />,
  '/stock': <StockOverview />,
  '/stock/in': <StockIn />,
  '/stock/out': <StockOut />,
  '/stock/adjustment': <StockAdjustment />,
  '/stock/history': <StockHistory />,
  '/products': <Products />,
  '/products/new': <ProductForm />,
  '/categories': <Categories />,
  '/brands': <Brands />,
  '/suppliers': <Suppliers />,
  '/customers': <Customers />,
};

const shared = navItems.filter((n) => n.path !== '/' && !n.adminOnly);
const adminOnly = navItems.filter((n) => n.adminOnly);

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="profile" element={<Profile />} />
          <Route path="products/:id/edit" element={<ProductForm />} />
          <Route path="returns/new" element={<ReturnForm />} />
          <Route path="returns/:id" element={<ReturnDetail />} />
          <Route path="sales/new" element={<SaleForm />} />
          <Route path="sales/:id" element={<SaleDetail />} />
          <Route path="purchases/new" element={<PurchaseForm />} />
          <Route path="purchases/:id" element={<PurchaseDetail />} />
          {shared.map((n) => <Route key={n.path} path={n.path} element={pages[n.path] || <ComingSoon />} />)}

          <Route element={<ProtectedRoute roles={['admin']} />}>
            {adminOnly.map((n) => <Route key={n.path} path={n.path} element={<ComingSoon />} />)}
          </Route>
        </Route>
      </Route>
    </Routes>
  );
}
