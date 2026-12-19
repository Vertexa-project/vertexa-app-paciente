import { Suspense, lazy } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Outlet, Route, Routes } from "react-router-dom";
import { queryClient } from "@/lib/queryClient";
import { AuthProvider } from "@/providers/auth-provider";
import { RequireAuth } from "@/app/RequireAuth";
import { AuthCallback } from "@/app/AuthCallback";
import { OnboardingEntry } from "@/app/OnboardingEntry";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import FloatingChatButton from "@/components/FloatingChatButton";
import Splash from "./pages/Splash";
import Login from "./pages/Login";
import HomePage from "./pages/HomePage";
import Progress from "./pages/Progress";
import VriDetail from "./pages/VriDetail";
import WeeklySummary from "./pages/WeeklySummary";
import Streak from "./pages/Streak";
import Plan from "./pages/Plan";
import { PlanMealPage, PlanDiaryPage, PlanPlannerPage } from "./pages/plan51Pages";
import PhotoFlow from "./components/plan51/photo/PhotoFlow";
import Habits from "./pages/Habits";
import Records from "./pages/Records";
import Achievements from "./pages/Achievements";
import Journey from "./pages/Journey";
import SOS from "./pages/SOS";
import Notifications from "./pages/Notifications";
import Documents from "./pages/Documents";
import MyMedications from "./pages/MyMedications";
import MyAppointments from "./pages/MyAppointments";
import BookAppointment from "./pages/BookAppointment";
import RequestSecretary from "./pages/RequestSecretary";
import PreConsulta from "./pages/PreConsulta";
import Profile from "./pages/Profile";
import WorkoutGuide from "./pages/WorkoutGuide";
import LogMobility from "./pages/LogMobility";
import Challenges from "./pages/Challenges";
import TeamChat from "./pages/TeamChat";
import ShareStory from "./pages/ShareStory";
import LogActivity from "./pages/LogActivity";
import NotFound from "./pages/NotFound";

// Expedições (Quadro #2280): telas em pedaço separado para não pesar a abertura do app.
const Expeditions = lazy(() => import("./pages/Expeditions"));
const ExpeditionDetail = lazy(() => import("./pages/ExpeditionDetail"));
const ExpeditionDay = lazy(() => import("./pages/ExpeditionDay"));
const CordadaDetail = lazy(() => import("./pages/CordadaDetail"));
const CordadaInvite = lazy(() => import("./pages/CordadaInvite"));
const lazyPage = (node: JSX.Element) => <Suspense fallback={<div className="min-h-screen bg-background" />}>{node}</Suspense>;

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Sonner />
        <BrowserRouter>
          <FloatingChatButton />
          <Routes>
            {/* Públicas: entrada + retorno do OAuth. */}
            <Route path="/" element={<Splash />} />
            <Route path="/onboarding" element={<OnboardingEntry />} />
            <Route path="/login" element={<Login />} />
            <Route path="/auth/callback" element={<AuthCallback />} />

            {/* Protegidas: exigem sessão + identidade 'active'. */}
            <Route element={<RequireAuth><Outlet /></RequireAuth>}>
              <Route path="/home" element={<HomePage />} />
              <Route path="/progress" element={<Progress />} />
              <Route path="/vri" element={<VriDetail />} />
              <Route path="/weekly-summary" element={<WeeklySummary />} />
              <Route path="/streak" element={<Streak />} />
              <Route path="/plan" element={<Plan />} />
              <Route path="/plan/refeicao/:mealId" element={<PlanMealPage />} />
              <Route path="/plan/diario" element={<PlanDiaryPage />} />
              <Route path="/plan/planejar" element={<PlanPlannerPage />} />
              <Route path="/plano/foto" element={<PhotoFlow />} />
              <Route path="/workout-guide" element={<WorkoutGuide />} />
              <Route path="/challenges" element={<Challenges />} />
              <Route path="/team-chat" element={<TeamChat />} />
              <Route path="/share" element={<ShareStory />} />
              <Route path="/log-activity" element={<LogActivity />} />
              <Route path="/mobility" element={<LogMobility />} />
              <Route path="/habits" element={<Habits />} />
              <Route path="/records" element={<Records />} />
              <Route path="/achievements" element={<Achievements />} />
              <Route path="/journey" element={<Journey />} />
              <Route path="/sos" element={<SOS />} />
              <Route path="/notifications" element={<Notifications />} />
              <Route path="/documents" element={<Documents />} />
              <Route path="/medicamentos" element={<MyMedications />} />
              <Route path="/consultas" element={<MyAppointments />} />
              <Route path="/consultas/marcar" element={<BookAppointment />} />
              <Route path="/consultas/secretaria" element={<RequestSecretary />} />
              <Route path="/pre-consulta" element={<PreConsulta />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/expeditions" element={lazyPage(<Expeditions />)} />
              <Route path="/expeditions/:id" element={lazyPage(<ExpeditionDetail />)} />
              <Route path="/expeditions/:id/day" element={lazyPage(<ExpeditionDay />)} />
              <Route path="/expeditions/cordada/:cordadaId" element={lazyPage(<CordadaDetail />)} />
              <Route path="/expeditions/convite/:codigo" element={lazyPage(<CordadaInvite />)} />
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
