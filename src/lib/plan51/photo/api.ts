import { supabase } from "@/lib/supabase";
import { getMyPatientId } from "@/lib/api/patient";
import { uploadFoodPhoto, removeFoodPhoto } from "@/lib/api/foodLog";
import { dayKey, type MealSlot } from "@/lib/foodLog";
import { kcalBand, savedItem, sumItems, type EstimateResponse, type FoodHit, type PhotoItem } from "./recalc";

export type ScanMode = "prato" | "rotulo" | "codigo";
export class PhotoApiError extends Error {
  constructor(message: string, readonly kind: "limit" | "generic" = "generic") { super(message); this.name = "PhotoApiError"; }
}

export { uploadFoodPhoto, removeFoodPhoto };

async function statusOf(error: unknown): Promise<{ status: number; code: string | null }> {
  try {
    const res = (error as { context?: Response }).context;
    const status = res?.status ?? 0;
    let code: string | null = null;
    try { code = ((await res?.clone().json()) as { error?: string } | undefined)?.error ?? null; } catch { /* sem corpo */ }
    return { status, code };
  } catch { return { status: 0, code: null }; }
}

/** Lê a foto (já enviada ao bucket). Só reconhece: a conta por 100 g vem pronta e o app recalcula sozinho depois. */
export async function estimatePhoto(input: { photoPath?: string | null; photoBase64?: string | null; mealId: string | null; mode: ScanMode }): Promise<EstimateResponse> {
  // A foto vai junto no pedido (já comprimida), enquanto o envio ao bucket corre em paralelo: o resultado não espera o envio.
  const body: Record<string, unknown> = { action: "estimate", meal_id: input.mealId, scan_mode: input.mode };
  if (input.photoBase64) body.photo_base64 = input.photoBase64; else body.photo_path = input.photoPath;
  const { data, error } = await supabase.functions.invoke("vertexa-food-estimate", { body });
  if (error) {
    const { status, code } = await statusOf(error);
    if (status === 429 || code === "daily_limit") throw new PhotoApiError("Você chegou ao limite de fotos de hoje.", "limit");
    throw new PhotoApiError("Não consegui ler a foto agora.");
  }
  return data as EstimateResponse;
}

/** Busca de alimento (vertexa-food-calc, action search) para item sem par e para "+ Item". */
export async function searchFoods(q: string, limit = 8): Promise<FoodHit[]> {
  const { data, error } = await supabase.functions.invoke("vertexa-food-calc", { body: { action: "search", q, limit } });
  if (error) throw new PhotoApiError("Não consegui buscar agora.");
  return ((data as { foods?: FoodHit[] } | null)?.foods ?? []);
}

export interface SavePhotoInput {
  mealSlot: MealSlot; mealId: string | null; photoPath: string; items: PhotoItem[]; note?: string | null;
  now?: Date;
}

/** Grava o registro do paciente: source 'foto', total ajustado e faixa ±12%. */
export async function savePhotoEntry(v: SavePhotoInput): Promise<void> {
  const patientId = await getMyPatientId();
  if (!patientId) throw new PhotoApiError("Não consegui identificar sua conta. Entre de novo.");
  const now = v.now ?? new Date();
  const total = sumItems(v.items);
  const band = kcalBand(total.kcal);
  const { error } = await supabase.from("food_entries").insert({
    patient_id: patientId, eaten_on: dayKey(now),
    eaten_time: `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`,
    meal_slot: v.mealSlot, meal_id: v.mealId, note: v.note ?? null, photo_path: v.photoPath,
    items: v.items.map(savedItem),
    kcal: total.kcal, protein_g: total.protein_g, carb_g: total.carb_g, fat_g: total.fat_g,
    kcal_min: band.min, kcal_max: band.max, source: "foto", confirmed_by_patient: true,
  });
  if (error) throw new PhotoApiError("Não consegui salvar. Tente de novo.");
}

/** Arquivo → base64 (sem o prefixo data:). */
export function fileToBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, ""));
    r.onerror = () => reject(r.error ?? new Error("leitura"));
    r.readAsDataURL(file);
  });
}
