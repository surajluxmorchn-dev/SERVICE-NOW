export const routeLoaders = {
  signIn: () => import("../Components/Auth/SignIn/SignIn"),
  signUp: () => import("../Components/Auth/SignUp/SignUp"),
  forgotPass: () => import("../Components/Auth/ForgotPass/ForgotPass"),
  otp: () => import("../Components/Auth/OTP/OTP"),
  adminDashboard: () => import("../Components/SideBar/SubSideBar/AdminDasboard/Admindashboard"),
  adminAccountAccess: () => import("../Components/SideBar/SubSideBar/AdminDasboard/AdminAccountAccess"),
  accessRequest: () => import("../Components/SideBar/SubSideBar/AccessRequest/AccessRequest"),
  managementDashboard: () => import("../Components/SideBar/SubSideBar/ManagementDashboard/Managementdashboard"),
  employeeDashboard: () => import("../Components/SideBar/SubSideBar/EmployeeDashboard/Employeedashboard"),
  ticket: () => import("../Components/SideBar/SubSideBar/Ticket/Ticket"),
  allArticles: () => import("../Components/SideBar/SubSideBar/AllArticles/AllArticles"),
  categories: () => import("../Components/SideBar/SubSideBar/Categories/Categories"),
  report: () => import("../Components/SideBar/SubSideBar/Reports/ReportPage"),
  settings: () => import("../Components/NavBar/Settings/Settings"),
  profile: () => import("../Components/NavBar/Profile/Profile")
};

const preloadedLoaders = new Set();

function getRouteLoader(pathname) {
  if (pathname === "/sign-in") return routeLoaders.signIn;
  if (pathname.startsWith("/sign-up")) return routeLoaders.signUp;
  if (pathname === "/forgot-password") return routeLoaders.forgotPass;
  if (pathname === "/otp") return routeLoaders.otp;
  if (pathname === "/admin/accounts") return routeLoaders.adminAccountAccess;
  if (pathname === "/management-access") return routeLoaders.accessRequest;
  if (pathname === "/admin") return routeLoaders.adminDashboard;
  if (pathname === "/management") return routeLoaders.managementDashboard;
  if (pathname === "/employee") return routeLoaders.employeeDashboard;
  if (pathname.startsWith("/tickets") || pathname.startsWith("/my-tickets")) {
    return routeLoaders.ticket;
  }
  if (pathname === "/knowledge/categories") return routeLoaders.categories;
  if (pathname === "/knowledge") return routeLoaders.allArticles;
  if (pathname.startsWith("/reports")) return routeLoaders.report;
  if (pathname === "/settings") return routeLoaders.settings;
  if (pathname === "/profile") return routeLoaders.profile;
  return null;
}

export function preloadRoute(destination) {
  const pathname = typeof destination === "string"
    ? destination.split(/[?#]/, 1)[0]
    : "";
  const load = getRouteLoader(pathname);
  if (!load || preloadedLoaders.has(load)) return;

  preloadedLoaders.add(load);
  load().catch((error) => {
    preloadedLoaders.delete(load);
    console.error(`Could not preload route ${pathname}.`, error);
  });
}
