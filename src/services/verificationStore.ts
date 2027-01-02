/**
 * OpenAgent Atlas — Verification Report Persistence
 *
 * Stores verification reports separately from raw discovery entries in
 * browser localStorage so discovery never implies verification.
 */

import type { VerificationReport } from '../types/wwaw';
import { readLocalJson, writeLocalJson } from './storage';

const VERIFICATION_STORAGE_KEY = 'openagent_atlas_verifications_v1';

export function listVerificationReports(): Record<string, VerificationReport> {
  return readLocalJson<Record<string, VerificationReport>>(VERIFICATION_STORAGE_KEY, {});
}

export function getVerificationReport(idOrUrl: string): VerificationReport | null {
  const all = listVerificationReports();
  if (all[idOrUrl]) return all[idOrUrl];
  const byTarget = Object.values(all).find((r) => r.targetUrl === idOrUrl);
  return byTarget ?? null;
}

export function saveVerificationReport(report: VerificationReport): void {
  const all = listVerificationReports();
  all[report.id] = report;
  writeLocalJson(VERIFICATION_STORAGE_KEY, all);
}
