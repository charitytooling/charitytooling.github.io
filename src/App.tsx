import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { RequireAuth } from './auth/RequireAuth';
import { SignIn } from './auth/SignIn';
import { LandingPage } from './routes/Landing';
import { PrivacyPage } from './routes/Privacy';
import { TermsPage } from './routes/Terms';
import { TextPrivacyPage, TextSignUpPage, TextTermsPage } from './routes/TextTerms';
import { WelcomePage } from './routes/Welcome';
import { ForgotPasswordPage } from './routes/ForgotPassword';
import { ResetPasswordPage } from './routes/ResetPassword';
import { JoinPage } from './routes/Join';
import { TestSignInPage } from './routes/TestSignIn';
import { AccessPage } from './routes/Access';
import { OAuthConsentPage } from './routes/OAuthConsent';
import { UpdatePage } from './routes/Update';
import { ContactPage } from './routes/Contact';
import { LedgerPage } from './routes/Ledger';
import { ImportDafPage } from './routes/ImportDaf';
import { SearchPage } from './routes/Search';
import { MetricsPage } from './routes/Metrics';
import { CalendarPage } from './routes/Calendar';
import { CallsPage } from './routes/Calls';
import { AdminPage } from './routes/Admin';
import { SettingsPage } from './routes/Settings';
import { MePage } from './routes/Me';
import { ActivityPage } from './routes/Activity';
import { StripeCallback } from './routes/StripeCallback';
import { useMailSession } from './state/sponsorMail';
import { cameBackFromConnect } from './lib/mailboxConnect';

const TodayPage = lazy(() => import('./routes/Today'));

// A failed or cancelled Google sign-in comes back with the error in the query
// string and in the URL fragment, which this hash router reads as an unknown
// route. Send that to the sign-in screen, which shows the message.
//
// Connecting a Google mailbox from Settings comes back the same way when it
// is refused. That person is signed in, so the sign-in screen would pass them
// straight on with the reason unread: they go back to Settings, where the
// Google mailboxes card reads it out.
function UnknownRoute() {
  const authError = new URLSearchParams(window.location.search).has('error');
  if (authError && cameBackFromConnect()) return <Navigate to="/settings" replace />;
  return <Navigate to={authError ? '/sign-in' : '/'} replace />;
}

export default function App() {
  useMailSession();
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="/terms" element={<TermsPage />} />
      <Route path="/texts/:lineId" element={<TextSignUpPage />} />
      <Route path="/texts/:lineId/privacy" element={<TextPrivacyPage />} />
      <Route path="/texts/:lineId/terms" element={<TextTermsPage />} />
      <Route path="/sign-in" element={<SignIn />} />
      <Route path="/welcome" element={<WelcomePage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/join" element={<JoinPage />} />
      <Route path="/test-sign-in" element={<TestSignInPage />} />
      <Route path="/access" element={<AccessPage />} />
      <Route path="/oauth/consent" element={<OAuthConsentPage />} />
      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route path="/update" element={<UpdatePage />} />
        <Route path="/contact/:id?" element={<ContactPage />} />
        <Route path="/ledger" element={<LedgerPage />} />
        <Route path="/ledger/import-daf" element={<ImportDafPage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/metrics" element={<MetricsPage />} />
        <Route path="/today" element={<Suspense fallback={<p role="status">Loading today…</p>}><TodayPage /></Suspense>} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/calls" element={<CallsPage />} />
        <Route path="/admin/*" element={<AdminPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/me" element={<MePage />} />
        <Route path="/activity" element={<ActivityPage />} />
        <Route path="/charities/:id/stripe/callback" element={<StripeCallback />} />
      </Route>
      <Route path="*" element={<UnknownRoute />} />
    </Routes>
  );
}
