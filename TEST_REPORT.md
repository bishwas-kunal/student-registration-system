# Release test report

Final run used local Chrome through Playwright, the React app served through Vite and Express backed by isolated MySQL schema eduregister_test_5ba317f546. The backend test command returned exit code 0.

| ID | Expected result | Observed result | Status |
|---|---|---|---|
| API-01 | Proxy serves a healthy API and courses | Health, course list and landing page returned successfully | Passed |
| AUTH-01 | Signup stores a student with a bcrypt hash and enforces unique email | Database role, hash comparison and duplicate 409 verified | Passed |
| STU-01 | Registration persists once per student | Pending row persisted, duplicate returned 409, each student received their own record | Passed |
| ADM-01 | Admin can approve and reject separate applications | Two decisions persisted and students received the corresponding statuses and remarks | Passed |
| SEC-01 | Unauthorized roles, invalid tokens and untrusted origins denied | Role checks, expired token, wrong signature, missing origin, incorrect credentials and request throttling passed | Passed |
| COOKIE-01 | Refresh retains login and completed logout removes access | Chrome restored the dashboard and received 401 after logout | Passed |
| DB-01 | Both parent relationships enforced | Live schema metadata matched. Invalid course and user references each returned MySQL ER_NO_REFERENCED_ROW_2 in the schema clone | Passed |
| UI-01 | Student signup, validation, login, profile, registration, refresh and status work in Chrome | All interactions completed, including return login to read rejection remarks | Passed |
| UI-02 | Admin list supports details, decisions and combined filters | Name, email and exact ID search, course and status filters and empty state verified | Passed |
| UI-03 | Counts follow persisted decisions | Four visible counters matched grouped SQL totals before and after both decisions | Passed |
| UI-04 | Expanded admin details fit the viewport | No horizontal page overflow at 375, 768 and 1280 pixels | Passed |
| BUILD-01 | Lint and build exit successfully | Both commands exited 0 | Passed |

No final suite failures or blocked core tests. Production HTTPS delivery, every page at every size, screen-reader navigation and alternate browsers were unexecuted. Earlier runs exposed the Vite project lock, ambiguous select names, ID matching and toast interception. Each affected check ran again in the final suite.

## Single-cycle pilot verification, 2026-12-16

The final pilot run completed with exit code 0 in isolated MySQL schema eduregister_test_351146a539. The suite used schema metadata from the existing installation and synthetic courses, accounts and applications. It ran the additive migration repeatedly and preserved an older synthetic decision without creating a history entry.

Chrome verified public catalogue empty and loading states, keyboard activation, a department filter, course selection through signup and login, incomplete draft save, logout/login and resume, review, failed final submission with retained input, successful submission, receipt reload and print rendering to PDF. The administrator configured a cycle, selected oldest pending first, searched and filtered applications, approved and rejected, and the student read the resulting remarks and history. Mobile catalogue layout and expanded admin details at 375, 768 and 1280 pixels passed overflow checks.

API checks covered unconfigured registration, upcoming and closed windows, inclusive opening/closing dates, invalid timezone, simultaneous submissions producing one row, draft cleanup, role and ownership checks, and omission of administrator identity from student history. Frontend lint and production build passed. Vite reported a size warning on the optional, dynamically loaded Three.js illustration chunk (525 kB before compression).

Local smoke checks after migration returned a healthy API, five catalogue courses and an unconfigured open cycle. Public HTTPS deployment, a recovery rehearsal on the intended host, a physical printer and alternate browsers were outside this run.
