import { PublicAvailability } from "@/components/public-availability";
import { publicPageStamp } from "@/lib/public-page";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Search } from "lucide-react";
import { MarketHero, ProductCard } from "@/components/marketplace";
import { Empty, Field, Select } from "@/components/ui";
import { productCategories } from "@/data/options";
import { townships } from "@/data/townships";
import { marketplace } from "@/lib/marketplace";

export default async function Marketplace({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const stamp = publicPageStamp();
  const result = await marketplace(await searchParams);
  const { rows, q, township, category, page, next } = result;
  function pageLink(number: number) {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (township) params.set("township", township);
    if (category) params.set("category", category);
    if (number > 1) params.set("page", String(number));
    const query = params.toString();
    return `/${query ? `?${query}` : ""}#deals`;
  }

  return (
    <PublicAvailability
      {...stamp}
      expiries={rows.map(({ product }) => product.expiresAt?.getTime())}
    >
      <div className="container marketplace">
        <MarketHero />
        <section id="deals" aria-label="Marketplace listings">
          <form action="/#deals" className="market-filters" role="search">
            <Field label="Search deals">
              <div className="search-box">
                <Search size={18} aria-hidden />
                <input
                  name="q"
                  type="search"
                  maxLength={100}
                  defaultValue={q}
                  placeholder="Try croissants or coffee"
                />
              </div>
            </Field>
            <Field label="Township">
              <Select
                name="township"
                options={townships}
                value={township}
                placeholder="All townships"
              />
            </Field>
            <Field label="Category">
              <Select
                name="category"
                options={productCategories}
                value={category}
                placeholder="All categories"
              />
            </Field>
            <button type="submit" className="button">
              Find deals <ArrowRight size={16} aria-hidden />
            </button>
          </form>
          <div className="deals-heading">
            <div>
              <h2>{township ? `Deals in ${township}` : "Deals near you"}</h2>
              <p>Available now from Yangon shops</p>
            </div>
            {(q || township || category) && (
              <Link prefetch={false} href="/#deals" className="text-link">
                Clear filters
              </Link>
            )}
          </div>
          {rows.length ? (
            <div className="deal-grid">
              {rows.map(({ product, shop }) => (
                <ProductCard key={product.id} product={product} shop={shop} />
              ))}
            </div>
          ) : (
            <Empty title="No deals found">
              <p>Try a different search, township, or category.</p>
            </Empty>
          )}
          {(page > 1 || next) && (
            <nav aria-label="Page navigation" className="pagination">
              {page > 1 && (
                <Link
                  prefetch={false}
                  className="button secondary"
                  href={pageLink(page - 1)}
                >
                  <ArrowLeft size={16} aria-hidden /> Previous
                </Link>
              )}
              <span>Page {page}</span>
              {next && (
                <Link
                  prefetch={false}
                  className="button secondary"
                  href={pageLink(page + 1)}
                >
                  Next <ArrowRight size={16} aria-hidden />
                </Link>
              )}
            </nav>
          )}
        </section>
      </div>
    </PublicAvailability>
  );
}
