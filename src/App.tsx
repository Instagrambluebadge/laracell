/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useLaracell } from './hooks/useLaracell';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { WorkspaceShell } from './components/layout/WorkspaceShell';
import { DepositModal } from './components/wallet/DepositModal';

// Public SaaS Website Pages
import { HomePage } from './pages/public/HomePage';
import { PricingPage } from './pages/public/PricingPage';
import { HowItWorksPage } from './pages/public/HowItWorksPage';
import { ServicesPage } from './pages/public/ServicesPage';
import { ApiPage } from './pages/public/ApiPage';
import { FaqPage } from './pages/public/FaqPage';
import { ContactPage } from './pages/public/ContactPage';
import { LegalPage } from './pages/public/LegalPages';
import { AuthPages } from './pages/auth/AuthPages';

// SaaS Workspace Pages
import { UserDashboardPage } from './pages/dashboard/UserDashboardPage';
import { NumbersMarketplacePage } from './pages/dashboard/NumbersMarketplacePage';
import { SmsInboxPage } from './pages/dashboard/SmsInboxPage';
import { OrdersPage } from './pages/dashboard/OrdersPage';
import { WalletPage } from './pages/dashboard/WalletPage';
import { ReferralPage } from './pages/dashboard/ReferralPage';
import { ProfilePage } from './pages/dashboard/ProfilePage';
import { SupportPage } from './pages/dashboard/SupportPage';

// Admin Console Pages
import { AdminLayout } from './pages/admin/AdminLayout';
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminTransactionsPage } from './pages/admin/AdminTransactionsPage';
import { AdminNumbersPage } from './pages/admin/AdminNumbersPage';
import { AdminCountriesPage } from './pages/admin/AdminCountriesPage';
import { AdminServicesPage } from './pages/admin/AdminServicesPage';
import { AdminProvidersPage } from './pages/admin/AdminProvidersPage';
import { AdminAuditLogsPage } from './pages/admin/AdminAuditLogsPage';
import { AdminSupportPage } from './pages/admin/AdminSupportPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';
import { AdminSecurityPage } from './pages/admin/AdminSecurityPage';

export default function App() {
  const { currentUser } = useLaracell();
  const [currentRoute, setCurrentRoute] = useState<string>('/');
  const [depositModalOpen, setDepositModalOpen] = useState(false);

  // Sync hash routing with state
  useEffect(() => {
    const handleHashChange = () => {
      const rawHash = window.location.hash.replace('#', '') || '/';
      const cleanPath = rawHash.split('?')[0] || '/';
      setCurrentRoute(cleanPath);
      window.scrollTo(0, 0);
    };

    if (window.location.hash) {
      handleHashChange();
    }

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigateTo = (route: string) => {
    window.location.hash = route;
    setCurrentRoute(route);
    window.scrollTo(0, 0);
  };

  // Protected workspace routes
  const isProtectedUserRoute = [
    '/dashboard',
    '/orders',
    '/sms',
    '/wallet',
    '/referrals',
    '/profile',
    '/support',
  ].some(r => currentRoute.startsWith(r));

  const isAdminRoute = currentRoute.startsWith('/admin');

  // Decide whether to render inside the desktop SaaS WorkspaceShell or public Marketing Website layout
  const useWorkspaceShell =
    Boolean(currentUser) &&
    (isProtectedUserRoute || isAdminRoute || currentRoute === '/numbers');

  const renderPageContent = () => {
    if (isProtectedUserRoute && !currentUser) {
      return <AuthPages mode="login" onNavigate={navigateTo} />;
    }

    // Public marketing website pages
    if (currentRoute === '/') {
      return <HomePage onNavigate={navigateTo} onOpenDeposit={() => setDepositModalOpen(true)} />;
    }
    if (currentRoute === '/pricing') {
      return <PricingPage onNavigate={navigateTo} />;
    }
    if (currentRoute === '/how-it-works') {
      return <HowItWorksPage onNavigate={navigateTo} />;
    }
    if (currentRoute === '/services') {
      return <ServicesPage onNavigate={navigateTo} />;
    }
    if (currentRoute === '/api') {
      return <ApiPage onNavigate={navigateTo} />;
    }
    if (currentRoute === '/faq') {
      return <FaqPage onNavigate={navigateTo} />;
    }
    if (currentRoute === '/contact') {
      return <ContactPage onNavigate={navigateTo} />;
    }
    if (currentRoute === '/login') {
      return <AuthPages mode="login" onNavigate={navigateTo} />;
    }
    if (currentRoute === '/register') {
      return <AuthPages mode="register" onNavigate={navigateTo} />;
    }
    if (currentRoute === '/forgot-password') {
      return <AuthPages mode="forgot-password" onNavigate={navigateTo} />;
    }
    if (currentRoute === '/reset-password') {
      return <AuthPages mode="reset-password" onNavigate={navigateTo} />;
    }
    if (currentRoute === '/verify-email') {
      return <AuthPages mode="verify-email" onNavigate={navigateTo} />;
    }
    if (currentRoute === '/terms') {
      return <LegalPage pageType="terms" onNavigate={navigateTo} />;
    }
    if (currentRoute === '/privacy') {
      return <LegalPage pageType="privacy" onNavigate={navigateTo} />;
    }
    if (currentRoute === '/refund-policy') {
      return <LegalPage pageType="refund-policy" onNavigate={navigateTo} />;
    }
    if (currentRoute === '/acceptable-use') {
      return <LegalPage pageType="acceptable-use" onNavigate={navigateTo} />;
    }

    // Numbers Marketplace (public browsing or inside workspace)
    if (currentRoute === '/numbers') {
      return (
        <NumbersMarketplacePage
          onNavigate={navigateTo}
          onOpenDeposit={() => setDepositModalOpen(true)}
        />
      );
    }

    // Authenticated SaaS workspace routes
    if (currentRoute === '/dashboard') {
      return (
        <UserDashboardPage
          onNavigate={navigateTo}
          onOpenDeposit={() => setDepositModalOpen(true)}
        />
      );
    }
    if (currentRoute === '/sms') {
      return <SmsInboxPage onNavigate={navigateTo} />;
    }
    if (currentRoute === '/orders') {
      return <OrdersPage onNavigate={navigateTo} />;
    }
    if (currentRoute === '/wallet') {
      return <WalletPage onOpenDeposit={() => setDepositModalOpen(true)} />;
    }
    if (currentRoute === '/referrals') {
      return <ReferralPage />;
    }
    if (currentRoute === '/profile') {
      return <ProfilePage onNavigate={navigateTo} />;
    }
    if (currentRoute === '/support') {
      return <SupportPage />;
    }

    // Admin Console routes
    if (isAdminRoute) {
      let adminComponent = <AdminOverviewPage onNavigate={navigateTo} />;
      if (currentRoute === '/admin/users') adminComponent = <AdminUsersPage />;
      if (currentRoute === '/admin/transactions') adminComponent = <AdminTransactionsPage initialTab="deposits" />;
      if (currentRoute === '/admin/gateways') adminComponent = <AdminTransactionsPage initialTab="gateways" />;
      if (currentRoute === '/admin/numbers') adminComponent = <AdminNumbersPage />;
      if (currentRoute === '/admin/countries') adminComponent = <AdminCountriesPage />;
      if (currentRoute === '/admin/services') adminComponent = <AdminServicesPage />;
      if (currentRoute === '/admin/providers') adminComponent = <AdminProvidersPage />;
      if (currentRoute === '/admin/audit-logs') adminComponent = <AdminAuditLogsPage />;
      if (currentRoute === '/admin/security') adminComponent = <AdminSecurityPage />;
      if (currentRoute === '/admin/support') adminComponent = <AdminSupportPage />;
      if (currentRoute === '/admin/settings') adminComponent = <AdminSettingsPage />;

      return (
        <AdminLayout currentRoute={currentRoute} onNavigate={navigateTo}>
          {adminComponent}
        </AdminLayout>
      );
    }

    return <HomePage onNavigate={navigateTo} onOpenDeposit={() => setDepositModalOpen(true)} />;
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#090d16] text-slate-900 dark:text-slate-100 antialiased selection:bg-sky-600 selection:text-white">
      {useWorkspaceShell ? (
        <WorkspaceShell
          currentRoute={currentRoute}
          onNavigate={navigateTo}
          onOpenDepositModal={() => setDepositModalOpen(true)}
        >
          {renderPageContent()}
        </WorkspaceShell>
      ) : (
        <div className="min-h-screen flex flex-col">
          <Navbar
            currentRoute={currentRoute}
            onNavigate={navigateTo}
            onOpenDepositModal={() => setDepositModalOpen(true)}
          />
          <main className="flex-1">{renderPageContent()}</main>
          <Footer onNavigate={navigateTo} />
        </div>
      )}

      <DepositModal
        isOpen={depositModalOpen}
        onClose={() => setDepositModalOpen(false)}
        onSuccessNavigate={navigateTo}
      />
    </div>
  );
}
