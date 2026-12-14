import { Route, Routes } from "react-router-dom";
import RequireAuth from "./components/auth/RequireAuth";
import Layout from "./components/layout/Layout";
import AboutPage from "./pages/AboutPage";
import AccountPage from "./pages/AccountPage";
import AdminPage from "./pages/AdminPage";
import AuthPage from "./pages/AuthPage";
import GuidePage from "./pages/GuidePage";
import HomePage from "./pages/HomePage";
import LabPage from "./pages/LabPage";
import NotFoundPage from "./pages/NotFoundPage";
import PlannerPage from "./pages/PlannerPage";
import TripsPage from "./pages/TripsPage";

export default function App() {
  return (
    <Routes>
      {/* sign-in and sign-up have their own full-screen layout */}
      <Route path="login" element={<AuthPage mode="login" />} />
      <Route path="register" element={<AuthPage mode="register" />} />
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="plan" element={<PlannerPage />} />
        <Route path="lab/*" element={<LabPage />} />
        <Route path="trips" element={<TripsPage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="account" element={<RequireAuth permission="profile"><AccountPage /></RequireAuth>} />
        <Route path="guide" element={<RequireAuth permission="places:edit"><GuidePage /></RequireAuth>} />
        <Route path="admin" element={<RequireAuth permission="users:manage"><AdminPage /></RequireAuth>} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
