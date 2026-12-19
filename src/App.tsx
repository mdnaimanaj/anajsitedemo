import { BrowserRouter, Route, Routes, Navigate } from 'react-router-dom';
import { SiteProvider } from './context/SiteContext.tsx';
import { CartProvider } from './context/CartContext.tsx';
import { Layout } from './components/Layout.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { GroceryPage } from './pages/GroceryPage.tsx';
import { WholesalePage } from './pages/WholesalePage.tsx';
import { CheckoutPage } from './pages/CheckoutPage.tsx';
import { AboutPage } from './pages/AboutPage.tsx';
import { ContactPage } from './pages/ContactPage.tsx';
import { TermsPage } from './pages/TermsPage.tsx';
import { WorkWithUsPage } from './pages/WorkWithUsPage.tsx';
import { CareerApplyPage } from './pages/CareerApplyPage.tsx';
import { InvestApplyPage } from './pages/InvestApplyPage.tsx';
import { WholesalePartnerApplyPage } from './pages/WholesalePartnerApplyPage.tsx';
import { AdminPage } from './pages/AdminPage.tsx';

export default function App() {
  return (
    <BrowserRouter>
      <SiteProvider>
        <CartProvider>
          <Layout>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/grocery" element={<GroceryPage />} />
              <Route path="/grocery/checkout" element={<CheckoutPage businessType="grocery" />} />
              <Route path="/wholesale" element={<WholesalePage />} />
              <Route path="/wholesale/checkout" element={<CheckoutPage businessType="wholesale" />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="/work-with-us" element={<WorkWithUsPage />} />
              <Route path="/work-with-us/career" element={<CareerApplyPage />} />
              <Route path="/work-with-us/invest" element={<InvestApplyPage />} />
              <Route path="/work-with-us/wholesale-partner" element={<WholesalePartnerApplyPage />} />
              <Route path="/admin" element={<AdminPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        </CartProvider>
      </SiteProvider>
    </BrowserRouter>
  );
}
