import { lazy, Suspense, useEffect } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import Loader from "./components/Loader";
import MobileBottomNav from "./components/MobileBottomNav";
import Toast from "./components/Toast";
import brand from "./config/brand.json";

const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const Booking = lazy(() => import("./pages/Booking"));
const EventDetails = lazy(() => import("./pages/EventDetails"));
const Events = lazy(() => import("./pages/Events"));
const Home = lazy(() => import("./pages/Home"));
const Login = lazy(() => import("./pages/Login"));
const MyBookings = lazy(() => import("./pages/MyBookings"));
const NotFound = lazy(() => import("./pages/NotFound"));
const OAuthSuccess = lazy(() => import("./pages/OAuthSuccess"));
const OrganizerDashboard = lazy(() => import("./pages/OrganizerDashboard"));
const Signup = lazy(() => import("./pages/Signup"));

const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
  }, [pathname]);
  return null;
};

const App = () => {
  const location = useLocation();

  return <>
    <ScrollToTop />
    <Navbar />
    <main className="app-main">
      <div className="page-transition" key={location.pathname}>
        <Suspense fallback={<Loader fullPage label={`Getting ${brand.BRAND_NAME} ready…`} />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/events" element={<Events />} />
            <Route path="/events/:id" element={<EventDetails />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/oauth-success" element={<OAuthSuccess />} />
            <Route path="/booking/success" element={<ProtectedRoute><Booking /></ProtectedRoute>} />
            <Route path="/booking/:id" element={<ProtectedRoute><Booking /></ProtectedRoute>} />
            <Route path="/my-bookings" element={<ProtectedRoute><MyBookings /></ProtectedRoute>} />
            <Route path="/organizer" element={<ProtectedRoute roles={["organizer", "admin"]}><OrganizerDashboard /></ProtectedRoute>} />
            <Route path="/admin" element={<ProtectedRoute roles={["admin"]}><AdminDashboard /></ProtectedRoute>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </div>
    </main>
    <Footer />
    <MobileBottomNav />
    <Toast />
  </>
};

export default App;
