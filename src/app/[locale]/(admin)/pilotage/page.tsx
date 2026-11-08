"use client";
import { useCallback, useState } from "react";
import dynamic from "next/dynamic";
import { useSelector } from "react-redux";
import { useTranslations } from "next-intl";
import type { RootState } from "@/lib/store";
import { useGetCompaniesInfiniteInfiniteQuery } from "@/lib/services/companyApi";
import InfiniteSelect from "@/components/form/InfiniteSelect";
import PageHeader from "@/components/common/PageHeader";
import DatePicker from "@/components/form/date-picker";
import {
  useGetPilotageOverviewQuery,
  useGetPilotageRecruitmentQuery,
  useGetPilotageTeamQuery,
  useGetPilotageClientsQuery,
  useGetPilotageCrmQuery,
  useGetPilotageAlertsQuery,
  useGetPilotageIntegrationsQuery,
  type PilotageParams,
} from "@/lib/services/pilotageApi";

const PRESETS: { id: string; days: number | null }[] = [
  { id: "7d", days: 7 },
  { id: "30d", days: 30 },
  { id: "3m", days: 90 },
  { id: "12m", days: 365 },
  { id: "all", days: null },
];

const fmt = (d: Date) => d.toISOString().slice(0, 10);
const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });
const BRAND = "#3B82F6";
const PALETTE = ["#3B82F6", "#64748B", "#22C55E", "#F59E0B", "#EF4444", "#8B5CF6", "#06B6D4"];

const TABS = ["overview", "recruitment", "team", "clients", "crm", "alerts", "integrations"] as const;
type Tab = (typeof TABS)[number];

function KpiCard({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="gw-card p-5">
      <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--text-3)" }}>{label}</p>
      <p className="mt-2 text-3xl font-bold tracking-tight" style={{ color: "var(--text)" }}>{value ?? "-"}</p>
    </div>
  );
}

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="gw-card p-5">
      <h3 className="mb-4 text-sm font-semibold text-gray-800 dark:text-white">{title}</h3>
      {children}
    </div>
  );
}

function SimpleTable({ columns, rows }: { columns: string[]; rows: (string | number)[][] }) {
  if (rows.length === 0) return <p className="text-sm text-gray-400">-</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs font-semibold uppercase tracking-wide text-gray-400">
            {columns.map((c) => (
              <th key={c} className="pb-2 pe-4">{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-t border-gray-100 dark:border-gray-800">
              {row.map((cell, j) => (
                <td key={j} className="py-2 pe-4 text-gray-700 dark:text-gray-300">{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DonutChart({ title, rows, getLabel }: { title: string; rows?: { status: string; count: number }[]; getLabel?: (s: string) => string }) {
  if (!rows || rows.length === 0) return null;
  return (
    <ChartCard title={title}>
      <ReactApexChart
        type="donut"
        height={260}
        series={rows.map((r) => r.count)}
        options={{
          labels: rows.map((r) => (getLabel ? getLabel(r.status) : r.status)),
          colors: PALETTE,
          legend: { position: "bottom", labels: { colors: "#9ca3af" } },
          dataLabels: { enabled: true },
          stroke: { width: 0 },
        }}
      />
    </ChartCard>
  );
}

function BarChart({ title, items, seriesName }: { title: string; items?: { name: string; value: number }[]; seriesName: string }) {
  if (!items || items.length === 0) return null;
  return (
    <ChartCard title={title}>
      <ReactApexChart
        type="bar"
        height={260}
        series={[{ name: seriesName, data: items.map((t) => t.value || 0) }]}
        options={{
          chart: { toolbar: { show: false }, fontFamily: "inherit" },
          colors: [BRAND],
          plotOptions: { bar: { horizontal: true, borderRadius: 6, barHeight: "55%" } },
          dataLabels: { enabled: false },
          xaxis: { categories: items.map((t) => t.name), labels: { style: { colors: "#9ca3af" }, formatter: (v: string) => String(Math.round(Number(v))) }, min: 0 },
          yaxis: { labels: { style: { colors: "#9ca3af" } } },
          grid: { borderColor: "#f1f5f9", strokeDashArray: 4 },
        }}
      />
    </ChartCard>
  );
}

export default function PilotagePage() {
  const t = useTranslations("pilotage");
  const currentUser = useSelector((s: RootState) => s.auth.user);
  const isSuperAdminUser = currentUser?.role?.code === "super_admin";

  const [tab, setTab] = useState<Tab>("overview");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [companyFilter, setCompanyFilter] = useState("");
  const [activePreset, setActivePreset] = useState<string>("all");
  const [pickerKey, setPickerKey] = useState(0);

  const params: PilotageParams = {
    startDate: startDate || undefined,
    endDate: endDate || undefined,
    companyId: companyFilter || undefined,
  };

  const handleRangeChange = useCallback((dates: Date[]) => {
    if (dates.length === 2) {
      setStartDate(fmt(dates[0]));
      setEndDate(fmt(dates[1]));
      setActivePreset("");
    } else if (dates.length === 0) {
      setStartDate("");
      setEndDate("");
    }
  }, []);

  const applyPreset = (p: { id: string; days: number | null }) => {
    setActivePreset(p.id);
    if (p.days === null) {
      setStartDate("");
      setEndDate("");
    } else {
      const end = new Date();
      const start = new Date();
      start.setDate(start.getDate() - p.days);
      setStartDate(fmt(start));
      setEndDate(fmt(end));
    }
    setPickerKey((k) => k + 1);
  };

  const Filters = (
    <div className="mb-6 flex flex-wrap items-center gap-2 gw-card p-3">
      <div className="inline-flex flex-wrap gap-1 rounded-xl bg-gray-50 p-1 dark:bg-gray-800/40">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            onClick={() => applyPreset(p)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
              activePreset === p.id ? "bg-white text-brand-600 shadow-sm dark:bg-gray-900 dark:text-brand-400" : "text-gray-500 hover:text-gray-700 dark:text-gray-400"
            }`}
          >
            {t(`filters.presets.${p.id}`)}
          </button>
        ))}
      </div>
      <div className="ms-auto flex flex-wrap items-center gap-2">
        {isSuperAdminUser && (
          <div className="w-[240px]">
            <InfiniteSelect
              label=""
              value={companyFilter}
              onChange={(value) => setCompanyFilter(value)}
              useInfiniteQuery={useGetCompaniesInfiniteInfiniteQuery}
              itemLabelKey="name"
              itemValueKey="id"
              placeholder={t("filters.companyPlaceholder")}
              emptyMessage={t("filters.companyEmpty")}
            />
          </div>
        )}
        <div className="w-[260px]">
          <DatePicker
            key={pickerKey}
            id="pilotage-date-range"
            mode="range"
            placeholder={t("filters.dateRangePlaceholder")}
            defaultDate={startDate && endDate ? [startDate, endDate] : undefined}
            onChange={handleRangeChange}
          />
        </div>
      </div>
    </div>
  );

  const Tabs = (
    <div className="mb-6 inline-flex flex-wrap gap-1 rounded-xl bg-gray-50 p-1 dark:bg-gray-800/40">
      {TABS.map((tb) => (
        <button
          key={tb}
          onClick={() => setTab(tb)}
          className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
            tab === tb ? "bg-white text-brand-600 shadow-sm dark:bg-gray-900 dark:text-brand-400" : "text-gray-500 hover:text-gray-700 dark:text-gray-400"
          }`}
        >
          {t(`tabs.${tb}`)}
        </button>
      ))}
    </div>
  );

  return (
    <div>
      <PageHeader title={t("title")} description={t("subtitle")} />
      {Filters}
      {Tabs}
      {tab === "overview" && <OverviewTab params={params} />}
      {tab === "recruitment" && <RecruitmentTab params={params} />}
      {tab === "team" && <TeamTab params={params} />}
      {tab === "clients" && <ClientsTab params={params} />}
      {tab === "crm" && <CrmTab params={params} />}
      {tab === "alerts" && <AlertsTab params={params} />}
      {tab === "integrations" && <IntegrationsTab params={params} />}
    </div>
  );
}

function Unavailable() {
  const t = useTranslations("pilotage");
  return <p className="gw-card p-5 text-sm text-gray-400">{t("unavailable")}</p>;
}

function OverviewTab({ params }: { params: PilotageParams }) {
  const t = useTranslations("pilotage");
  const { data, isLoading } = useGetPilotageOverviewQuery(params);
  if (isLoading) return null;
  if (!data) return <Unavailable />;
  const totals = data.totals || {};
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label={t("overview.clientsActive")} value={totals.clients} />
        <KpiCard label={t("overview.requestsActive")} value={totals.recruitmentRequests} />
        <KpiCard label={t("overview.applicationsActive")} value={totals.applications} />
        {data.alerts && (
          <>
            <KpiCard label={t("overview.requestsOverdue")} value={data.alerts.requestsOverdue} />
          </>
        )}
      </div>
      {data.alerts && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <KpiCard label={t("overview.requestsWithoutResponsible")} value={data.alerts.requestsWithoutResponsible} />
          <KpiCard label={t("overview.requestsWithoutApplications")} value={data.alerts.requestsWithoutApplications} />
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <DonutChart title={t("recruitment.byStatusTitle")} rows={data.requestsByStatus} />
        {data.topClients && data.topClients.length > 0 && (
          <BarChart
            title={t("clients.columns.client")}
            seriesName={t("clients.columns.requests")}
            items={data.topClients.map((c) => ({ name: c.name, value: c.requestsCount || c.clientsCount || 0 }))}
          />
        )}
      </div>
    </div>
  );
}

function RecruitmentTab({ params }: { params: PilotageParams }) {
  const t = useTranslations("pilotage");
  const { data, isLoading } = useGetPilotageRecruitmentQuery(params);
  if (isLoading) return null;
  if (!data?.available) return <p className="gw-card p-5 text-sm text-gray-400">{t("recruitment.notAvailable")}</p>;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label={t("recruitment.requestsCreated")} value={data.requestsCreated} />
        <KpiCard label={t("recruitment.requestsFilled")} value={data.requestsFilled} />
        <KpiCard label={t("recruitment.avgDaysToFill")} value={data.avgDaysToFill ?? "-"} />
        <KpiCard label={t("recruitment.requestsAbandoned")} value={data.requestsAbandoned} />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <DonutChart title={t("recruitment.byStatusTitle")} rows={data.requestsByStatus} />
        <ChartCard title={t("recruitment.applicationsPerRequestTitle")}>
          <SimpleTable
            columns={[t("recruitment.columns.request"), t("recruitment.columns.count")]}
            rows={(data.applicationsPerRequest || []).map((r) => [r.title, r.applicationsCount])}
          />
        </ChartCard>
      </div>
      {data.stepTransitions && data.stepTransitions.length > 0 && (
        <ChartCard title={t("recruitment.stepTransitionsTitle")}>
          <SimpleTable
            columns={[t("recruitment.columns.from"), t("recruitment.columns.to"), t("recruitment.columns.transitions")]}
            rows={data.stepTransitions.map((s) => [s.from || "-", s.to || "-", s.count])}
          />
        </ChartCard>
      )}
    </div>
  );
}

function TeamTab({ params }: { params: PilotageParams }) {
  const t = useTranslations("pilotage");
  const { data, isLoading } = useGetPilotageTeamQuery(params);
  if (isLoading) return null;
  if (!data?.available) return <Unavailable />;
  if (data.personal) {
    return (
      <div className="space-y-4">
        <p className="text-xs text-gray-400">{t("team.personalNotice")}</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard label={t("team.columns.requestsAssigned")} value={data.requestsAssigned} />
          <KpiCard label={t("team.columns.applicationsAssigned")} value={data.applicationsAssigned} />
          <KpiCard label={t("team.columns.requestsFilled")} value={data.requestsFilledByCurrentResponsible} />
          <KpiCard label={t("team.columns.interviews")} value={data.interviewsCompleted} />
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <p className="text-xs text-gray-400">{t("team.note")}</p>
      <ChartCard title={t("tabs.team")}>
        <SimpleTable
          columns={[
            t("team.columns.member"),
            t("team.columns.requestsAssigned"),
            t("team.columns.applicationsAssigned"),
            t("team.columns.requestsFilled"),
            t("team.columns.interviews"),
          ]}
          rows={(data.members || []).map((m) => [
            m.name || "-",
            m.requestsAssigned,
            m.applicationsAssigned,
            m.requestsFilledByCurrentResponsible,
            m.interviewsCompleted,
          ])}
        />
      </ChartCard>
    </div>
  );
}

function ClientsTab({ params }: { params: PilotageParams }) {
  const t = useTranslations("pilotage");
  const { data, isLoading } = useGetPilotageClientsQuery(params);
  if (isLoading) return null;
  if (!data?.available) return <Unavailable />;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <KpiCard label={t("clients.clientsWithActivity")} value={data.clientsWithActivity} />
        <KpiCard label={t("clients.top5Concentration")} value={data.top5ClientsConcentrationPercent != null ? `${data.top5ClientsConcentrationPercent}%` : "-"} />
      </div>
      <ChartCard title={t("tabs.clients")}>
        <SimpleTable
          columns={[t("clients.columns.client"), t("clients.columns.requests"), t("clients.columns.active"), t("clients.columns.filled")]}
          rows={(data.byClient || []).map((c) => [c.name, c.requestsCount, c.activeCount, c.filledCount])}
        />
      </ChartCard>
    </div>
  );
}

function CrmTab({ params }: { params: PilotageParams }) {
  const t = useTranslations("pilotage");
  const { data, isLoading } = useGetPilotageCrmQuery(params);
  if (isLoading) return null;
  if (!data?.available) return <Unavailable />;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label={t("crm.openDeals")} value={data.totalOpenCount} />
        <KpiCard label={t("crm.wonDeals")} value={data.wonCount} />
        <KpiCard label={t("crm.conversionRate")} value={data.conversionRate != null ? `${data.conversionRate}%` : "-"} />
        <KpiCard label={t("crm.avgCycle")} value={data.avgSalesCycleDays} />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <KpiCard label={t("crm.newProspects")} value={data.newProspectsInPeriod} />
        <KpiCard label={t("crm.dealsWithoutNextAction")} value={data.dealsWithoutNextAction} />
        <KpiCard label={t("crm.prospectsWithoutFollowUp")} value={data.prospectsWithoutFollowUp30d} />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <BarChart
          title={t("crm.activityByTypeTitle")}
          seriesName={t("crm.activityByTypeTitle")}
          items={(data.activityByType || []).map((a) => ({ name: a.type, value: a.count }))}
        />
        {data.topResponsibles && data.topResponsibles.length > 0 && (
          <ChartCard title={t("crm.topResponsiblesTitle")}>
            <SimpleTable columns={["", t("crm.wonDeals")]} rows={data.topResponsibles.map((r) => [r.name, r.wonCount])} />
          </ChartCard>
        )}
      </div>
    </div>
  );
}

function AlertsTab({ params }: { params: PilotageParams }) {
  const t = useTranslations("pilotage");
  const { data, isLoading } = useGetPilotageAlertsQuery(params);
  if (isLoading) return null;
  if (!data?.available) return <Unavailable />;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <KpiCard label={t("alerts.requestsOverdue")} value={data.requestsOverdue} />
      <KpiCard label={t("alerts.requestsWithoutResponsible")} value={data.requestsWithoutResponsible} />
      <KpiCard label={t("alerts.requestsWithoutApplications")} value={data.requestsWithoutApplications} />
      <KpiCard label={t("alerts.applicationsWithoutRecentAction")} value={data.applicationsWithoutRecentAction} />
      <KpiCard label={t("alerts.crmOverdueTasks")} value={data.crmOverdueTasks} />
      <KpiCard label={t("alerts.crmDealsWithoutNextAction")} value={data.crmDealsWithoutNextAction} />
    </div>
  );
}

function IntegrationsTab({ params }: { params: PilotageParams }) {
  const t = useTranslations("pilotage");
  const { data, isLoading } = useGetPilotageIntegrationsQuery(params);
  if (isLoading) return null;
  if (!data?.available) return <Unavailable />;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <KpiCard label={t("integrations.trialEndingSoon")} value={data.trialPeriodsEndingSoon} />
        <KpiCard
          label={t("integrations.successRate")}
          value={data.trialSuccessRate?.ratePercent != null ? `${data.trialSuccessRate.ratePercent}%` : "-"}
        />
      </div>
      <DonutChart title={t("integrations.byStatusTitle")} rows={data.byStatus} />
    </div>
  );
}
