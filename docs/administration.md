# Credelith administration

Open `/admin/login` to sign in with an existing administrator account. Student sign-in is separate at `/student/login`; the older `/login` address redirects there. Both student and administrator sign-in buttons stay visible in the public header, including on either sign-in page. On mobile they appear as two separate buttons outside the collapsed menu. The registration flow uses student sign-in. The forms have distinct labels and do not offer both account types together. Submitting the wrong account type is rejected by the API without issuing a token or replacing an existing session. Sign-out returns to the appropriate role's sign-in page. The backend checks roles independently for every administrative API route. Public registration cannot grant administrator access. Existing passwords, signing keys and roles are unchanged.

The sign-in separation passed 39 backend tests, 54 frontend tests, the production build and localisation audit. Isolated browser checks covered both account types, wrong-page rejection, role-specific sign-out, the legacy redirect, return to protected URLs (including programme selection), and English/Lithuanian layouts. Read-only live checks verified that the existing accounts sign in only through their matching page.

## Host controls

- **Document requests:** review the supplied academic information, issue a checked document or decline with an explanation. Issuance creates a document in the requesting student's wallet.
- **Sharing approvals:** review optional student submissions. **Approve and issue link** creates a public link using exactly the student's selected attributes, lifetime and single-use choice. The host cannot broaden the selection. Declining requires a response.
- **Sharing links:** inspect availability and selected attribute names across the platform. Stop access to an individual active link with a recorded reason, preserving its credential and other links. The general inventory does not return bearer URLs or selected attribute values.
- **Issue credential / Credential records:** issue academic documents and revoke a credential when appropriate.
- **Student accounts:** view accounts and create student accounts. No public role-promotion control is provided.
- **Activity log:** view the latest 250 new administrative events, including approval, decline, link cancellation, issuance, revocation and student-account creation. Older actions are not reconstructed or implied to have been audited.
- **Access permissions:** see the administrator, student and recipient responsibilities.

Section URLs use `/admin?section=approvals`, `links`, `requests`, `issue`, `records`, `students`, `audit`, `access` or `overview`.

## Student sharing remains self-service

Students with an active issued document can continue creating sharing links immediately. Administrator review is optional and off by default in the attribute editor. Selecting **Ask the host to approve this link (optional)** submits the chosen details for review instead of creating a public link. The student can check its state or withdraw a pending request in **Shared links → Administrator review (optional)**. This section is collapsed for ordinary sharing to avoid unnecessary review calls or clutter.

A pending or declined approval has no public URL and creates no verification permission. Approved-link lifetime starts when the administrator approves. Expired, revoked, missing or changed credentials cannot be approved. Concurrent decisions create at most one link. Students can also cancel an approved link through their usual sharing controls. The administrator and the student see the resulting availability.

Approval records capture only the student-selected values; they do not turn an academic claim into a verified award. Actual credential issuance remains a separate document-review action.

## Persistence and validation

`backend/migrations/003_administration.sql` adds `sharing_approvals` and `admin_audit`, plus lookup/duplicate indexes. Existing tables are not rewritten. PostgreSQL startup and SQLite initialisation apply the same additive structure; SQLite-to-PostgreSQL transfer includes both new tables and remains compatible with older sources without them.

The migration was verified on an expiring copy of the existing Neon Free database before live application. Existing-table fingerprints matched before and after migration and isolated fixture cleanup. Live application then verified that all original records remained unchanged and both new tables started empty.

Tests cover SQLite and PostgreSQL lifecycles, role restrictions, unchanged attribute consent, simultaneous requests/approvals, rejection after revocation, cancellation isolation, audit persistence and restart. Isolated browser checks cover host sign-in, student rejection at administrator sign-in, approval and link issuance, host cancellation, activity history, self-service defaults and English/Lithuanian mobile layouts. The administration page loads separately so ordinary student visits do not fetch its screen code. The existing application remains a local thesis prototype; these checks are not a large-population load test.

The 38 backend and 54 frontend tests passed, alongside the production build and localisation audit. Read-only live checks confirmed that the existing administrator can use the three new administration APIs, while student access returns 403. No real requests or links were approved or cancelled during testing. The temporary Neon branch was deleted after validation; the main database remains on its existing Free plan.
