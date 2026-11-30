import { useMemo } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import PageHeader from "@/components/shared/PageHeader";
import BillingOverviewPanel from "@/components/billing/BillingOverviewPanel";
import { useBillingLabels } from "@/components/billing/billingLabels";
import { useAuth } from "@/lib/AuthContext";
import { useLang } from "@/lib/LanguageContext";
import { pageTitle } from "@/lib/pageTitles";
import { readListParams } from "@/lib/listLinks";

export default function Clients() {
  const { T } = useBillingLabels();
  const { can } = useAuth();
  const { lang } = useLang();
  const [searchParams] = useSearchParams();
  const params = useMemo(() => readListParams(searchParams), [searchParams]);
  if (searchParams.get("tab") === "clients") return <Navigate to="/vendors" replace />;
  return (
    <div className="space-y-6">
      <PageHeader title={pageTitle("Clients", lang)} subtitle={T.pageSubtitle} />
      {can("billing.view") && <BillingOverviewPanel T={T} lang={lang} canManage={can("billing.manage")} params={params} />}
    </div>
  );
}
