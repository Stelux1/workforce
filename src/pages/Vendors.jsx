import PageHeader from "@/components/shared/PageHeader";
import VendorDirectory from "@/components/vendors/VendorDirectory";
import { useLang } from "@/lib/LanguageContext";
import { pageTitle } from "@/lib/pageTitles";

export default function Vendors() {
  const { lang } = useLang();
  return (
    <div className="space-y-6">
      <PageHeader title={pageTitle("Vendors", lang)} />
      <VendorDirectory />
    </div>
  );
}
