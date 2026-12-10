import { supabase } from "@/lib/supabase";
import { captureException } from "@/lib/observability/sentry";
import { getMyPatientId } from "./patient";
import type { DiaryEntry, EntrySource, FoodDiary, MealSlot, SavedItem, Macros } from "@/lib/foodLog";

// Bucket PRIVADO food-photos ({patient_id}/{uuid}.jpg). Leitura = link temporário; nunca URL pública.
const BUCKET = "food-photos";
const SIGNED_URL_TTL_SECONDS = 300;
const MAX_SIDE = 1280;
const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp"];

export class FoodLogError extends Error {
  constructor(message: string, readonly code: "limit" | "photo" | "generic" = "generic") { super(message); this.name = "FoodLogError"; }
}

export interface FoodEstimate {
  mode: "demo" | "openai";
  items: (SavedItem & { uncertain: boolean })[];
  total: Macros;
  notice: string;
  used: number;
  limit: number;
}

/** Reduz a foto (lado maior 1280 px, JPEG) antes de subir: mais rápido no celular e mais barato para ler. Sem canvas (teste/navegador antigo) devolve o arquivo como está. */
export async function shrinkPhoto(file: File): Promise<File> {
  try {
    if (typeof createImageBitmap !== "function" || typeof document === "undefined") return file;
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale); canvas.height = Math.round(bmp.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.82));
    return blob && blob.size < file.size ? new File([blob], "prato.jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

/** Sobe a foto do prato para a pasta do próprio paciente. Devolve o caminho (guardado no registro). */
export async function uploadFoodPhoto(file: File): Promise<string> {
  if (!ALLOWED_MIME.includes(file.type)) throw new FoodLogError("Formato não suportado. Envie uma foto JPG, PNG ou WebP.", "photo");
  const patientId = await getMyPatientId();
  if (!patientId) throw new FoodLogError("Não consegui identificar sua conta. Entre de novo.");
  const small = await shrinkPhoto(file);
  if (small.size > 6 * 1024 * 1024) throw new FoodLogError("A foto é grande demais (limite de 6 MB). Tire outra.", "photo");
  const path = `${patientId}/${crypto.randomUUID()}.${small.type === "image/png" ? "png" : small.type === "image/webp" ? "webp" : "jpg"}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, small, { contentType: small.type, upsert: false });
  if (error) throw new FoodLogError("Não consegui enviar a foto. Tente de novo.", "photo");
  return path;
}

export async function removeFoodPhoto(path: string): Promise<void> {
  const { error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error) captureException(error, { source: "storage", scope: "remove-food-photo" });
}

export async function getFoodPhotoUrl(path: string): Promise<string | null> {
  try {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, SIGNED_URL_TTL_SECONDS);
    if (error || !data?.signedUrl) throw error ?? new Error("sem link");
    return data.signedUrl;
  } catch (err) {
    captureException(err, { source: "storage", scope: "sign-food-photo" });
    return null;
  }
}

/** Pede a estimativa à Vertexa (função vertexa-food-estimate). Não grava nada: o resultado é rascunho. */
export async function estimateFood(input: { text: string; photoPath: string | null }): Promise<FoodEstimate> {
  const { data, error } = await supabase.functions.invoke("vertexa-food-estimate", { body: { action: "estimate", text: input.text, photo_path: input.photoPath } });
  if (error) {
    let status = 0;
    try { status = (error as { context?: Response }).context?.status ?? 0; } catch { /* sem contexto */ }
    if (status === 429) throw new FoodLogError("Você chegou ao limite de estimativas de hoje. Preencha os valores você mesmo ou tente amanhã.", "limit");
    throw new FoodLogError("Não consegui estimar agora. Você pode preencher os valores você mesmo.");
  }
  return data as FoodEstimate;
}

export interface FoodEntryInput {
  id?: string;
  eaten_on: string;
  eaten_time: string | null;
  meal_slot: MealSlot;
  note: string | null;
  photo_path: string | null;
  items: SavedItem[];
  total: Macros;
  source: EntrySource;
}

/** Cria ou atualiza o registro do próprio paciente (a RLS só deixa o dono). */
export async function saveFoodEntry(v: FoodEntryInput): Promise<void> {
  const patientId = await getMyPatientId();
  if (!patientId) throw new FoodLogError("Não consegui identificar sua conta. Entre de novo.");
  const row = {
    eaten_on: v.eaten_on, eaten_time: v.eaten_time, meal_slot: v.meal_slot, note: v.note, photo_path: v.photo_path, items: v.items,
    kcal: v.total.kcal, protein_g: v.total.protein_g, carb_g: v.total.carb_g, fat_g: v.total.fat_g, source: v.source,
  };
  const { error } = v.id
    ? await supabase.from("food_entries").update(row).eq("id", v.id).eq("patient_id", patientId)
    : await supabase.from("food_entries").insert({ ...row, patient_id: patientId });
  if (error) throw new FoodLogError("Não consegui salvar. Tente de novo.");
}

export async function deleteFoodEntry(entry: Pick<DiaryEntry, "id" | "photo_path">): Promise<void> {
  const { error } = await supabase.from("food_entries").delete().eq("id", entry.id);
  if (error) throw new FoodLogError("Não consegui excluir. Tente de novo.");
  if (entry.photo_path) await removeFoodPhoto(entry.photo_path);
}

/** Diário do período (uma chamada, conta no servidor): plano seguido + registros livres por dia, contra a meta. */
export async function getMyFoodDiary(from: string, to: string): Promise<FoodDiary> {
  const { data, error } = await supabase.rpc("my_food_diary", { p_from: from, p_to: to });
  if (error) throw error;
  return data as FoodDiary;
}
