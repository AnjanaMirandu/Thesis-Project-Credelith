# SDLC and Software Design Process for the PPDACV Prototype

Project title: Privacy-Preserving Digital Academic Credential Verification

This document structures the project according to the required sequence:

Problem Domain -> analysis -> stakeholders and needs -> requirements -> models -> software design -> implementation -> testing and evaluation.

The purpose is to show that the prototype is not an arbitrary implementation, but the result of a justified software development and design process.

## 1. Problem Domain

The problem domain is academic credential issuing, sharing, and verification in Lithuania and the wider European digital education context. Academic credentials include diplomas, certificates, qualification records, transcripts, and future micro-credentials. These documents are used by students, universities, employers, recognition authorities, and public institutions to prove education achievements and qualification validity.

Lithuania has already introduced partial digitalisation of education documents. The national Register of Diplomas, Maturity Certificates and Qualifications states that from 1 May 2023 general education certificates, vocational education diplomas, qualification certificates, and related duplicates are issued only in electronic format. However, the same source explains that higher education diplomas and diploma supplements are still issued on approved paper forms and are not treated as digital documents by that register source. This indicates a clear domain gap: digital verification exists for some education levels, but not consistently for higher education.

Source: https://www.dakpr.smm.lt/aikos2-dakpr/index.xhtml

ENIC-NARIC Lithuania confirms that digital verification is available for general and vocational education diplomas and certificates issued from 1 May 2023 using a code or QR code with the consent of the document owner. For broader verification inquiries, users are directed to the relevant education institution. This suggests that verification remains fragmented by credential type and issuing institution.

Source: https://www.enic-naric.net/page-Lithuania

The OECD recommends that Lithuania revise regulations and develop a national framework to support digital higher education and micro-credentials. This strengthens the need for systems that can support flexible, trusted, and verifiable records of learning beyond traditional paper diplomas.

Source: https://www.oecd.org/en/publications/ensuring-quality-vocational-and-higher-education-in-lithuania_7a0131cf-en.html

At European level, Europass Digital Credentials for Learning provide a model for issuing and verifying digital learning credentials with electronic seals. The EU Digital Identity framework also promotes digital wallets and selective disclosure, where users should be able to share only the required attributes rather than full personal records.

Sources:
- https://europass.europa.eu/en/stakeholders/european-digital-credentials/using-european-digital-credentials-learning
- https://eur-lex.europa.eu/eli/reg/2024/1183/oj

## 2. Existing Situation and Problem Evidence

The identified problem exists because the current environment combines partial digitalisation, fragmented verification, privacy risks, and emerging European requirements.

| Observed situation | Evidence | Problem created |
| --- | --- | --- |
| General and vocational documents are digital, but higher education diplomas are still paper-based in the DAKPR description. | DAKPR public information | Higher education graduates may still depend on paper documents, scans, or manual confirmation. |
| Digital verification is available only for certain document types and issue dates. | ENIC-NARIC Lithuania | Employers and foreign institutions may need different procedures for different credentials. |
| Verification may require sharing a full document when only one fact is needed. | GDPR data minimisation principle and EU digital identity direction | Students lose control over which academic attributes are disclosed. |
| Lithuania is encouraged to prepare for digital higher education and micro-credentials. | OECD Lithuania review | Future learning records will require scalable digital verification. |
| Public-sector register security is a real concern. | 2026 investigation into unauthorised access to Lithuanian state register data | Credential systems should minimise unnecessary access and support auditability. |
| EU digital credential infrastructure is developing around electronic seals and wallet-based sharing. | Europass and eIDAS 2.0 | Lithuanian systems should align with interoperable European models. |

Additional cybersecurity relevance: in 2026 Lithuania's Prosecutor General's Office announced an investigation into unauthorised access to state-managed registers, where more than 600,000 records may have been copied. Although this was not specifically an education credential incident, it demonstrates the risk of relying on broad institutional access to central registers without strong data minimisation and auditing.

Source: https://prokuraturos.lt/lt/atliekamas-tyrimas-del-neteiseto-prisijungimo-prie-informaciniu-sistemu/12452

### Refined problem statement

Lithuania has begun digitalising education credentials, but the current environment does not yet provide a complete, higher-education-ready, privacy-preserving, student-controlled credential verification approach. Existing verification may be fragmented, institution-dependent, or document-based, and may expose more personal and academic data than necessary.

## 3. Stakeholders and Needs

| Stakeholder | Main needs | Problems if needs are not met |
| --- | --- | --- |
| Student or graduate | Store credentials, control sharing, disclose only selected attributes, view sharing history | Loss of privacy, repeated document sharing, uncertainty about who saw what |
| University administrator | Issue credentials, manage student records, revoke invalid credentials | Manual work, inconsistent issuing, weak control over credential lifecycle |
| Employer or verifier | Quickly confirm authenticity, validity, revocation status, and selected attributes | Slow hiring checks, risk of fake or outdated documents |
| Foreign university or recognition body | Verify Lithuanian credentials remotely and consistently | Delays in admission or recognition processes |
| Government or education regulator | Improve trust, interoperability, and compliance with EU direction | Fragmented national systems and poor readiness for micro-credentials |
| Data protection officer | Ensure GDPR-aligned data minimisation, access control, and audit trails | Over-disclosure and privacy compliance risks |
| System administrator/developer | Maintain a secure, modular, extensible system | Difficult maintenance, weak security, and poor scalability |

The strongest stakeholder conflict is between verifier convenience and student privacy. Verifiers want enough information to trust a credential; students should not need to disclose unnecessary attributes. The proposed system resolves this conflict through selective disclosure and verification links that expose only chosen fields.

## 4. Requirements

The requirements are derived from the problem evidence and stakeholder needs.

### Functional requirements

| ID | Requirement | Derived from |
| --- | --- | --- |
| FR-01 | The system shall allow an administrator to create student accounts. | University administrator need |
| FR-02 | The system shall allow an administrator to issue academic credentials to students. | Credential issuing lifecycle |
| FR-03 | The system shall allow a student to view their issued credentials. | Student ownership and access |
| FR-04 | The system shall allow a student to choose which credential attributes to disclose. | Privacy and data minimisation |
| FR-05 | The system shall generate a time-limited verification link or QR code for disclosed attributes. | Employer verification need |
| FR-06 | The system shall allow public verification of a shared credential link without requiring full student login. | Practical verifier workflow |
| FR-07 | The system shall check whether a credential is revoked or expired during verification. | Trust and lifecycle validity |
| FR-08 | The system shall record disclosure and verification history. | Transparency and auditability |
| FR-09 | The system shall allow administrators to revoke credentials. | Credential lifecycle management |
| FR-10 | The system shall separate administrator and student access rights. | Security and role separation |

### Non-functional requirements

| ID | Requirement | Rationale |
| --- | --- | --- |
| NFR-01 | Privacy by design | The system should minimise unnecessary data disclosure. |
| NFR-02 | Security | Authentication, authorisation, hashing, and token checks are necessary for trust. |
| NFR-03 | Usability | Students and verifiers should complete core workflows without specialist knowledge. |
| NFR-04 | Auditability | Disclosure history should support accountability and evaluation. |
| NFR-05 | Maintainability | The system should be modular, with separate frontend pages, backend routes, and reusable utilities. |
| NFR-06 | Interoperability readiness | The design should be compatible in principle with digital credential standards such as SD-JWT and EU digital credentials. |
| NFR-07 | Performance for prototype scale | Verification should respond quickly for demo and evaluation scenarios. |
| NFR-08 | Extensibility | Future work should support real electronic seals, wallet integration, and stronger cryptography. |

## 5. Selected Analysis and Modelling Methods

The following methods are suitable because they connect the problem domain to the software design in a traceable way.

| Method | Why it is selected |
| --- | --- |
| Stakeholder analysis | Identifies who is affected and prevents the system from focusing only on technical features. |
| Use case modelling | Captures main interactions: issue credential, view credential, select attributes, verify credential, revoke credential. |
| Requirements traceability matrix | Demonstrates that each implemented feature follows from a stakeholder need and requirement. |
| Data flow modelling | Shows how personal data moves between issuer, holder, verifier, and database. |
| Threat and privacy analysis | Supports privacy-preserving design and identifies over-disclosure, expired links, and unauthorised access risks. |
| Component-based architecture modelling | Fits the implemented React frontend and Express backend separation. |

## 6. Models

### Main use cases

1. Administrator logs in.
2. Administrator creates a student account.
3. Administrator issues an academic credential.
4. Student logs in and views credentials.
5. Student selects attributes to disclose.
6. System creates a verification request and QR/link.
7. Employer/verifier opens the link.
8. System displays only disclosed attributes and validity status.
9. Administrator revokes a credential if required.
10. Student reviews sharing history and privacy dashboard.

### Data flow model

```mermaid
flowchart LR
  A[University admin] -->|Issue credential| B[Backend API]
  B -->|Store credential payload and token| C[(SQLite database)]
  D[Student] -->|Select attributes| B
  B -->|Create verification token| C
  B -->|Return QR/link| D
  E[Verifier] -->|Open verification link| B
  B -->|Return selected attributes only| E
  B -->|Record verification history| C
```

### Conceptual domain model

```mermaid
classDiagram
  class User {
    id
    email
    password_hash
    role
  }
  class Credential {
    id
    user_id
    payload_json
    sd_jwt_token
    expires_at
    revoked
  }
  class VerificationRequest {
    id
    credential_id
    token
    expires_at
    single_use
    used
  }
  class Disclosure {
    id
    verification_request_id
    attribute_name
    attribute_value
  }
  class SharingHistory {
    id
    verifier
    credential_id
    attributes_shared
    verification_status
  }
  User "1" --> "*" Credential
  Credential "1" --> "*" VerificationRequest
  VerificationRequest "1" --> "*" Disclosure
  Credential "1" --> "*" SharingHistory
```

## 7. Software Design Principles, Patterns, and Best Practices

| Principle or pattern | Application in this project |
| --- | --- |
| Privacy by design | Students select only the attributes they want to disclose. |
| Least privilege | Administrator routes and student routes are separated by role-based middleware. |
| Separation of concerns | React frontend handles UI; Express backend handles business logic and persistence. |
| Layered architecture | UI layer, API route layer, authentication layer, database layer, and credential utility layer. |
| Model-View-Controller style | React pages act as views; route handlers act as controllers; database tables represent models. |
| Repository-like data access pattern | Database access is concentrated through prepared SQL calls and a database utility module. |
| Token-based access | JWT supports authenticated sessions; verification tokens support public verifier access. |
| Audit trail | Sharing history records disclosure events for later review. |
| Fail-safe verification | Expired, revoked, or missing credentials are treated as invalid. |
| Prototype honesty | The system demonstrates SD-JWT-style selective disclosure but documents that production deployment would need real key management and compliant trust infrastructure. |

## 8. Proposed System Design

The proposed system has three main roles:

1. University administrator: creates students, issues credentials, views credential records, and revokes credentials.
2. Student: views issued credentials, selects attributes, generates a verification link or QR code, and reviews privacy/sharing history.
3. Verifier: opens a public verification link and sees only disclosed attributes plus validity status.

### Architecture

```mermaid
flowchart TB
  UI[React + Vite frontend]
  API[Express + TypeScript API]
  AUTH[JWT authentication and role middleware]
  CRED[Credential and SD-JWT utility]
  DB[(SQLite / sql.js database)]

  UI --> API
  API --> AUTH
  API --> CRED
  API --> DB
```

### Implemented prototype mapping

| Requirement | Implemented location |
| --- | --- |
| FR-01 Student creation | `frontend/src/pages/AdminDashboard.tsx`, `backend/src/routes/admin.ts` |
| FR-02 Credential issuing | `frontend/src/components/IssueCredentialForm.tsx`, `backend/src/routes/issue.ts` |
| FR-03 Student credential viewing | `frontend/src/pages/CredentialsList.tsx`, `backend/src/routes/student.ts` |
| FR-04 Selective attribute disclosure | `frontend/src/pages/CredentialDetail.tsx`, `backend/src/routes/verification.ts` |
| FR-05 Verification QR/link | `frontend/src/pages/CredentialDetail.tsx` |
| FR-06 Public verification | `frontend/src/pages/VerifyView.tsx`, `backend/src/routes/verification.ts` |
| FR-07 Revocation checking | `backend/src/routes/revocation.ts`, `backend/src/routes/verification.ts` |
| FR-08 Sharing history | `frontend/src/pages/SharingHistory.tsx`, `backend/src/routes/history.ts` |
| FR-09 Credential revocation | `frontend/src/components/AdminCredentialsList.tsx`, `backend/src/routes/revocation.ts` |
| FR-10 Role separation | `backend/src/middleware/authMiddleware.ts` |

## 9. Implementation Scope

The current implementation is a demonstrative prototype, not a production-ready national credential system. It is sufficient for thesis demonstration because it implements the core workflows:

- admin login and credential issuing;
- student credential management;
- selective disclosure of attributes;
- verification link and QR code generation;
- public verification page;
- revocation status;
- disclosure history and privacy dashboard.

Production limitations should be clearly stated in the thesis:

- The prototype uses SQLite/sql.js for simple local persistence.
- SD-JWT is demonstrated using application-level signing logic, not a complete production trust infrastructure.
- Real deployment would require qualified electronic seals, secure key management, formal issuer accreditation, stronger audit controls, and integration with national or EU wallet infrastructure.

## 10. Testing and Evaluation Plan

Testing should evaluate whether the prototype satisfies the requirements, not only whether the code compiles.

| Test area | Evaluation method | Success criterion |
| --- | --- | --- |
| Authentication | Login as admin and student | Correct role is routed to correct dashboard |
| Credential issuing | Admin issues credential to student | Credential appears in student account |
| Selective disclosure | Student selects only chosen attributes | Verification page displays only selected fields |
| QR/link verification | Open generated link as public verifier | Link returns valid status and disclosed attributes |
| Expiry handling | Use expired verification request | System rejects expired token |
| Revocation | Admin revokes credential, verifier opens link | Credential is shown invalid or revoked |
| Access control | Student attempts admin operation | System denies operation |
| Privacy dashboard | Student reviews disclosure statistics | Dashboard shows available, selected, and hidden attributes |
| Sharing history | Verifier opens link | Verification event appears in history |
| Build verification | Run backend and frontend builds | Both build successfully |

### Evaluation criteria for thesis

The prototype should be evaluated against the original problem:

1. Does it reduce unnecessary data disclosure?
2. Does it provide a clearer verification workflow than manual document sharing?
3. Does it support student control over credential sharing?
4. Does it allow credential lifecycle management through revocation?
5. Is the architecture suitable for future integration with EU digital credential and wallet standards?

## 11. Logical Traceability

The project follows the supervisor's required sequence as follows:

1. Problem domain: fragmented and partially digital Lithuanian credential verification.
2. Analysis: existing DAKPR, ENIC-NARIC, OECD, Europass, and eIDAS evidence show the gap.
3. Stakeholders and needs: students need privacy, admins need issuing control, verifiers need trust.
4. Requirements: functional and non-functional requirements are derived from those needs.
5. Models: use cases, data flow, and domain model represent the required workflows.
6. Software design: layered web architecture and privacy-by-design principles are selected.
7. Implementation: prototype implements issuing, selective disclosure, verification, revocation, and history.
8. Testing and evaluation: tests measure whether the prototype satisfies the requirements and addresses the problem.

This establishes a defensible thesis narrative: the implementation is the result of analysis and design, rather than the starting point of the project.
