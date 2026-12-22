import { photoPath } from "@/lib/photo-path";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  Clock3,
  MapPin,
  Navigation,
  Package,
} from "lucide-react";
import type { products, shops } from "@/db/schema";
import {
  discountLabel,
  formatMMK,
  formatYangon,
  mapsDirections,
} from "@/lib/utils";
import { Photo } from "./ui";

type Product = typeof products.$inferSelect;
type Shop = typeof shops.$inferSelect;

export function Discount({ product }: { product: Product }) {
  const label = discountLabel(product.originalPrice, product.discountedPrice);
  return label ? <span className="discount">{label}</span> : null;
}

export function Prices({ product }: { product: Product }) {
  return (
    <div className="prices">
      <strong>{formatMMK(product.discountedPrice)}</strong>
      <del aria-label={`Original price ${formatMMK(product.originalPrice)}`}>
        {formatMMK(product.originalPrice)}
      </del>
    </div>
  );
}

export function ProductCard({
  product,
  shop,
}: {
  product: Product;
  shop: Shop;
}) {
  return (
    <article className="deal-card">
      <Link
        prefetch={false}
        href={`/products/${product.id}`}
        className="deal-link"
        aria-label={product.name}
      >
        <div className="deal-image">
          <Photo
            src={photoPath("product", product.id, false, product.updatedAt)}
            alt={product.name}
          />
          <Discount product={product} />
        </div>
        <div className="deal-body">
          <p className="deal-shop">
            <MapPin size={14} aria-hidden /> {shop.name} · {shop.township}
          </p>
          <h3>{product.name}</h3>
          <Prices product={product} />
          <div className="deal-meta">
            <span>
              <Package size={14} aria-hidden /> {product.quantity} left
            </span>
            {product.expiresAt && (
              <span>
                <Clock3 size={14} aria-hidden />{" "}
                <time dateTime={product.expiresAt.toISOString()}>
                  {formatYangon(product.expiresAt)}
                </time>
              </span>
            )}
            <ArrowUpRight className="deal-arrow" size={17} aria-hidden />
          </div>
        </div>
      </Link>
    </article>
  );
}

export function Directions({ shop }: { shop: Shop }) {
  return (
    <a
      className="button"
      href={mapsDirections(shop.latitude, shop.longitude)}
      target="_blank"
      rel="noopener noreferrer"
    >
      <Navigation size={17} aria-hidden /> Get Directions{" "}
      <ArrowUpRight size={15} aria-hidden />
    </a>
  );
}

export function MarketHero() {
  return (
    <section className="market-hero">
      <div className="hero-copy">
        <div className="hero-location">
          <MapPin size={14} aria-hidden /> Yangon, Myanmar
        </div>
        <h1>
          Good finds.
          <br />
          <em>Better prices.</em>
        </h1>
        <p>
          Discover discounts from local shops and pick up your finds in person.
        </p>
        <a className="hero-link" href="#deals">
          Explore deals <ArrowDownRight size={17} aria-hidden />
        </a>
      </div>
      <Photo
        src="/demo/market.jpg"
        alt="Fresh produce at a local market"
        className="hero-photo"
        eager
        sizes="(max-width: 680px) 100vw, 55vw"
      />
    </section>
  );
}
