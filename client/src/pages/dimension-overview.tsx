/**
 * Dimension Overview Page
 *
 * Generic page rendered at `/dimension/:id` that uses DimensionOverviewTemplate
 * to display a standardised view for any of the 8 life dimensions.
 *
 * The route is registered in App.tsx as:
 *   <Route path="/dimension/:id" component={DimensionOverviewPage} />
 */

import { Link, useRoute } from "wouter";
import { DimensionOverviewTemplate } from "@/components/DimensionOverviewTemplate";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import type { SwitchId } from "@/lib/switch-storage";
import { usePageMeta } from "@/hooks/use-page-meta";

const VALID_DIMENSION_IDS: SwitchId[] = [
  "body",
  "mind",
  "time",
  "purpose",
  "money",
  "relationships",
  "environment",
  "identity",
];

function isValidDimensionId(id: string): id is SwitchId {
  return VALID_DIMENSION_IDS.includes(id as SwitchId);
}

export default function DimensionOverviewPage() {
  usePageMeta("Dimension Overview", "Explore and assess your wellness dimensions.");
  const [, params] = useRoute("/dimension/:id");
  const id = params?.id ?? "";

  if (!isValidDimensionId(id)) {
    return (
      <div>
        <PageHeader title="Life dimension unavailable" showBack={false} />
        <div className="mx-auto max-w-xl space-y-4 px-4 py-6">
          <p className="text-sm text-muted-foreground">This link doesn’t match a life dimension. You can open Life areas to choose where to start.</p>
          <Button asChild variant="outline"><Link replace href="/my-life?view=areas">Open Life areas</Link></Button>
        </div>
      </div>
    );
  }

  return <DimensionOverviewTemplate dimensionId={id} />;
}
