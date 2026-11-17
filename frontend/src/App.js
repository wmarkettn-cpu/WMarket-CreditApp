import "@/App.css";
import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import { ErrorBoundary } from "@/components/app/ErrorBoundary";
import { Layout } from "@/components/app/Layout";
import { PinLock } from "@/components/app/PinLock";
import { AuthProvider, useAuth } from "@/lib/auth";
import { queryClient } from "@/lib/queryClient";
import { ToastProvider } from "@/lib/toast";
import AdvanceFormPage from "@/pages/AdvanceForm";
import ChangePinPage from "@/pages/ChangePin";
import ClientDetailPage from "@/pages/ClientDetail";
import ClientFormPage from "@/pages/ClientForm";
import ClientsPage from "@/pages/Clients";
import CreditFormPage from "@/pages/CreditForm";
import HistoryPage from "@/pages/History";
import HomePage from "@/pages/Home";
import RemindersPage from "@/pages/Reminders";
import SettingsPage from "@/pages/Settings";

function Gate() {
  const { status } = useAuth();
  if (status !== "unlocked") return <PinLock />;
  return (
    <ErrorBoundary>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="clients" element={<ClientsPage />} />
          <Route path="clients/nouveau" element={<ClientFormPage />} />
          <Route path="clients/:id" element={<ClientDetailPage />} />
          <Route path="clients/:id/modifier" element={<ClientFormPage />} />
          <Route path="credit" element={<CreditFormPage />} />
          <Route path="avance" element={<AdvanceFormPage />} />
          <Route path="historique" element={<HistoryPage />} />
          <Route path="rappels" element={<RemindersPage />} />
          <Route path="parametres" element={<SettingsPage />} />
          <Route path="parametres/code-pin" element={<ChangePinPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </ErrorBoundary>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AuthProvider>
            <ToastProvider>
              <Gate />
            </ToastProvider>
          </AuthProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
