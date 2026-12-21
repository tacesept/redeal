"use client";

import { useState } from "react";
import {
  productCategories,
  productTypeByCategory,
  type ProductCategory,
  type ProductType,
} from "@/data/options";
import { Field } from "./ui";

export function ProductClassificationFields({
  initialCategory = "",
  initialType = "FOOD",
}: {
  initialCategory?: ProductCategory | "";
  initialType?: ProductType;
}) {
  const [category, setCategory] = useState(initialCategory);
  const [type, setType] = useState(initialType);
  const requiredType = category ? productTypeByCategory[category] : null;

  return (
    <div className="field-grid">
      <Field label="Category">
        <select
          name="category"
          value={category}
          onChange={(event) =>
            setCategory(event.target.value as ProductCategory | "")
          }
          required
        >
          <option value="">Choose a category</option>
          {productCategories.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      </Field>
      <Field label="Product type">
        <select
          name="type"
          value={requiredType ?? type}
          onChange={(event) => setType(event.target.value as ProductType)}
        >
          {requiredType !== "GOODS" && <option value="FOOD">Food</option>}
          {requiredType !== "FOOD" && <option value="GOODS">Goods</option>}
        </select>
      </Field>
    </div>
  );
}
