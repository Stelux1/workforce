import PageHeader from "@/components/shared/PageHeader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import VendorDirectory from "@/components/vendors/VendorDirectory";
import WorkerSuppliers from "@/components/vendors/WorkerSuppliers";
import { useLang } from "@/lib/LanguageContext";
import { pick } from "@/lib/translations";
import { pageTitle } from "@/lib/pageTitles";

export default function Vendors() {
  const { lang } = useLang();
  return (
    <div className="space-y-6">
      <PageHeader title={pageTitle("Vendors", lang)} />
      <Tabs defaultValue="directory">
        <TabsList>
          <TabsTrigger value="directory">{pageTitle("Vendors", lang)}</TabsTrigger>
          <TabsTrigger value="suppliers">{pick(lang, "Worker suppliers", "Podizvođači za radnike", "Dodávatelia pracovníkov")}</TabsTrigger>
        </TabsList>
        <TabsContent value="directory" className="mt-6"><VendorDirectory /></TabsContent>
        <TabsContent value="suppliers" className="mt-6"><WorkerSuppliers /></TabsContent>
      </Tabs>
    </div>
  );
}
