import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import FramedPhoto from "./FramedPhoto";

const load = (w: number, h: number) => {
  const img = screen.getByRole("img");
  Object.defineProperties(img, { naturalWidth: { value: w }, naturalHeight: { value: h } });
  fireEvent.load(img);
  return img;
};

describe("foto de evolução no app", () => {
  it("sem enquadramento aparece inteira (sem corte nem distorção)", () => {
    render(<FramedPhoto src="a.jpg" alt="a" photo={{}} />);
    const img = load(1600, 900);
    expect(img.className).toContain("object-contain");
    expect(img.getAttribute("style")).toBeNull();
  });
  it("usa o mesmo enquadramento do painel, na proporção original", () => {
    render(<FramedPhoto src="a.jpg" alt="a" photo={{ crop_x: 0.5, crop_y: 0.5, crop_zoom: 2 }} />);
    expect(load(900, 1200)).toHaveStyle({ width: "200%", height: "200%", left: "-50%", top: "-50%" });
  });
});
