import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ApprovalProvider } from "./context/ApprovalContext";
import LandingPage from "./pages/public/LandingPage";
import LoginPage from "./pages/public/LoginPage";
import RegisterPage from "./pages/public/RegisterPage";
import DashboardPage from "./pages/app/DashboardPage";
import AiWorkspacePage from "./pages/app/AiWorkspacePage";
import ApprovalCenterPage from "./pages/app/ApprovalCenterPage";
import AssetPreviewPage from "./pages/app/AssetPreviewPage";
import BusinnessPlanPage from "./pages/app/BusinnessPlanPage";
import OpportunityResultsPage from "./pages/app/OpportunityResultsPage";
import SavedProjectPage from "./pages/app/SavedProjectPage";
import SkillProfilePage from "./pages/app/SkillProfilePage";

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
          <Route path="/login" element={<LoginPage />} />
          <Route path="/daftar" element={<RegisterPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/ai-workspace" element={<AiWorkspacePage />} />
          <Route path="/approval-center" element={<ApprovalCenterPage />} />
          <Route path="/asset-preview" element={<AssetPreviewPage />} />
          <Route path="/business-plan" element={<BusinnessPlanPage />} />
          <Route path="/opportunities" element={<OpportunityResultsPage />} />
          <Route path="/saved-projects" element={<SavedProjectPage />} />
          <Route path="/skill-profile" element={<SkillProfilePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ApprovalProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
