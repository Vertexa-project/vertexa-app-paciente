import { useLocation, useNavigate } from "react-router-dom";
import { MsChatBubble } from "@/components/icons";
import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useState } from "react";

const VISIBLE_ROUTES = ["/home", "/plan", "/habits", "/progress", "/journey", "/workout-guide", "/records", "/challenges", "/achievements", "/vri", "/weekly-summary", "/streak"];
const HIDDEN_PREFIXES = ["/plan/refeicao/"];
const HIDDEN_ROUTES = ["/", "/onboarding", "/login", "/team-chat", "/sos", "/plan/planejar"];

// Para quem o chat abre pré-preenchido, conforme a aba (PDF do Ernâni, tela 26: "Para: já vem preenchido").
const contextRecipient: Record<string, string> = {
  "/workout-guide": "educador_fisico",
  "/plan": "nutricionista",
};

const contextLabels: Record<string, string> = {
  "/workout-guide": "Dúvida no treino?",
  "/plan": "Falar com nutricionista",
  "/habits": "Falar com equipe",
  "/progress": "Tirar dúvida",
};

// Telas internas do Plano (/plan/diario…) falam com a nutricionista como o Plano.
const planRoot = (p: string) => (p.startsWith("/plan/") ? "/plan" : p);

export default function FloatingChatButton() {
  const location = useLocation();
  const navigate = useNavigate();
  const [showLabel, setShowLabel] = useState(false);

  // Refeição aberta tem o botão "Comi esta" embaixo: o botão do chat ficaria por cima dele.
  const isVisible = VISIBLE_ROUTES.some(r => location.pathname.startsWith(r)) && !HIDDEN_ROUTES.includes(location.pathname) && !HIDDEN_PREFIXES.some(r => location.pathname.startsWith(r));

  useEffect(() => {
    if (!isVisible) return;
    setShowLabel(true);
    const t = setTimeout(() => setShowLabel(false), 3000);
    return () => clearTimeout(t);
  }, [location.pathname, isVisible]);

  if (!isVisible) return null;

  const label = contextLabels[planRoot(location.pathname)] || "Minha equipe";

  return (
    <AnimatePresence>
      <motion.button
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0, opacity: 0 }}
        whileTap={{ scale: 0.9 }}
        transition={{ type: "spring", stiffness: 400, damping: 25 }}
        data-tour="chat-button"
        onClick={() => navigate("/team-chat", { state: { toDiscipline: contextRecipient[planRoot(location.pathname)] ?? null } })}
        className="fixed z-40 right-5 flex items-center gap-2 gradient-orange rounded-full shadow-lg shadow-primary/30 active:shadow-primary/50 transition-shadow"
        style={{ bottom: "calc(88px + var(--fab-lift, 0px))", padding: showLabel ? "12px 18px 12px 14px" : "14px" }}
      >
        <MsChatBubble size={24} filled className="text-primary-foreground shrink-0" />

        <AnimatePresence mode="wait">
          {showLabel && (
            <motion.span
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: "auto", opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="text-xs font-semibold text-primary-foreground whitespace-nowrap overflow-hidden"
            >
              {label}
            </motion.span>
          )}
        </AnimatePresence>

      </motion.button>
    </AnimatePresence>
  );
}
