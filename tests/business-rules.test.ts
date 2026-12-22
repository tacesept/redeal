import { describe, expect, it } from "vitest";
import { canReviewShop } from "../src/lib/moderation";
import { productInput, shopInput } from "../src/lib/validation";
import {
  discountLabel,
  discountPercent,
  formatMMK,
  mapsDirections,
  parseYangonInput,
  toYangonInput,
} from "../src/lib/utils";

const food = {
  name: "Butter croissant",
  description: "",
  category: "Bakery",
  type: "FOOD",
  originalPrice: "15000",
  discountedPrice: "9000",
  quantity: "3",
  expiresAt: "2099-11-21T17:45",
};

describe("listing validation", () => {
  it("validates whole MMK prices and computes the discount", () => {
    expect(productInput.parse(food).originalPrice).toBe(15000);
    expect(discountPercent(15000, 9000)).toBe(40);
    expect(formatMMK(9000)).toBe("9,000 MMK");
    for (const discountedPrice of ["0", "15000", "19000", "100.5"]) {
      expect(productInput.safeParse({ ...food, discountedPrice }).success).toBe(
        false,
      );
    }
  });

  it("requires future food expiry and permits goods with no expiry", () => {
    expect(productInput.safeParse({ ...food, expiresAt: "" }).success).toBe(
      false,
    );
    expect(
      productInput.safeParse({ ...food, expiresAt: "2020-01-01T12:00" })
        .success,
    ).toBe(false);
    expect(
      productInput.safeParse({
        ...food,
        category: "Household goods",
        type: "GOODS",
        expiresAt: "2020-01-01T12:00",
      }).success,
    ).toBe(false);
    expect(
      productInput.parse({
        ...food,
        category: "Household goods",
        type: "GOODS",
        quantity: "0",
        expiresAt: "",
      }),
    ).toMatchObject({ quantity: 0, expiresAt: null });
    expect(productInput.safeParse({ ...food, quantity: "-1" }).success).toBe(
      false,
    );
  });

  it("rejects contradictory submitted product categories and types", () => {
    const bakeryGoods = productInput.safeParse({
      ...food,
      type: "GOODS",
      expiresAt: "",
      needsClassificationCorrection: true,
    });
    expect(bakeryGoods.success).toBe(false);
    expect(bakeryGoods.error?.issues[0]?.path).toEqual(["type"]);
    expect(
      productInput.safeParse({ ...food, category: "Personal care" }).success,
    ).toBe(false);
    expect(
      productInput.safeParse({ ...food, category: "Groceries" }).success,
    ).toBe(true);
    expect(
      productInput.safeParse({
        ...food,
        category: "Groceries",
        type: "GOODS",
        expiresAt: "",
      }).success,
    ).toBe(true);
  });

  it("validates Yangon date input and converts it consistently to UTC", () => {
    const date = parseYangonInput("2099-11-21T17:45");
    expect(date?.toISOString()).toBe("2099-11-21T11:15:00.000Z");
    expect(toYangonInput(date!)).toBe("2099-11-21T17:45");
    expect(parseYangonInput("2099-02-30T10:00")).toBeNull();
  });
});

describe("shop verification and location", () => {
  const shop = {
    name: "Demo shop",
    description: "A Yangon shop",
    category: "Grocery",
    phone: "09 000 000 011",
    township: "Sanchaung",
    address: "123 Padonmar Street",
    latitude: "16.8028",
    longitude: "96.1309",
    hours: "",
  };

  it("validates townships and coordinates and constructs Google Maps links", () => {
    const parsed = shopInput.parse(shop);
    expect(mapsDirections(parsed.latitude, parsed.longitude)).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=16.8028,96.1309",
    );
    expect(shopInput.safeParse({ ...shop, township: "Hledan" }).success).toBe(
      false,
    );
    expect(shopInput.safeParse({ ...shop, latitude: "" }).success).toBe(false);
    expect(shopInput.safeParse({ ...shop, longitude: "100.00" }).success).toBe(
      false,
    );
  });

  it("requires resubmission after rejection and permits ordinary restoration only without an active correction requirement", () => {
    const shop = { requiresCorrections: false, correctionStatus: null };
    expect(canReviewShop({ ...shop, status: "PENDING" }, "APPROVED")).toBe(
      true,
    );
    expect(canReviewShop({ ...shop, status: "PENDING" }, "REJECTED")).toBe(
      true,
    );
    expect(canReviewShop({ ...shop, status: "REJECTED" }, "APPROVED")).toBe(
      false,
    );
    expect(canReviewShop({ ...shop, status: "APPROVED" }, "SUSPENDED")).toBe(
      true,
    );
    expect(canReviewShop({ ...shop, status: "SUSPENDED" }, "APPROVED")).toBe(
      true,
    );
    expect(
      canReviewShop(
        { ...shop, status: "SUSPENDED", requiresCorrections: true },
        "APPROVED",
      ),
    ).toBe(false);
    for (const correctionStatus of ["AWAITING_REVIEW", "REJECTED"] as const) {
      expect(
        canReviewShop(
          { ...shop, status: "SUSPENDED", correctionStatus },
          "APPROVED",
        ),
      ).toBe(false);
    }
  });
});

describe("discount display", () => {
  it.each([
    [15000, 9000, "40% OFF"],
    [10000, 9999, "Less than 1% off"],
    [1000, 991, "Less than 1% off"],
    [100, 99, "1% OFF"],
    [2, 1, "50% OFF"],
    [2000000000, 1, "99% OFF"],
    [200, 1, "99% OFF"],
    [100, 1, "99% OFF"],
  ])(
    "formats an actual discount consistently",
    (original, discounted, label) => {
      expect(discountLabel(original, discounted)).toBe(label);
    },
  );

  it.each([
    [0, 1],
    [1, 0],
    [50, 50],
    [50, 51],
    [50, -1],
    [10.5, 5],
    [Infinity, 1],
    [50, NaN],
  ])("omits an invalid discount", (original, discounted) =>
    expect(discountLabel(original, discounted)).toBeNull(),
  );

  it("formats whole kyat consistently", () => {
    expect([1, 1000, 9000, 15000, 2000000000].map(formatMMK)).toEqual([
      "1 MMK",
      "1,000 MMK",
      "9,000 MMK",
      "15,000 MMK",
      "2,000,000,000 MMK",
    ]);
  });
});
