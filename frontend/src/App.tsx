import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import GuestRoute from "./components/layout/GuestRoute";
import ProtectedRoute from "./components/layout/ProtectedRoute";
import { ApprovalProvider } from "./context/ApprovalContext";
import { AuthProvider } from "./context/AuthContext";
import AiWorkspacePage from "./pages/app/AiWorkspacePage";
import ApprovalCenterPage from "./pages/app/ApprovalCenterPage";
import AssetPreviewPage from "./pages/app/AssetPreviewPage";
import BusinnessPlanPage from "./pages/app/BusinessPlanPage";
import DashboardPage from "./pages/app/DashboardPage";
import OpportunityResultsPage from "./pages/app/OpportunityResultsPage";
import SavedProjectPage from "./pages/app/SavedProjectPage";
import SkillProfilePage from "./pages/app/SkillProfilePage";
import LandingPage from "./pages/public/LandingPage";
import LoginPage from "./pages/public/LoginPage";
import RegisterPage from "./pages/public/RegisterPage";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ApprovalProvider>
          <Routes>
            <Route
              path="/"
              element={
                <div className="grid-background">
                  <LandingPage />
                </div>
              }
            />
            <Route
              path="/login"
              element={
                <GuestRoute>
                  <LoginPage />
                </GuestRoute>
              }
            />
            <Route
              path="/daftar"
              element={
                <GuestRoute>
                  <RegisterPage />
                </GuestRoute>
              }
            />
            <Route
              path="/register"
              element={
                <GuestRoute>
                  <RegisterPage />
                </GuestRoute>
              }
            />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/ai-workspace"
              element={
                <ProtectedRoute>
                  <AiWorkspacePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/approval-center"
              element={
                <ProtectedRoute>
                  <ApprovalCenterPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/asset-preview"
              element={
                <ProtectedRoute>
                  <AssetPreviewPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/business-plan"
              element={
                <ProtectedRoute>
                  <BusinnessPlanPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/opportunities"
              element={
                <ProtectedRoute>
                  <OpportunityResultsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/saved-projects"
              element={
                <ProtectedRoute>
                  <SavedProjectPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/skill-profile"
              element={
                <ProtectedRoute>
                  <SkillProfilePage />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ApprovalProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}