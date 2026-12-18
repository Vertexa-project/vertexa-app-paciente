import { supabase } from "@/lib/supabase";
import type { InstallTutorialConfig } from "@/lib/installTutorial/state";
import type { InstallVariant } from "@/lib/installTutorial/detect";

/** Quadro #3297: configuração do tutorial da tela de início, trocada no painel sem publicar código. */
interface ConfigRow {
  enabled: boolean | null;
  snooze_days: number | null;
  store_links: { ios?: string | null; android?: string | null } | null;
}

/** Desliga de vez pelo ambiente de publicação (VITE_INSTALL_TUTORIAL_ENABLED=false), além do painel. */
export const INSTALL_TUTORIAL_ENV_ENABLED = import.meta.env.VITE_INSTALL_TUTORIAL_ENABLED !== "false";

export function toInstallTutorialConfig(row: ConfigRow | null | undefined, envEnabled = INSTALL_TUTORIAL_ENV_ENABLED): InstallTutorialConfig {
  const days = typeof row?.snooze_days === "number" && row.snooze_days >= 0 ? row.snooze_days : 3;
  return {
    enabled: envEnabled && row?.enabled === true,
    snoozeDays: days,
    storeLinks: { ios: row?.store_links?.ios ?? null, android: row?.store_links?.android ?? null },
  };
}

export async function getInstallTutorialConfig(): Promise<InstallTutorialConfig> {
  const { data, error } = await supabase.rpc("get_install_tutorial_config");
  if (error) throw error;
  const row = (Array.isArray(data) ? data[0] : data) as ConfigRow | undefined;
  return toInstallTutorialConfig(row);
}

export async function getMyInstallTutorialDone(): Promise<boolean> {
  const { data, error } = await supabase.rpc("get_my_install_tutorial_done");
  if (error) throw error;
  return data === true;
}

export type InstallTutorialEvent =
  | "shown"
  | "opened_from_menu"
  | "install_tapped"
  | "install_accepted"
  | "install_dismissed"
  | "app_installed"
  | "done"
  | "snoozed";

/** Registro do que o paciente fez (não trava a tela se falhar). */
export async function logInstallTutorialEvent(event: InstallTutorialEvent, variant: InstallVariant | null): Promise<void> {
  const { error } = await supabase.rpc("log_my_install_tutorial_event", { p_event: event, p_variant: variant ?? null });
  if (error) throw error;
}
