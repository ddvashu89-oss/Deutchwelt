import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './context/AuthContext.js';
import { LanguageProvider } from './context/LanguageContext.js';

// Layouts
import { PublicLayout } from './layouts/PublicLayout.js';
import { DashboardLayout } from './layouts/DashboardLayout.js';
import { ErrorBoundary } from './components/ui/ErrorBoundary.js';
import { JourneyLoadingScreen } from './components/ui/JourneyLoadingScreen.js';
import { GlobalLoadingIndicator } from './components/ui/GlobalLoadingIndicator.js';

// Public Pages
import { HomePage } from './pages/public/HomePage.js';
import { CoursesPage } from './pages/public/CoursesPage.js';
import { CourseDetailPage } from './pages/public/CourseDetailPage.js';
import { AboutPage } from './pages/public/AboutPage.js';
import { ContactPage } from './pages/public/ContactPage.js';
import { FAQPage } from './pages/public/FAQPage.js';
import { PrivacyPolicyPage, TermsOfServicePage, CookieNoticePage } from './pages/public/LegalPages.js';

// Auth Pages
import { LoginPage } from './pages/auth/LoginPage.js';
import { RegisterPage } from './pages/auth/RegisterPage.js';
import { ForgotPasswordPage, ResetPasswordPage } from './pages/auth/ForgotPasswordPage.js';

// Student Pages
import { StudentDashboard } from './pages/student/StudentDashboard.js';
import { LessonPlayerPage } from './pages/student/LessonPlayerPage.js';
import { VocabularyTrainerPage } from './pages/student/VocabularyTrainerPage.js';
import { SpeakingLabPage } from './pages/student/SpeakingLabPage.js';
import { AssignmentsPage } from './pages/student/AssignmentsPage.js';
import { StudentExamsPage } from './pages/student/StudentExamsPage.js';
import { StudentProfilePage } from './pages/student/StudentProfilePage.js';
import { StudentMaterialsPage } from './pages/student/StudentMaterialsPage.js';
import { StudentCoursesPage } from './pages/student/StudentCoursesPage.js';
import { StudentSchedulePage } from './pages/student/StudentSchedulePage.js';
import { PlacementTestPage } from './pages/student/PlacementTestPage.js';
import { StudentProgressPage } from './pages/student/StudentProgressPage.js';
import { AiTutorPage } from './pages/student/AiTutorPage.js';
import { CommunityPage } from './pages/community/CommunityPage.js';

// Teacher Pages
import { TeacherDashboard } from './pages/teacher/TeacherDashboard.js';
import { TeacherSubmissionsPage } from './pages/teacher/TeacherSubmissionsPage.js';
import { TeacherBatchesPage } from './pages/teacher/TeacherBatchesPage.js';
import { TeacherAssignmentCreator } from './pages/teacher/TeacherAssignmentCreator.js';
import { TeacherExamsPage } from './pages/teacher/TeacherExamsPage.js';
import { TeacherMaterialsPage } from './pages/teacher/TeacherMaterialsPage.js';
import { TeacherSchedulePage } from './pages/teacher/TeacherSchedulePage.js';

// Admin Pages
import { AdminExamOverview } from './pages/admin/AdminExamOverview.js';
import { AdminReviewsPage } from './pages/admin/AdminReviewsPage.js';
import { AdminDashboard } from './pages/admin/AdminDashboard.js';
import { AdminStudentsPage } from './pages/admin/AdminStudentsPage.js';
import { AdminRegistrationProgressPage } from './pages/admin/AdminRegistrationProgressPage.js';
import { AdminTeachersPage } from './pages/admin/AdminTeachersPage.js';
import { AdminBatchesPage } from './pages/admin/AdminBatchesPage.js';
import { AdminCoursesPage } from './pages/admin/AdminCoursesPage.js';
import { AdminEnquiriesPage } from './pages/admin/AdminEnquiriesPage.js';
import { AdminSettingsPage, AdminAuditLogsPage } from './pages/admin/AdminSettingsPage.js';
import { StudentRegistrationPage, VerifyEmailPage } from './pages/auth/StudentRegistrationPage.js';
import { TeacherApplicationPage } from './pages/public/TeacherApplicationPage.js';
import { AdminTeacherApplicationsPage } from './pages/admin/AdminTeacherApplicationsPage.js';

const queryClient = new QueryClient();

// Protected Route Guard
function ProtectedRoute({ children, allowedRoles }: { children: React.ReactNode; allowedRoles?: string[] }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    const journey = location.pathname.startsWith('/admin') ? 'admin'
      : location.pathname.startsWith('/teacher') ? 'teacher'
      : location.pathname === '/student/registration' ? 'registration'
      : 'student';
    return <JourneyLoadingScreen journey={journey} />;
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  if (user.role === 'STUDENT') {
    const registrationStatus = user.studentProfile?.registrationStatus || 'APPROVED';
    if (registrationStatus !== 'APPROVED' && location.pathname !== '/student/registration') {
      return <Navigate to="/student/registration" replace />;
    }
    if (registrationStatus === 'APPROVED' && location.pathname === '/student/registration') {
      return <Navigate to="/student/dashboard" replace />;
    }
  }

  return <>{children}</>;
}

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <LanguageProvider>
          <GlobalLoadingIndicator />
          <AuthProvider>
            <BrowserRouter>
              <Routes>
                {/* Public Marketing & Courses Routes */}
                <Route element={<PublicLayout />}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/courses" element={<CoursesPage />} />
                  <Route path="/courses/:slug" element={<CourseDetailPage />} />
                  <Route path="/vocabulary" element={<VocabularyTrainerPage />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/contact" element={<ContactPage />} />
                  <Route path="/teach/apply" element={<TeacherApplicationPage />} />
                  <Route path="/faq" element={<FAQPage />} />
                  <Route path="/privacy" element={<PrivacyPolicyPage />} />
                  <Route path="/terms" element={<TermsOfServicePage />} />
                  <Route path="/cookies" element={<CookieNoticePage />} />
                </Route>

              {/* Auth Routes */}
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/verify-email" element={<VerifyEmailPage />} />
              <Route path="/student/registration" element={<ProtectedRoute allowedRoles={['STUDENT']}><StudentRegistrationPage /></ProtectedRoute>} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />

            {/* Student Protected Routes */}
            <Route
              path="/student"
              element={
                <ProtectedRoute allowedRoles={['STUDENT', 'TEACHER', 'ADMIN']}>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<StudentDashboard />} />
              <Route path="dashboard" element={<StudentDashboard />} />
              <Route path="courses" element={<StudentCoursesPage />} />
              <Route path="materials" element={<StudentMaterialsPage />} />
              <Route path="vocabulary" element={<VocabularyTrainerPage />} />
              <Route path="speaking" element={<SpeakingLabPage />} />
              <Route path="assignments" element={<AssignmentsPage />} />
              <Route path="exams" element={<StudentExamsPage />} />
              <Route path="profile" element={<StudentProfilePage />} />
              <Route path="schedule" element={<StudentSchedulePage />} />
              <Route path="placement-test" element={<PlacementTestPage />} />
              <Route path="progress" element={<StudentProgressPage />} />
              <Route path="ai-tutor" element={<AiTutorPage />} />
              <Route path="community" element={<CommunityPage />} />
            </Route>

            {/* Interactive Lesson Player */}
            <Route
              path="/lessons/:lessonId"
              element={
                <ProtectedRoute>
                  <LessonPlayerPage />
                </ProtectedRoute>
              }
            />

            {/* Teacher Protected Routes */}
            <Route
              path="/teacher"
              element={
                <ProtectedRoute allowedRoles={['TEACHER', 'ADMIN']}>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<TeacherDashboard />} />
              <Route path="dashboard" element={<TeacherDashboard />} />
              <Route path="submissions" element={<TeacherSubmissionsPage />} />
              <Route path="batches" element={<TeacherBatchesPage />} />
              <Route path="materials" element={<TeacherMaterialsPage />} />
              <Route path="assignments/new" element={<TeacherAssignmentCreator />} />
              <Route path="exams" element={<TeacherExamsPage />} />
              <Route path="schedule" element={<TeacherSchedulePage />} />
              <Route path="community" element={<CommunityPage />} />
            </Route>

            {/* Admin Protected Routes */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<AdminDashboard />} />
              <Route path="exam-overview" element={<AdminExamOverview />} />
              <Route path="reviews" element={<AdminReviewsPage />} />
              <Route path="exams" element={<TeacherExamsPage admin />} />
              <Route path="dashboard" element={<AdminDashboard />} />
              <Route path="students" element={<AdminStudentsPage />} />
              <Route path="registration-progress" element={<AdminRegistrationProgressPage />} />
              <Route path="teachers" element={<AdminTeachersPage />} />
              <Route path="batches" element={<AdminBatchesPage />} />
              <Route path="teacher-applications" element={<AdminTeacherApplicationsPage />} />
              <Route path="courses" element={<AdminCoursesPage />} />
              <Route path="enquiries" element={<AdminEnquiriesPage />} />
              <Route path="settings" element={<AdminSettingsPage />} />
              <Route path="audit-logs" element={<AdminAuditLogsPage />} />
            </Route>

            {/* 404 Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </LanguageProvider>
  </QueryClientProvider>
</ErrorBoundary>
  );
}

export default App;
