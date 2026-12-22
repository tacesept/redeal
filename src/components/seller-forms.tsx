import { photoPath } from "@/lib/photo-path";
import { saveProduct, saveShop } from "@/app/seller/actions";
import { shopCategories } from "@/data/options";
import { townships } from "@/data/townships";
import type { products, shops } from "@/db/schema";
import { toYangonInput } from "@/lib/utils";
import { ActionForm } from "./action-form";
import { Coordinates } from "./coordinates";
import { ProductClassificationFields } from "./product-classification-fields";
import { Field, Photo, Select } from "./ui";

export function ShopForm({ shop }: { shop?: typeof shops.$inferSelect }) {
  const details = shop?.proposedCorrection?.details ?? shop;
  const suspended = shop?.status === "SUSPENDED";

  return (
    <div className="panel">
      <ActionForm
        action={saveShop.bind(null, shop?.updatedAt.getTime() ?? null)}
        label={
          suspended
            ? "Submit for re-verification"
            : shop?.status === "REJECTED"
              ? "Resubmit for review"
              : shop
                ? "Save shop"
                : "Submit for review"
        }
      >
        <Field label="Shop name">
          <input
            name="name"
            defaultValue={details?.name}
            required
            maxLength={100}
          />
        </Field>
        <div className="field-grid">
          <Field label="Shop category">
            <Select
              name="category"
              options={shopCategories}
              value={details?.category}
              placeholder="Choose a category"
              required
            />
          </Field>
          <Field label="Contact phone">
            <input
              name="phone"
              type="tel"
              defaultValue={details?.phone}
              required
              maxLength={25}
            />
          </Field>
        </div>
        <Field label="Shop description">
          <textarea
            name="description"
            defaultValue={details?.description}
            required
            maxLength={1000}
          />
        </Field>
        <div className="field-grid">
          <Field label="Township">
            <Select
              name="township"
              options={townships}
              value={details?.township}
              placeholder="Choose a township"
              required
            />
          </Field>
          <Field label="Full address">
            <input
              name="address"
              defaultValue={details?.address}
              required
              maxLength={240}
            />
          </Field>
        </div>
        <Coordinates lat={details?.latitude} lng={details?.longitude} />
        <Field label="Opening hours (optional)">
          <input
            name="hours"
            defaultValue={details?.hours ?? ""}
            placeholder="Monday–Saturday, 8 AM–6 PM"
            maxLength={240}
          />
        </Field>
        {details && shop && (
          <Photo
            src={photoPath(
              shop.proposedCorrection ? "correction" : "shop",
              shop.id,
              true,
              shop.updatedAt,
            )}
            alt={details.name}
            className="form-photo"
          />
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
        {suspended && (
          <Field label="Explanation of corrections (optional)">
            <textarea
              name="correctionExplanation"
              maxLength={1000}
              defaultValue={shop.proposedCorrection?.explanation ?? ""}
            />
          </Field>
        )}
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
        <ProductClassificationFields
          initialCategory={product?.category}
          initialType={product?.type}
        />
        {product?.needsClassificationCorrection && (
          <p className="notice">
            Update the category, type, or expiry to make this listing eligible
            again.
          </p>
        )}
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
            src={photoPath("product", product.id, true, product.updatedAt)}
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
