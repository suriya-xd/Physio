import { expect, test, type Page } from "@playwright/test";

const DISCLAIMER = /PhysioGuide offers general exercise suggestions/;

const plan = {
  kind: "plan",
  message: "Here is a gentle plan.",
  plan: {
    summary: "Gentle loading for a mild hamstring strain.",
    exercises: [
      { exerciseId: "ham-iso", name: "Hamstring isometric heel dig", instructions: ["Lie down", "Dig heel"], sets: 3, reps: null, holdSeconds: 30, frequency: "daily", rationale: "Calms pain" },
      { exerciseId: "ham-stretch", name: "Standing hamstring stretch", instructions: ["Stand tall", "Hinge forward"], sets: 2, reps: null, holdSeconds: 30, frequency: "daily", rationale: "Restores range" },
    ],
    cautions: [],
    stopIf: ["Pain increases"],
  },
};

async function mockChat(page: Page) {
  let n = 0;
  await page.route("**/api/chat", async (route) => {
    n += 1;
    const body =
      n === 1
        ? { kind: "question", message: "How long ago did it start?", askedSlotIds: ["onset"] }
        : plan;
    await route.fulfill({ json: body });
  });
}

test("consult from list pick to exercise plan", async ({ page }) => {
  await mockChat(page);
  await page.goto("/");
  await expect(page.getByText(DISCLAIMER)).toBeVisible();

  await page.getByLabel("Muscle").selectOption({ label: "Hamstrings" });
  await page.getByLabel("Side").selectOption({ label: "Left" });
  await expect(page.getByRole("heading", { name: "Left hamstrings" })).toBeVisible();

  const input = page.getByLabel("Describe your pain");
  await input.fill("It twinged when I sprinted");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText("How long ago did it start?")).toBeVisible();
  await expect(page.getByText(DISCLAIMER)).toBeVisible();

  await input.fill("Yesterday");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText("Standing hamstring stretch")).toBeVisible();
  await expect(page.getByText("Hamstring isometric heel dig")).toBeVisible();
  await expect(page.getByText(DISCLAIMER)).toBeVisible();
  await expect(input).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Skip to exercises" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Start over" })).toBeVisible();
});

test("changing the muscle clears the conversation", async ({ page }) => {
  await mockChat(page);
  await page.goto("/");
  await page.getByLabel("Muscle").selectOption({ label: "Hamstrings" });
  await page.getByLabel("Describe your pain").fill("It twinged");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText("How long ago did it start?")).toBeVisible();

  await page.getByLabel("Muscle").selectOption({ label: "Calf" });
  await expect(page.locator(".messages li")).toHaveCount(0);
  await expect(page.getByText("How long ago did it start?")).toHaveCount(0);
});
