import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BodyTypeToggle } from "../../src/client/components/BodyTypeToggle";
import { TargetPicker } from "../../src/client/components/TargetPicker";

describe("BodyTypeToggle", () => {
  it("reports female and marks the active button", async () => {
    const onChange = vi.fn();
    render(<BodyTypeToggle value="male" onChange={onChange} />);
    expect(screen.getByRole("button", { name: "Male" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Female" })).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(screen.getByRole("button", { name: "Female" }));
    expect(onChange).toHaveBeenCalledWith("female");
  });
});

describe("TargetPicker", () => {
  it("renders 8 optgroups", () => {
    const { container } = render(<TargetPicker value={null} onChange={() => {}} />);
    expect(container.querySelectorAll("optgroup")).toHaveLength(8);
  });
  it("hides Side for rectus abdominis", () => {
    render(<TargetPicker value={{ targetId: "rectus_abdominis", side: "center" }} onChange={() => {}} />);
    expect(screen.queryByLabelText("Side")).toBeNull();
  });
  it("switching from rectus abdominis to hamstrings defaults to left", async () => {
    const onChange = vi.fn();
    render(<TargetPicker value={{ targetId: "rectus_abdominis", side: "center" }} onChange={onChange} />);
    await userEvent.selectOptions(screen.getByLabelText("Muscle"), "hamstrings");
    expect(onChange).toHaveBeenCalledWith({ targetId: "hamstrings", side: "left" });
  });
  it("choosing Both emits both", async () => {
    const onChange = vi.fn();
    render(<TargetPicker value={{ targetId: "hamstrings", side: "left" }} onChange={onChange} />);
    await userEvent.selectOptions(screen.getByLabelText("Side"), "both");
    expect(onChange).toHaveBeenCalledWith({ targetId: "hamstrings", side: "both" });
  });
});
