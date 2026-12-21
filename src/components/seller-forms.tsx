import { saveProduct, saveShop } from "@/app/seller/actions";
import { shopCategories, productCategories } from "@/data/options";
import { townships } from "@/data/townships";
import type { products, shops } from "@/db/schema";
import { toYangonInput } from "@/lib/utils";
import { ActionForm } from "./action-form";
import { Coordinates } from "./coordinates";
import { Field, Photo, Select } from "./ui";

export function ShopForm({ shop }: { shop?: typeof shops.$inferSelect }) {
  return (
    <div className="panel">
      <ActionForm
        action={saveShop.bind(null, shop?.updatedAt.getTime() ?? null)}
        label={
          shop?.status === "REJECTED"
            ? "Resubmit for review"
            : shop
              ? "Save shop"
              : "Submit for review"
        }
      >
        <Field label="Shop name">
          <input
            name="name"
            defaultValue={shop?.name}
            required
            maxLength={100}
          />
        </Field>
        <div className="field-grid">
          <Field label="Shop category">
            <Select
              name="category"
              options={shopCategories}
              value={shop?.category}
              placeholder="Choose a category"
              required
            />
          </Field>
          <Field label="Contact phone">
            <input
              name="phone"
              type="tel"
              defaultValue={shop?.phone}
              required
              maxLength={25}
            />
          </Field>
        </div>
        <Field label="Shop description">
          <textarea
            name="description"
            defaultValue={shop?.description}
            required
            maxLength={1000}
          />
        </Field>
        <div className="field-grid">
          <Field label="Township">
            <Select
              name="township"
              options={townships}
              value={shop?.township}
              placeholder="Choose a township"
              required
            />
          </Field>
          <Field label="Full address">
            <input
              name="address"
              defaultValue={shop?.address}
              required
              maxLength={240}
            />
          </Field>
        </div>
        <Coordinates lat={shop?.latitude} lng={shop?.longitude} />
        <Field label="Opening hours (optional)">
          <input
            name="hours"
            defaultValue={shop?.hours ?? ""}
            placeholder="Monday–Saturday, 8 AM–6 PM"
            maxLength={240}
          />
        </Field>
        {shop && (
          <Photo src={shop.photo} alt={shop.name} className="form-photo" />
        )}
        <Field
          label={shop ? "Replace shop photo (optional)" : "Shop photo"}
          help="JPEG, PNG, or WebP, up to 2 MB."
        >
          <input
            name="photo"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            required={!shop}
          />
        </Field>
      </ActionForm>
    </div>
  );
}

export function ProductForm({
  product,
}: {
  product?: typeof products.$inferSelect;
}) {
  return (
    <div className="panel">
      <ActionForm
        action={saveProduct.bind(
          null,
          product?.id ?? null,
          product?.updatedAt.getTime() ?? null,
        )}
        label={product ? "Save listing" : "Create listing"}
      >
        <Field label="Product name">
          <input
            name="name"
            defaultValue={product?.name}
            required
            maxLength={100}
          />
        </Field>
        <div className="field-grid">
          <Field label="Category">
            <Select
              name="category"
              options={productCategories}
              value={product?.category}
              placeholder="Choose a category"
              required
            />
          </Field>
          <Field label="Product type">
            <select name="type" defaultValue={product?.type ?? "FOOD"}>
              <option value="FOOD">Food</option>
              <option value="GOODS">Goods</option>
            </select>
          </Field>
        </div>
        <Field label="Description">
          <textarea
            name="description"
            defaultValue={product?.description}
            maxLength={1500}
          />
        </Field>
        <div className="field-grid">
          <Field label="Original price (MMK)">
            <input
              name="originalPrice"
              type="number"
              min={1}
              step={1}
              required
              defaultValue={product?.originalPrice}
            />
          </Field>
          <Field label="Discounted price (MMK)">
            <input
              name="discountedPrice"
              type="number"
              min={1}
              step={1}
              required
              defaultValue={product?.discountedPrice}
            />
          </Field>
          <Field label="Available quantity">
            <input
              name="quantity"
              type="number"
              min={0}
              step={1}
              required
              defaultValue={product?.quantity}
            />
          </Field>
        </div>
        <Field
          label="Expiry date and time (Yangon)"
          help="Required for food. Use Yangon time."
        >
          <input
            name="expiresAt"
            type="datetime-local"
            defaultValue={
              product?.expiresAt ? toYangonInput(product.expiresAt) : ""
            }
          />
        </Field>
        {product && (
          <Photo
            src={product.photo}
            alt={product.name}
            className="form-photo"
          />
        )}
        <Field
          label={product ? "Replace product photo (optional)" : "Product photo"}
          help="JPEG, PNG, or WebP, up to 2 MB."
        >
          <input
            name="photo"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            required={!product}
          />
        </Field>
        {product?.status === "HIDDEN" && (
          <p className="notice">This listing remains hidden after editing.</p>
        )}
      </ActionForm>
    </div>
  );
}
