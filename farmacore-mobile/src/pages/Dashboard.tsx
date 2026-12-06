import JsonPage from "../components/JsonPage";

export default function DashboardPage() {
  return <JsonPage title="Estado de FarmaCore" endpoint="/health" />;
}
