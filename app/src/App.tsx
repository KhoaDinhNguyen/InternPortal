import { Navigate, Route, Routes } from "react-router";
import { HOURS_ROLES } from "./features/login/utils";
import DashboardPage from "./pages/Dashboard";
import HoursPage from "./pages/Hours";
import LoginPage from "./pages/Login";
import MessagesPage from "./pages/Messages";
import OrganizationPage from "./pages/Organization";
import SchedulePage from "./pages/Schedule";
import TicketsPage from "./pages/Tickets";
import InternConfigPage from "./pages/InternConfig";
import OrgConfigPage from "./pages/OrgConfig";
import PriorityTasksPage from "./pages/PriorityTasks";
import FormsConfigPage from "./pages/FormsConfig";
import FormFillPage from "./pages/FormFill";
import FormPreviewPage from "./pages/FormPreview";
import FormsAssignPage from "./pages/FormsAssign";
import MyFormsPage from "./pages/MyForms";
import EventsPage from "./pages/Events";
import EventDetailsPage from "./pages/EventDetails";
import WelcomePage from "./pages/Welcome";
import ForgotPasswordPage from "./pages/ForgotPassword";
import ResetPasswordPage from "./pages/ResetPassword";
import ProtectedRoute from "@components/ProtectedRoute";
import ToastProvider from "@components/toast/ToastProvider";
import PortalLayout from "./layouts/PortalLayout";
import AuthProvider from "./features/login/AuthProvider";
import AdminPage from "./features/admin/AdminPage";
import ProfilePage from "./features/profile/ProfilePage";
import HistoryPage from "./features/requests/HistoryPage";

function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          {/* Password reset by email: public, like sign-in */}
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          <Route element={<ProtectedRoute />}>
            {/* First-login setup for interns and NorthStar (no sidebar) */}
            <Route path="/welcome" element={<WelcomePage />} />

            {/* Pages with the sidebar */}
            <Route element={<PortalLayout />}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/messages" element={<MessagesPage />} />
              {/* Only interns, Intern Leaders and NorthStar log hours */}
              <Route element={<ProtectedRoute allow={HOURS_ROLES} />}>
                <Route path="/hours" element={<HoursPage />} />
              </Route>
              {/* Every role: team availability, events / meetings, and their own availability */}
              <Route path="/schedule" element={<SchedulePage />} />
              <Route path="/availability" element={<Navigate to="/schedule?tab=availability" replace />} />
              <Route path="/organization" element={<OrganizationPage />} />
              {/* Company-wide events: everyone reads them, admins create, edit and end them */}
              <Route path="/events" element={<EventsPage />} />
              <Route path="/events/:eventId" element={<EventDetailsPage />} />
              <Route path="/tickets" element={<TicketsPage />} />

              {/* Admin-only pages that keep the sidebar */}
              <Route element={<ProtectedRoute allow={["admin"]} />}>
                <Route path="/priority-tasks" element={<PriorityTasksPage />} />
                <Route path="/org-config" element={<OrgConfigPage />} />
                <Route path="/forms-config" element={<FormsConfigPage />} />
                <Route path="/forms-assign" element={<FormsAssignPage />} />
                <Route path="/forms/preview/:formId" element={<FormPreviewPage />} />
                <Route path="/hours-config" element={<InternConfigPage />} />
                {/* Old addresses, from when the page was Intern / NorthStar Configuration */}
                <Route path="/northstar-config" element={<Navigate to="/hours-config" replace />} />
                <Route path="/intern-config" element={<Navigate to="/hours-config" replace />} />
              </Route>
              <Route path="/history" element={<HistoryPage />} />
              {/* Award forms sent to the user (admins send them from Assign Forms instead) */}
              <Route element={<ProtectedRoute allow={["intern", "intern_leader", "northstar"]} />}>
                <Route path="/forms" element={<MyFormsPage />} />
              </Route>
              {/* A sent award form: the user it was sent to fills it in; admins get a preview */}
              <Route path="/forms/:assignmentId" element={<FormFillPage />} />
              <Route path="/profile" element={<ProfilePage />} />
            </Route>
          </Route>

          <Route element={<ProtectedRoute allow={["admin"]} />}>
            <Route element={<PortalLayout />}>
              <Route path="/admin" element={<AdminPage />} />
            </Route>
          </Route>
        </Routes>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
