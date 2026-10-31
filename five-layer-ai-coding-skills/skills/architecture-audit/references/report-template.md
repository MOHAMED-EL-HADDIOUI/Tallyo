# Architecture Audit Report

## 1. Executive summary
- Overall assessment: COMPLIANT / PARTIALLY COMPLIANT / NON-COMPLIANT / INCONCLUSIVE
- Scope reviewed:
- Total confirmed findings by severity:
- Major limitations:

## 2. Architecture map
| Layer | Actual modules/directories | Key responsibility | Notes |
|---|---|---|---|
| Frontend | | | |
| API | | | |
| Business Services | | | |
| Data Access | | | |
| Database | | | |

```mermaid
flowchart TD
  F[Frontend] --> A[API]
  A --> S[Business Services]
  S --> D[Data Access Layer]
  D --> DB[(Database)]
```

Adapt this diagram to the real repository and record justified entry-point/infrastructure exceptions.

## 3. Findings
For each finding:
- **ID / severity / status:**
- **Rule violated:**
- **Evidence:** `path/to/file.ext:line-line`
- **Observed flow:**
- **Impact:**
- **Recommended remediation:**
- **Regression test or guardrail:**

## 4. Compliance matrix
| ID | Rule | Evidence | Status (PASS/FAIL/UNKNOWN/NOT APPLICABLE) | Severity | Remediation or reason |
|---|---|---|---|---|---|

## 5. Verification performed
| Command/check | Actual result | Notes |
|---|---|---|

## 6. Confirmed exceptions
| Exception | File/module | Why needed | Scope limit / guardrail |
|---|---|---|---|

## 7. Remaining risks and unknowns

## 8. Recommended remediation order

## 9. Files created or changed by the audit
