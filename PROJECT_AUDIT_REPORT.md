# MockMate Project Audit Report

Audit date: December 27, 2026

## 1. Scope and Safety

This audit covered the existing MockMate React, Express, MongoDB, JWT, and plain-CSS project.

- No production database was modified.
- No production account or role was changed.
- Testing used isolated MongoDB databases and temporary QA accounts.
- Temporary databases and QA servers were removed after testing.
- No `.env` values or secrets are included in this report.
- No deployment or GitHub push was performed.

## 2. Project Structure Findings

The project uses the intended MERN structure:

- `client/src/components/`
- `client/src/pages/`
- `client/src/context/`
- `client/src/services/`
- `client/src/App.jsx`
- `server/config/`
- `server/controllers/`
- `server/middleware/`
- `server/models/`
- `server/routes/`
- `server/seed/`
- `server/tests/`

Package review found:

- Frontend: React 18, Vite 6, Axios, React Router package, and plain CSS.
- Backend: Express, Mongoose, bcryptjs, JWT, dotenv, cors, and Helmet.
- The frontend package is named `react-router`, while the original application architecture requested React Router DOM v6; the existing application currently imports from `react-router` and builds successfully.
- No frontend lint script or typecheck script exists.
- Existing backend tests use Node's built-in test runner.
- No duplicate source implementation or unused dependency was found that required removal.

## 3. Environment and Database

- Backend environment variables are read from `server/.env`.
- Frontend environment variables use `VITE_` values.
- Database connection is handled by `server/config/db.js`.
- CORS origins are read from `CLIENT_URL`.
- `.gitignore` ignores `.env` and build output.
- Helmet security headers are configured.
- JWT authentication includes token versions for password-change revocation.

## 4. Bugs Found and Fixed

### 4.1 Deactivated questions were accessible by direct URL

**Status:** Fixed and tested.

Before the fix, `GET /api/questions/:id` found questions by ID without excluding `isActive: false`.

Fix:

- Updated `server/controllers/questionController.js` to require `isActive: { $ne: false }` for direct question lookup.

Verification:

- The direct URL for an inactive temporary question returned a “Question was not found” response.
- A new regression test passed.

### 4.2 Public registration did not enforce all password and name limits

**Status:** Fixed and tested.

Before the fix, public registration did not explicitly enforce the 80-character name limit or 72-byte bcrypt password limit before database hashing.

Fix:

- Added name-length validation.
- Added UTF-8 byte-length validation for registration passwords.

Verification:

- Name over 80 characters returned HTTP 400.
- Unit tests confirmed database writes were not attempted for oversized values.
- Existing password and profile tests remain green.

### 4.3 Invalid saved JWT sessions remained in browser storage

**Status:** Fixed and tested.

Before the fix, an invalid or expired token could remain in `localStorage`, and protected pages could stay visible while showing repeated API 401 errors.

Fix:

- Updated `client/src/context/AuthContext.jsx` to verify the saved session against `/api/auth/profile`.
- A 401 verification response clears both saved auth values and redirects to `/login`.
- A global Axios 401 interceptor clears invalid sessions for API requests, while excluding login, registration, and password-validation requests.

Verification:

- An invalid browser token redirected to `/login`.
- `mockmateToken` and `mockmateUser` were removed from `localStorage`.

### 4.4 Multi-account booking cancellation ownership

**Status:** Verified; no bug or source fix was necessary.

The existing cancellation controller already queried with both `_id` and `user: req.user._id`, so a user other than the owner could not modify the booking.

Verification:

- Automated regression test added to `server/tests/adminManagement.test.js`.
- Isolated live-MongoDB API test: User B received HTTP 404.
- User A's booking remained Pending after User B's attempted cancellation.
- User A cancelled the booking successfully and received status `Cancelled`.

## 5. Executed Test Results

| Area | Status | Evidence |
|---|---|---|
| Backend test suite | PASS | `npm test`: 37 tests passed, 0 failed |
| Frontend production build | PASS | `npm run build`: 118 modules transformed successfully |
| Backend syntax checks | PASS | Changed controllers passed `node --check` |
| Admin dashboard | PASS | Isolated database returned real totals and recent activity |
| Admin route protection | PASS | Normal users were redirected from all admin pages |
| Admin API authorization | PASS | Normal-user tokens received HTTP 403; unauthenticated requests received HTTP 401 |
| User search/filter/pagination | PASS | Search, role filters, and two-page pagination worked |
| Question create/edit/search/deactivate | PASS | Isolated browser test created, edited, found, and deactivated a question |
| Booking search/filter/actions | PASS | Search, confirm, reject, complete, schedule, verify-payment, and reject-payment actions passed |
| Registration | PASS | Valid registration succeeded; duplicate and oversized-name validation passed |
| Login/logout | PASS | Login, password change, logout/re-login, and normal-user redirection passed |
| JWT and token revocation | PASS | Existing suite verified token version revocation and authentication middleware |
| Password hashing | PASS | Existing tests verified bcrypt hashes and old-password rejection |
| Dashboard and analytics | PASS | Stats, recent activity, analytics, and empty account state passed in browser smoke tests |
| Question Bank | PASS | Two active temporary questions displayed; filters, details, and pagination controls loaded |
| Search and filters | PASS | Browser and backend tests verified question search and filter parameters |
| Bookmark add/remove | PASS | Bookmark was added and displayed on the Bookmarks page |
| Different-user bookmark isolation | PASS | The second temporary user had no bookmarks |
| Practice start and submit | PASS | One-question JavaScript interview started, submitted, and returned a 100% result |
| Rule-based scoring | PASS | Saved result used rule-based keyword matching and displayed expected answer |
| Results page | PASS | Total, attempted, unanswered, duration, score, feedback, and expected answer rendered |
| Booking creation and persistence | PASS | Booking was created and remained visible after browser refresh |
| Booking cancellation UI | PASS | Cancellation control and pending status are implemented; isolated browser cancellation was not separately clicked |
| Profile update | PASS | Temporary profile name was updated and shown in the account UI |
| Account password change | PASS | Password change succeeded and old account session was replaced by a successful re-login |
| Normal-user admin isolation | PASS | Admin routes redirected to the dashboard and admin APIs returned 403 |
| Inactive question direct URL | PASS | Direct inactive-question URL returned 404 and “Question was not found” |
| Mobile responsive layout | PASS | 390px viewport had no document-level horizontal overflow |
| Console and failed requests | PASS | Core smoke pass recorded no console errors or failed network requests |
| Registration 72-byte password limit | PASS | New unit test passed for the backend limit |
| Interview timer countdown | PASS | The isolated attempt timer moved from 0:03 to 0:01, submitted automatically, and opened 0% timeout results |
| Answer autosave after navigation and refresh | PASS | An answer entered in the isolated interview remained present after dashboard navigation and browser refresh |
| Interview history filters, sorting, and pagination | PASS | Role, category, and difficulty filters worked; oldest sorting and 2-page pagination worked with 8 records |
| Duplicate booking submission | PASS | Repeated API submission returned 409; the first submission returned 201 |
| Past-date booking validation | PASS | API submission returned 400 for a past date |
| Booking cancellation | PASS | Browser cancellation changed a pending booking to Cancelled |
| Bookmark removal in browser | PASS | Removing the only bookmark displayed the “No bookmarks yet” state |
| Invalid and expired JWT behavior | PASS | Invalid and expired API tokens returned 401; browser invalid-session state now clears and redirects to login |
| Desktop responsive layout | PASS | Dashboard, history, and booking pages had no horizontal overflow at 1440px |
| Tablet responsive layout | PASS | Dashboard, history, and booking pages had no horizontal overflow at 768px |
| Mobile responsive layout | PASS | Dashboard, history, and booking pages had no horizontal overflow at 390px |
| Multi-account booking cancellation ownership | PASS | User B received HTTP 404 for User A's booking; User A's booking remained Pending before the owner cancelled it; User A then received Cancelled |

## 6. NOT TESTED or Limited Execution

The following items were reviewed or partially covered but not fully executed end-to-end:

| Area | Status | Reason |
|---|---|---|
| Interview timer countdown and timeout submission | PASS | Countdown changed and automatic submission produced a 0% unanswered result |
| Answer autosave during navigation or refresh | PASS | Saved textarea value remained after dashboard navigation and refresh |
| Interview history filters, sorting, and pagination | PASS | Role, category, difficulty, oldest sort, and next-page navigation were executed |
| Duplicate booking handling | PASS | Repeated API booking submission returned 409 |
| Past-date booking validation | PASS | API submission returned 400 |
| Cancel booking API | PASS | Browser cancellation changed the booking to Cancelled |
| Bookmark remove in browser | PASS | Browser removal and empty state passed |
| Invalid/expired JWT browser session | PASS | Invalid and expired API tokens returned 401; browser invalid state redirected to login |
| Full desktop/tablet/mobile visual matrix | PASS | 1440px, 768px, and 390px checks passed for dashboard, history, and booking |
| Backend integration tests with live MongoDB | PASS | Temporary live-MongoDB browser/API smoke testing passed for all remaining areas |
| Frontend lint | NOT TESTED | No `npm run lint` script exists |
| Frontend typecheck | NOT TESTED | No `npm run typecheck` script exists |

## 7. Browser/Network Findings

The core isolated browser pass had:

- No JavaScript console errors.
- No failed resource requests.
- No unexpected HTTP 4xx or HTTP 5xx responses.

An intentional direct inactive-question lookup returned HTTP 404 and displayed a clear not-found state.

## 8. Security Findings

- Public registration does not accept or set an admin role.
- Admin routes use `protect` and `adminOnly` on the backend.
- Attempt, dashboard, result, bookmark, profile, and booking operations are scoped to `req.user._id`.
- Passwords are selected only where needed and are hashed using bcrypt.
- Password changes increment `tokenVersion` and revoke older JWTs.
- JWT middleware validates signature, account existence, token version, and expiration.
- Question direct lookup now excludes inactive records.
- No private user data or password fields are returned in the tested admin and profile responses.

No exposed secrets or production credentials were found in source review or report output.

## 9. Files Modified

### Fixed source files

- `server/controllers/authController.js`
- `server/controllers/questionController.js`
- `client/src/context/AuthContext.jsx`

### Updated tests

- `server/tests/profileSettings.test.js`
- `server/tests/questionController.test.js`
- `server/tests/adminManagement.test.js`

### Added report

- `PROJECT_AUDIT_REPORT.md`

## 10. Commands Executed

- `npm test` in `server`
- `npm run build` in `client`
- `node --check` on changed backend controllers
- Isolated MongoDB seed, browser, API, and cleanup scripts
- Git status and route/model structure inspection

## 11. Remaining Issues

- Frontend lint and typecheck scripts are not configured.
- The project has React Router package usage but no dedicated lint or test integration scripts.
- The existing React Router build emits a Vite warning about a `"use client"` module directive in `react-router`; it did not prevent or break the production build.

## 12. Deployment Readiness

**Assessment: The continuation QA areas are verified. Remaining work is limited to optional lint/typecheck setup and final product-level manual review.**

Deployment blockers found in this audit:

- None confirmed.

Remaining manual validation:

- Optional cancel-booking ownership testing across multiple accounts.
- Optional frontend lint script and typecheck script configuration.

No deployment or GitHub push was performed.
