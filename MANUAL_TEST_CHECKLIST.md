# Manual acceptance checklist

Start both services using README.md and open http://localhost:5173. Use clearly named demonstration accounts. Record the browser, viewport, date, and observed result for each check.

1. Open Get started. Submit an empty form and check that the browser focuses a required field. Create a student and sign in. Refresh the dashboard and open My profile. Verify the displayed email.
2. Open Registration. Choose a course, enter a phone number, past date of birth, gender, qualification and address. Submit. Record the application ID, course and pending status. Revisit Registration and verify the existing submission is identified.
3. Repeat with two more test students across two courses. Record the initial admin counts before making decisions.
4. Sign in through Admin login. Expand an application and compare its details with the submitted form. Approve one application. Reject a different application with remarks. Leave the third pending. Verify that total stays constant and that each decision moves one application from pending to its new status.
5. Search by full name, email and application ID. Combine search with course and status filters. Confirm a matching combination shows exactly the expected students and a mismatched combination shows the empty state. Clear the controls to restore all applications.
6. Sign back in as each student. Check the ID, decision and remarks against the admin review. Sign out, reload and open /api/auth/me. Expect an unauthorized response.
7. In browser device emulation, check 375, 768 and 1280 pixel widths. Visit landing, login, signup, profile, dashboard, registration, and admin details. Tab through fields and buttons. Check focused controls are visible, dialogs support cancel, long text wraps and each page fits horizontally.
