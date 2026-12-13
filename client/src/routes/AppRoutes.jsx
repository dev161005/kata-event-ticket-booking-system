import { Route, Routes } from "react-router-dom";
import AdminRoute from "../components/AdminRoute.jsx";
import ProtectedRoute from "../components/ProtectedRoute.jsx";
import AdminDashboardPage from "../pages/AdminDashboardPage.jsx";
import AdminEventFormPage from "../pages/AdminEventFormPage.jsx";
import BookingDetailsPage from "../pages/BookingDetailsPage.jsx";
import EventDetailsPage from "../pages/EventDetailsPage.jsx";
import EventsPage from "../pages/EventsPage.jsx";
import MainLayout from "../layouts/MainLayout.jsx";
import HomePage from "../pages/HomePage.jsx";
import LoginPage from "../pages/LoginPage.jsx";
import MyBookingsPage from "../pages/MyBookingsPage.jsx";
import NotFoundPage from "../pages/NotFoundPage.jsx";
import RegisterPage from "../pages/RegisterPage.jsx";
import AdminLayout from "../layouts/AdminLayout.jsx";
import ManageEventsPage from "../pages/ManageEventsPage.jsx";
import SeatManagementPage from "../pages/SeatManagementPage.jsx";
import CheckoutPage from "../pages/CheckoutPage.jsx";
import PaymentPage from "../pages/PaymentPage.jsx";
import AboutPage from "../pages/AboutPage.jsx";
import ContactPage from "../pages/ContactPage.jsx";
import AdminContactMessagesPage from "../pages/AdminContactMessagesPage.jsx";
import AdminUsersPage from "../pages/AdminUsersPage.jsx";
import AdminBookingsPage from "../pages/AdminBookingsPage.jsx";
import AdminTicketsPage from "../pages/AdminTicketsPage.jsx";
import MyTicketsPage from "../pages/MyTicketsPage.jsx";

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<HomePage />} />
        <Route path="events" element={<EventsPage />} />
        <Route path="events/:id" element={<EventDetailsPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="contact" element={<ContactPage />} />
        <Route element={<ProtectedRoute />}>
          <Route path="my-bookings" element={<MyBookingsPage />} />
          <Route path="bookings/:id" element={<BookingDetailsPage />} />
          <Route path="my-tickets/:bookingId/:ticketId" element={<MyTicketsPage />} />
          <Route path="my-tickets/:bookingId" element={<MyTicketsPage />} />
          <Route path="checkout/:eventId" element={<CheckoutPage />} />
          <Route path="payment/:paymentId" element={<PaymentPage />} />
          <Route path="payment/success/:paymentId" element={<PaymentPage />} />
          <Route path="payment/failed/:paymentId" element={<PaymentPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route element={<AdminRoute />}>
        <Route element={<AdminLayout />}>
          <Route path="admin" element={<AdminDashboardPage />} />
          <Route path="admin/events" element={<ManageEventsPage />} />
          <Route path="admin/events/new" element={<AdminEventFormPage />} />
          <Route path="admin/events/:id/edit" element={<AdminEventFormPage />} />
          <Route path="admin/seats" element={<SeatManagementPage />} />
          <Route path="admin/contact-messages" element={<AdminContactMessagesPage />} />
          <Route path="admin/users" element={<AdminUsersPage />} />
          <Route path="admin/bookings" element={<AdminBookingsPage />} />
          <Route path="admin/tickets" element={<AdminTicketsPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
