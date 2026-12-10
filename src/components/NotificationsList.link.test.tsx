import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import NotificationsList, { safeNotificationLink } from "./NotificationsList";
import type { NotificationRow } from "@/lib/api/notifications";

const row = (o: Partial<NotificationRow> = {}): NotificationRow => ({ id: "n1", patient_id: "p1", type: "reminder", title: "Confirme sua presença", body: "Sua consulta é em 15/12/2026 às 14:30.", read_at: null, created_at: new Date().toISOString(), link: "/consultas?consulta=a1", ...o });

describe("Notificação da consulta leva para Minhas consultas", () => {
  it("só aceita caminho interno do app", () => {
    expect(safeNotificationLink("/consultas?consulta=a1")).toBe("/consultas?consulta=a1");
    expect(safeNotificationLink("//evil.test/x")).toBeNull();
    expect(safeNotificationLink("https://evil.test")).toBeNull();
    expect(safeNotificationLink("javascript:alert(1)")).toBeNull();
    expect(safeNotificationLink(null)).toBeNull();
    expect(safeNotificationLink(undefined)).toBeNull();
  });
  it("tocar no aviso com link marca como lido e abre a consulta", () => {
    const markRead = vi.fn(); const onOpen = vi.fn();
    render(<NotificationsList notifications={[row()]} isLoading={false} isError={false} markRead={markRead} onOpen={onOpen} />);
    expect(screen.getByText("Ver consulta")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Confirme sua presença/ }));
    expect(markRead).toHaveBeenCalledWith("n1");
    expect(onOpen).toHaveBeenCalledWith("/consultas?consulta=a1");
  });
  it("aviso já lido com link também abre; sem link não abre nada", () => {
    const markRead = vi.fn(); const onOpen = vi.fn();
    const { rerender } = render(<NotificationsList notifications={[row({ read_at: "2026-12-10T10:00:00Z" })]} isLoading={false} isError={false} markRead={markRead} onOpen={onOpen} />);
    fireEvent.click(screen.getByRole("button", { name: /Confirme sua presença/ }));
    expect(markRead).not.toHaveBeenCalled();
    expect(onOpen).toHaveBeenCalledTimes(1);
    rerender(<NotificationsList notifications={[row({ link: null })]} isLoading={false} isError={false} markRead={markRead} onOpen={onOpen} />);
    expect(screen.queryByText("Ver consulta")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Confirme sua presença/ }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
  it("link de fora do app é ignorado", () => {
    const onOpen = vi.fn();
    render(<NotificationsList notifications={[row({ link: "//evil.test/x" })]} isLoading={false} isError={false} markRead={vi.fn()} onOpen={onOpen} />);
    expect(screen.queryByText("Ver consulta")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Confirme sua presença/ }));
    expect(onOpen).not.toHaveBeenCalled();
  });
});
