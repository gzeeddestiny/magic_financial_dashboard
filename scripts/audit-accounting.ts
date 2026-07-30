import { accountingDocumentIssues, complianceIssues } from "../src/lib/accounting";
import { loadAccountingDashboard } from "../src/lib/accounting-data";

async function main() {
  const data = await loadAccountingDashboard("finance");
  const documentIssues = data.documents.flatMap((row) => accountingDocumentIssues(row).map((issue) => ({ ...issue, reference: row.accountingKey })));
  const filingIssues = data.compliance.flatMap((row) => complianceIssues(row).map((issue) => ({ ...issue, reference: row.complianceKey })));
  const issues = [...documentIssues, ...filingIssues];
  const byCode = Object.fromEntries([...new Set(issues.map((issue) => issue.code))].map((code) => [code, issues.filter((issue) => issue.code === code).length]));
  const critical = issues.filter((issue) => issue.severity === "critical");
  console.log(JSON.stringify({
    status: critical.length ? "FAIL" : issues.length ? "WARN" : "PASS",
    documents: data.documents.length, compliance: data.compliance.length,
    criticalIssues: critical.length, warningIssues: issues.length - critical.length,
    byCode, sampleCritical: critical.slice(0, 20), summary: data.summary,
  }, null, 2));
  if (process.argv.includes("--strict") && critical.length) {
    console.error("Release blocked: Accounting Control ยังมี critical issue");
    process.exitCode = 1;
  }
}

main().catch((error) => { console.error("Accounting audit failed", error); process.exitCode = 1; });
