# Business Requirements — Project Management Module

**Document:** Business Requirement for Project Management Module  
**Purpose:** Authoritative reference for feature logic, validations, and workflow rules. **Consult this document before implementing or changing business logic.**

**Related docs:** [backend_connection.md](./backend_connection.md) (API wiring), [src/STRUCTURE.md](./src/STRUCTURE.md) (frontend structure)

---

## Roles (reference)

| Role | Abbreviation | Notes |
|------|--------------|-------|
| Project Reviewer | PR | Initiates registration, reviews plans/documents |
| Project Planner | PP | Prepares implementation plan, execution updates |
| Project Coordinator / Approver | PCA | Recommendations by category (SDMM / IDMM / DICT) |
| Project Admin | SA | System administration |
| System Auditor | AUD | Read-only audit access |

---

## 1. Project Initiation (Registration)

### 1.1 DICT Annual Plan & categorization

| Requirement | Description |
|-------------|-------------|
| Registration from annual plan | System shall allow registration of a project from a **DICT Annual Plan**. |
| Project Category | System shall enable capturing of **Project Category**: **System**, **Infrastructure**, or **Security**. |
| Project Type | System shall allow categorization of project into **Project Type**: **New Implementation** or **Review/Enhancement**. |

**Category → activity selection rules:**

| Category | Rule |
|----------|------|
| **System** | PR selects an existing system activity (e.g. CFMS, ERP, HRMS, IPEMS). Otherwise, manual activity name entry. |
| **Infrastructure** | PR selects an existing infrastructure activity (e.g. Network, Working Tools, Data Center, Server or Database). Otherwise, manual entry. |
| **Security** | PR selects an existing security activity (e.g. Access Control, Vulnerability). Otherwise, manual entry. |

### 1.2 Project details & assignment

| Requirement | Description |
|-------------|-------------|
| Key project details | Capture **Project Name**, **Description**, **Budget/Cost**, **Implementation Team** (External or Internal), **team members**, and **initial documents** for the selected activity. |
| Planner assignment | PR may **assign or re-assign** a project activity to a **Project Planner**. |
| Status from dates | **Not Started**: no start date; **Ongoing**: start date only; **Completed**: start & end dates. |
| Submit gate | PR may submit initial registration, but **progression is blocked** until all **required initial documentation** is attached. |

### 1.3 Initial documentation

**Required:**

- Approved Concept Note  
- Approved letter from the **e-Government Authority**

**Optional:**

- Project feasibility study (if any)  
- Other documents (if any)

---

## 2. Prepare Implementation Plan

| Requirement | Description |
|-------------|-------------|
| CRUD activities | PP may **add, update, or delete** implementation plan activities. Fields: **Activity name**, **Expected deliverable**, **Planned start date**, **Planned end date**, **Responsible person**. |
| Export | System shall produce the Project Implementation Plan in **Excel** and **PDF** formats (system-performed action). |
| PR review & return | PR reviews uploaded documents and may **return** to PP with updates required. Include **optional comment** when returning. |
| Re-review on change | Any modification to the Implementation Plan triggers **PR review** before changes are finalized. **Supervisor approval is mandatory** for updates. |
| Forward after PR approval | After successful PR review, system **automatically forwards** registration to the designated **PCA** by category: **SDMM** (System), **IDMM** (Infrastructure), **DICT** (Security). |
| Auto transition to execution | After PCA recommendation, system **automatically transitions** to **Project Execution** phase. |

### 2.1 Gates before execution

Progression to execution is **restricted** if:

1. Required documents under **Key Deliverables** in the Implementation Plan Template (SN 1 & 2) are missing — uploads must align with project activity type.  
2. Implementation Plan has **not been reviewed** by PR (supervisor review mandatory).  
3. Any **returned documents** remain unresolved or pending re-submission after review.

### 2.2 Activity documents

PP may upload required documents per planned activity on completion and view them later. Refer to the **Implementation Plan template** for required documents per activity (SN 1–7).

---

## 3. Requirements Traceability Matrix (RTM)

### 3.1 Preparation

| Requirement | Description |
|-------------|-------------|
| Submit requirements | PP submits itemized requirements per SRS using a tracker form for PR review. |
| Default status | Each requirement’s implementation status is automatically set to **Pending** on submission. |
| PR approve/reject | PR may **approve or reject** individual RTM components. |
| Return with comments | PR may **return** the matrix to PP with comments on rejection. |
| Overall status | **Overall Project Implementation Status** = average of all components: **Pending = 0%**, **Ongoing = 50%**, **Completed = 100%**. |

### 3.2 Updates (execution phase)

| Requirement | Description | Validation |
|-------------|-------------|------------|
| Actual start date | PP provides actual start date per component | Not earlier than planned; not later than current date |
| Remarks | PP provides remarks per component | — |
| Actual end date | PP provides actual end date on completion | Not later than current date |
| Test scores | PP inputs test scores during FAT/SAT | **Pass** or **Fail** with comments |
| Status from dates | Status updates from actual dates | **Ongoing**: start only; **Completed**: end provided |

---

## 4. Project Execution

### 4.1 Progress updates

| Requirement | Description |
|-------------|-------------|
| Activity updates | PP updates each planned activity with **Actual Start Date**, **Actual End Date**, and **Remarks**. |
| First update | Actual Start Date required on first progress update. |
| Status from dates | **Not Started**: no start; **Ongoing**: start only; **Completed**: start & end. |
| Remarks retention | Past and present remarks must be **maintained**. |

**Validation:**

- Actual Start Date ≥ Planned Start Date and ≤ current date  
- Actual End Date ≤ current date  

### 4.2 Progress reports

All system users may extract **project progress reports** at any time (eGA template; multiple users).

---

## 5. Project Closure

### 5.1 Transition gates

| Requirement | Description |
|-------------|-------------|
| All activities complete | Closure only if **all** planned implementation activities are **Completed**. |
| RTM complete | Block closure if any RTM item is **Pending** or **Ongoing**. |
| UAT scores | System validates that **test scores** for all requirements were provided during **UAT** before finalization. |

### 5.2 Documentation & sign-off

| Requirement | Description |
|-------------|-------------|
| PR review | All required closure documents reviewed by PR before closure (prevents incomplete handover). |
| Close project | PR may close project after all required closure documents are reviewed. |

---

## 6. Document Handling

| Requirement | Description |
|-------------|-------------|
| View & download | View and download all uploaded documentation (view-only for certain roles). |
| Formats | Upload and view: **PDF**, **DOCX**, **XLSX**. |
| Search | Document search by **keywords** and **metadata**. |

---

## 7. Project Monitoring & Communication

### 7.1 Notifications & alerts

| Requirement | Description |
|-------------|-------------|
| Activity notifications | Notifications for planned activities and components (rules defined in spec). |
| Deadline alerts | Alerts for upcoming deadlines and overdue tasks. |

**Reminder schedule:**

- **1 week** and **1 day** before planned start date  
- **1** and **3 days** after planned start date  

---

## Process summary (SN)

| SN | Process | Primary actors |
|----|---------|----------------|
| 1 | Project Initiation | PR, PP, PCA |
| 2 | Project Execution | PP, PR |
| 3 | Project Closure | PR |
| 4 | Document Handling | All roles (role-based access) |
| 5 | Project Monitoring & Communication | System |

---

## Usage for developers

1. **Before adding validation, status transitions, or workflow gates** — check the relevant section above.  
2. **Before wiring UI fields** — confirm field names and required vs optional match §1 and §2.  
3. **Before API integration** — cross-check [backend_connection.md](./backend_connection.md) for endpoint coverage; gaps may remain until backend implements document/plan rules.  
4. **Placeholder / mock data** in the frontend should align with categories, types, and document lists defined here.

---

*Source: Business Requirement for Project Management Module (NSSF). Saved for implementation reference.*
