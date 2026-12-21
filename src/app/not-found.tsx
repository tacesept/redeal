import Link from "next/link";
import { Empty } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="container page-space">
      <Empty title="This page is unavailable">
        <p>The page or listing may no longer be available.</p>
        <Link href="/" className="button">
          Browse deals
        </Link>
      </Empty>
    </div>
  );
}
