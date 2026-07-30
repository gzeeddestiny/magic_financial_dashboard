import { loadFinancialSnapshot } from "../src/lib/financial-data";
import { computeKpis } from "../src/lib/financial";

async function main() {
  const snapshot = await loadFinancialSnapshot();
  const kpis = computeKpis(snapshot);
  const issueCounts = Object.fromEntries(
    [...new Set(snapshot.health.issues.map((issue) => issue.code))].map((code) => [
      code,
      snapshot.health.issues.filter((issue) => issue.code === code).length,
    ]),
  );
  const criticalIssues = snapshot.health.issues.filter((issue) => issue.severity === "critical").length;
  console.log(JSON.stringify({
  fetchedAt: snapshot.health.fetchedAt,
  period: snapshot.period,
  dataHealth: snapshot.health.status,
  issues: snapshot.health.issues.length,
  receivableRows: snapshot.receivables.length,
  outstandingAR: kpis.outstandingAR,
  billedRevenue: kpis.billedRevenue,
  collectedRevenue: kpis.collectedRevenue,
  expenses: kpis.totalExpenses,
  managementProfit: kpis.managementProfit,
  cashAsOf: kpis.cashAsOf,
  cashStale: kpis.cashStale,
  criticalIssues,
  issueCounts,
  }, null, 2));

  if (process.argv.includes("--strict") && snapshot.health.status !== "PASS") {
    console.error("Release blocked: Data Health ต้องเป็น PASS");
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
