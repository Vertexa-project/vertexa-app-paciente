import { useLocation, useNavigate } from "react-router-dom";
import { MsHome, MsRoute, MsTrendingUp, MsAssignment, MsPerson } from "@/components/icons";
import { motion } from "framer-motion";

const tabs = [
  { path: "/home", icon: MsHome, label: "Hoje" },
  { path: "/journey", icon: MsRoute, label: "Jornada" },
  { path: "/progress", icon: MsTrendingUp, label: "Evolução" },
  { path: "/plan", icon: MsAssignment, label: "Plano" },
  { path: "/profile", icon: MsPerson, label: "Perfil" },
];

export default function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-card/95 backdrop-blur-xl border-t border-border safe-bottom">
      <div className="max-w-[430px] mx-auto flex items-center justify-around h-16 px-2">
        {tabs.map((tab) => {
          // "/plan/refeicao/…", "/plan/diario" e "/plan/planejar" são telas do Plano: a aba segue ativa.
          const active = location.pathname === tab.path || location.pathname.startsWith(`${tab.path}/`);
          return (
            <button
              key={tab.path}
              data-tour={`nav-${tab.path.slice(1)}`}
              onClick={() => navigate(tab.path)}
              className="relative flex flex-col items-center justify-center gap-0.5 flex-1 h-full"
            >
              {active && (
                <motion.div
                  layoutId="activeTab"
                  className="absolute -top-px left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full gradient-orange"
                  transition={{ type: "spring", stiffness: 400, damping: 30 }}
                />
              )}
              <tab.icon
                size={24}
                filled={active}
                className={active ? "text-primary" : "text-muted-foreground"}
              />
              <span
                className={`text-[10px] font-medium ${
                  active ? "text-primary" : "text-muted-foreground"
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
