import { deferredPage } from './deferredPage';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { RequireAuth } from './auth/RequireAuth';
import { SignIn } from './auth/SignIn';
import { LandingPage } from './routes/Landing';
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
import { SearchPage } from './routes/Search';
import { StripeCallback } from './routes/StripeCallback';
import { useMailSession } from './state/sponsorMail';
import { cameBackFromConnect } from './lib/mailboxConnect';

// Keep the main rep tabs, sign-in and account redirects in the entry bundle.
const PrivacyPage = deferredPage('the privacy policy', async () => (await import('./routes/Privacy')).PrivacyPage);
const TermsPage = deferredPage('the terms', async () => (await import('./routes/Terms')).TermsPage);
const TextPrivacyPage = deferredPage('the text privacy policy', async () => (await import('./routes/TextTerms')).TextPrivacyPage);
const TextSignUpPage = deferredPage('text sign-up', async () => (await import('./routes/TextTerms')).TextSignUpPage);
const TextTermsPage = deferredPage('the text terms', async () => (await import('./routes/TextTerms')).TextTermsPage);
const ImportDafPage = deferredPage('the import', async () => (await import('./routes/ImportDaf')).ImportDafPage);
const MetricsPage = deferredPage('Metrics', async () => (await import('./routes/Metrics')).MetricsPage);
const TodayPage = deferredPage('Today', async () => (await import('./routes/Today')).default);
const CalendarPage = deferredPage('Calendar', async () => (await import('./routes/Calendar')).CalendarPage);
const CallsPage = deferredPage('Inbox', async () => (await import('./routes/Calls')).CallsPage);
const AdminPage = deferredPage('Admin', async () => (await import('./routes/Admin')).AdminPage);
const SettingsPage = deferredPage('Settings', async () => (await import('./routes/Settings')).SettingsPage);
const MePage = deferredPage('My activity', async () => (await import('./routes/Me')).MePage);
const ActivityPage = deferredPage('Activity', async () => (await import('./routes/Activity')).ActivityPage);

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
        <Route path="/today" element={<TodayPage />} />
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
