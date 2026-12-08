
import { lazy, Suspense } from "react";
import {
  BrowserRouter,
  Navigate,
  useLocation,
  useRoutes,
} from "react-router-dom";

import DashboardLayout from "./Components/SideBar/MainSideBar/Dashboard/DashboardLayout";
import { useProfile } from "./hooks/useProfile";
import { canViewManagementReports } from "./utils/reportAccess";
import { getAuthToken } from "./api/session";
import { routeLoaders } from "./utils/routePreloader";

import "./Styles/global.css";

const SignIn = lazy(routeLoaders.signIn);
const ForgotPass = lazy(routeLoaders.forgotPass);
const OTP = lazy(routeLoaders.otp);
const SignUp = lazy(routeLoaders.signUp);
const AdminDashboard = lazy(routeLoaders.adminDashboard);
const AdminAccountAccess = lazy(routeLoaders.adminAccountAccess);
const AccessRequest = lazy(routeLoaders.accessRequest);
const ManagementDashboard = lazy(routeLoaders.managementDashboard);
const EmployeeDashboard = lazy(routeLoaders.employeeDashboard);
const Ticket = lazy(routeLoaders.ticket);
const AllArticles = lazy(routeLoaders.allArticles);
const Categories = lazy(routeLoaders.categories);
const ReportPage = lazy(routeLoaders.report);
const SettingsPage = lazy(routeLoaders.settings);
const ProfilePage = lazy(routeLoaders.profile);

function AppRoutes() {
  const location = useLocation();
  const profile = useProfile();
  const isAuthenticated = Boolean(getAuthToken());
  const homePath = {
    Admin: "/admin",
    Management: "/management",
    Employee: "/employee"
  }[profile.role] || "/employee";
  const reportsAllowed = canViewManagementReports(profile.role);
  const authPaths = new Set(["/sign-in", "/sign-up", "/forgot-password", "/otp"]);
  const route = useRoutes([
    { path: "/sign-in", element: <SignIn /> },
    { path: "/sign-up", element: <Navigate to="/sign-up/employee" replace /> },
    { path: "/sign-up/:role", element: <SignUp /> },
    { path: "/forgot-password", element: <ForgotPass /> },
    { path: "/otp", element: <OTP /> },
    {
      path: "/",
      element: <Navigate to={homePath} replace />,
    },
    {
      path: "/admin",
      element: profile.role === "Admin" ? <AdminDashboard /> : <Navigate to={homePath} replace />
    },
    {
      path: "/admin/accounts",
      element: profile.role === "Admin" ? <AdminAccountAccess /> : <Navigate to={homePath} replace />
    },
    {
      path: "/management-access",
      element: profile.role === "Employee" ? <AccessRequest /> : <Navigate to={homePath} replace />
    },
    {
      path: "/tickets",
      element: profile.role !== "Employee" ? <Ticket /> : <Navigate to="/my-tickets" replace />
    },
    {
      path: "/tickets/:filter",
      element: profile.role === "Employee"
        ? <Navigate to="/my-tickets" replace />
        : profile.role === "Admin" && location.pathname.endsWith("/assigned")
          ? <Navigate to="/admin" replace />
          : profile.role === "Management"
            ? <Ticket />
            : <Navigate to={homePath} replace />
    },
    {
      path: "/my-tickets",
      element: profile.role === "Employee" ? <Ticket /> : <Navigate to={homePath} replace />
    },
    {
      path: "/my-tickets/:filter",
      element: profile.role === "Employee" ? <Ticket /> : <Navigate to={homePath} replace />
    },
    {
      path: "/management",
      element: profile.role === "Management" ? <ManagementDashboard /> : <Navigate to={homePath} replace />
    },
    {
      path: "/employee",
      element: profile.role === "Employee" ? <EmployeeDashboard /> : <Navigate to={homePath} replace />
    },
    { path: "/knowledge", element: <AllArticles /> },
    { path: "/knowledge/categories", element: <Categories /> },
    {
      path: "/reports",
      element: reportsAllowed
        ? <ReportPage page="overview" />
        : <Navigate to="/employee" replace />
    },
    {
      path: "/reports/tickets",
      element: reportsAllowed
        ? <ReportPage page="tickets" />
        : <Navigate to="/employee" replace />
    },
    {
      path: "/reports/team",
      element: reportsAllowed
        ? <ReportPage page="team" />
        : <Navigate to="/employee" replace />
    },
    { path: "/settings", element: <SettingsPage /> },
    { path: "/profile", element: <ProfilePage /> },
    { path: "*", element: <Navigate to={homePath} replace /> },
  ]);

  const page = (
    <Suspense fallback={<div className="route-loading" role="status">Loading page...</div>}>
      {route}
    </Suspense>
  );

  if (authPaths.has(location.pathname) || location.pathname.startsWith("/sign-up/")) {
    return page;
  }
  if (!isAuthenticated) {
    return <Navigate to="/sign-in" state={{ from: location }} replace />;
  }
  return <DashboardLayout>{page}</DashboardLayout>;
}

function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

export default App;
