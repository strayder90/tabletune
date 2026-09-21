# TABLETUNE --- ROLES & PERMISSIONS SYSTEM

## Complete Analysis, Planning, Migration and Implementation Prompt

I want you to redesign and implement the existing TableTune Roles &
Permissions system based on the architecture and requirements below.

IMPORTANT: Do NOT immediately start changing code.

First, thoroughly inspect the existing codebase, documentation, Firebase
structure, Firestore Security Rules, authentication, user model, role
model, permissions model, routing, sidebar/navigation, and all existing
permission checks.

The goal is to understand what already exists and then adjust it into
the architecture described below without creating a second competing
authorization system.

Your workflow must be:

ANALYSE → UNDERSTAND → PLAN → IMPLEMENT → VERIFY

Do not skip the analysis/planning phase.

------------------------------------------------------------------------

# 1. PRODUCT GOAL

TableTune is a multi-tenant SaaS application.

Every organization/venue has exactly these three default roles:

-   Manager
-   Hostess
-   Staff

For now:

-   There are NO custom roles.
-   Organizations cannot create new roles.
-   Organizations cannot delete roles.
-   Organizations cannot create additional roles.
-   Only TableTune `super_admin` should be able to manage the global
    permission catalog and platform-level role configuration where
    appropriate.
-   An authorized organization user such as a Venue Owner should be able
    to edit the permissions assigned to the existing Manager, Hostess,
    and Staff roles, according to the existing authorization rules.
-   A Manager should only be able to edit roles if the current
    product/security model explicitly allows it. Do not assume this
    permission without inspecting the existing implementation.

Every organization gets its own copies of:

-   Manager
-   Hostess
-   Staff

when the organization is created.

Example:

Organization A: - Manager - Hostess - Staff

Organization B: - Manager - Hostess - Staff

Organization C: - Manager - Hostess - Staff

These roles are organization-scoped.

Changing Staff permissions in Organization A must NOT change Staff
permissions in Organization B.

------------------------------------------------------------------------

# 2. TARGET ARCHITECTURE

The desired conceptual architecture is:

                         TABLETUNE
                            │
               ┌────────────┴────────────┐
               │                         │
        Permission Catalog          Organizations
               │                         │
               │                ┌────────┼────────┐
               │                │        │        │
               │              Org A    Org B    Org C
               │                │        │        │
               │              Roles    Roles    Roles
               │                │
               │        ┌───────┼────────┐
               │        │       │        │
               │      Manager Hostess   Staff
               │        │       │        │
               └────────┴───────┴────────┘
                        │
                   Permissions
                        │
             ┌──────────┴──────────┐
             │          │          │
         Dashboard Reservations   Staff
             │          │          │
             1         15          0
                        │
               READ CREATE UPDATE DELETE
                ✓     ✓      ✓      ✓

The important distinction is:

1.  Global permission definitions describe what capabilities exist in
    TableTune.
2.  Organization roles describe what each role is allowed to do.
3.  Users receive their permissions through their organization's role.

------------------------------------------------------------------------

# 3. GLOBAL PERMISSION CATALOG

The existing Firestore collection:

permissions

should remain conceptually, but its purpose should be
clarified/reworked.

It becomes the GLOBAL permission catalog.

It describes the permissions/capabilities that exist in the TableTune
application.

It should NOT contain organization-specific role assignments.

The catalog is shared by all organizations.

Conceptually it may contain capabilities/resources such as:

permissions ├── dashboard ├── activityLogs ├── guestSecurityNotes ├──
venues ├── floors ├── tables ├── reservations ├── staff ├── events ├──
roles └── ...

IMPORTANT: Do NOT blindly implement this exact list.

First inspect the actual application and determine the real resources
and capabilities that exist.

The key architectural principle is:

GLOBAL permission definitions + ORGANIZATION-SCOPED role permission
assignments

------------------------------------------------------------------------

# 4. CRUD PERMISSION SYSTEM

For resources where CRUD makes sense, use numeric bitmask permissions.

Canonical values:

READ = 1 CREATE = 2 UPDATE = 4 DELETE = 8 ALL = 15

Therefore:

1 = READ 2 = CREATE 4 = UPDATE 8 = DELETE

3 = READ + CREATE 5 = READ + UPDATE 6 = CREATE + UPDATE 7 = READ +
CREATE + UPDATE 9 = READ + DELETE 10 = CREATE + DELETE 11 = READ +
CREATE + DELETE 12 = UPDATE + DELETE 13 = READ + UPDATE + DELETE 14 =
CREATE + UPDATE + DELETE 15 = READ + CREATE + UPDATE + DELETE

Use bitwise operations to check permissions.

For example:

hasPermission(15, READ) -\> true hasPermission(15, CREATE) -\> true
hasPermission(15, UPDATE) -\> true hasPermission(15, DELETE) -\> true

hasPermission(5, READ) -\> true hasPermission(5, UPDATE) -\> true
hasPermission(5, CREATE) -\> false hasPermission(5, DELETE) -\> false

hasPermission(0, READ) -\> false

Do NOT expose numeric values such as 1, 5, 15 to normal users.

The Role Edit UI should show understandable controls such as:

Read Create Update Delete

and internally calculate/store the numeric permission.

------------------------------------------------------------------------

# 5. IMPORTANT: NOT EVERY PERMISSION IS CRUD

Do NOT force every existing TableTune permission into CRUD if it does
not logically represent CRUD.

The current system contains permissions such as:

activityLogs.view dashboard.view guests.securityNotes.view floors.manage
tables.manage venues.manage venues.switch reservations.create
reservations.edit reservations.view staff.create staff.delete
staff.update staff.view

These must be analysed.

The final system should distinguish between:

A. Resource CRUD permissions

and

B. Special/domain-specific capabilities.

For example:

reservations - READ - CREATE - UPDATE - DELETE

is appropriate.

But:

venues.switch

is not naturally CRUD.

Likewise:

activityLogs.view dashboard.view guests.securityNotes.view

are access/view capabilities.

Do not force these into an artificial CRUD structure just for symmetry.

Instead design a clean model that supports:

resource CRUD permissions + special/domain capabilities

while remaining simple.

------------------------------------------------------------------------

# 6. REMOVE reservations.cancel

The existing permission:

reservations.cancel

must be removed.

There is no current UI action/button for cancelling reservations and
this is not a required permission.

Search the entire codebase first.

If it is unused:

-   remove it from the permission catalog
-   remove it from role permission configuration
-   remove it from the Role Edit UI
-   remove related checks
-   remove it from tests
-   remove it from documentation

Do not leave dead permission definitions behind.

Do not preserve it just for hypothetical future functionality.

------------------------------------------------------------------------

# 7. CURRENT ROLE EDIT UI

The current Role Edit form is organized into groups such as:

## Dashboard

Current permissions:

-   View Activity Logs View operational activity logs. activityLogs.view

-   View Dashboard View the operations dashboard. dashboard.view

-   View Guest Security Notes View guest security notes on profiles.
    guests.securityNotes.view

## Venue

Current permissions:

-   Manage Floors Create and edit floor maps. floors.manage

-   Manage Tables Add, edit and remove tables. tables.manage

-   Manage Venues Create, edit and deactivate venues. venues.manage

-   Switch Venues Switch between the venues you have access to.
    venues.switch

## Reservations

Current permissions:

-   Cancel Reservations cancel permission must be removed.

-   Create Reservations Create new reservations. reservations.create

-   Edit Reservations Edit reservation details and table assignments.
    reservations.edit

-   View Reservations View reservations and their details.
    reservations.view

## Staff

Current permissions:

-   Create Staff Add new staff members. staff.create

-   Delete Staff Remove staff members. staff.delete

-   Update Staff Edit staff profiles and settings. staff.update

-   View Staff View the staff list and profiles. staff.view

This existing UI should be redesigned to use the new architecture.

------------------------------------------------------------------------

# 8. DESIRED ROLE EDIT UI

The Role Edit form should continue to be grouped logically, for example:

Dashboard

Venue

Reservations

Staff

and other real resource groups discovered in the codebase.

For CRUD resources, the UI should understand that multiple checkboxes
belong to the same resource.

Example:

Reservations

\[ \] Read \[ \] Create \[ \] Update \[ \] Delete

If all four are selected:

stored value = 15

If Read + Update are selected:

stored value = 5

If Read only is selected:

stored value = 1

If nothing is selected:

stored value = 0

For special capabilities, use individual checkboxes.

For example:

Dashboard

\[ \] View Dashboard \[ \] View Activity Logs \[ \] View Guest Security
Notes

Venue

\[ \] Manage Floors \[ \] Manage Tables \[ \] Manage Venues \[ \] Switch
Venues

Only use this exact grouping if it matches the real application
architecture after inspection.

The UI should be intuitive and should never require the user to
understand bitwise numbers.

------------------------------------------------------------------------

# 9. THREE DEFAULT ORGANIZATION ROLES

Every organization must have exactly:

-   Manager
-   Hostess
-   Staff

created automatically when the organization is created.

There should currently be NO:

-   Create Role
-   Delete Role
-   Custom Role
-   Duplicate Role

functionality for organization users.

Do not remove the ability to edit permissions for the three existing
roles.

Expected flow:

Venue Owner / authorized user ↓ Roles ↓ Manager / Hostess / Staff ↓ Edit
permissions ↓ Save

The organization owns these role instances.

They are not global roles.

------------------------------------------------------------------------

# 10. ORGANIZATION-SCOPED ROLE DATA

Keep roles organization-scoped.

Conceptually:

roles/{roleId}

{ organizationId: "abc123", name: "Staff", kind: "staff", permissions: {
reservations: 15, tables: 5, events: 1, staff: 0 }, specialPermissions:
{ venues.switch: true, activityLogs.view: false } }

This is an example, NOT a command to implement this exact schema without
analysis.

Inspect the current role schema first and make the smallest clean change
necessary.

Important principles:

-   role belongs to organization
-   role permissions belong to role
-   global permission catalog defines available capabilities
-   users receive permissions through their role
-   global permission definitions are not copied into every organization

------------------------------------------------------------------------

# 11. USER → ROLE → PERMISSIONS

Users should receive permissions through their organization's role.

Conceptually:

User ↓ Organization ↓ Role ↓ Permissions

Do not duplicate the entire permission configuration onto every user
unless the current architecture has a compelling reason.

If a role's permissions change:

Staff role updated ↓ users assigned to Staff automatically receive new
permissions

Analyse how the current application caches role/user information and
ensure stale permissions are handled safely.

------------------------------------------------------------------------

# 12. SUPER ADMIN

The platform-level super_admin is different from organization roles.

Inspect the existing super_admin implementation.

Determine how super_admin should interact with:

-   global permission catalog
-   organization roles
-   role permissions
-   organization creation
-   default role creation

Only super_admin should be able to manage global permission definitions
or platform-level permission configuration.

Normal organization users must not be able to invent arbitrary new
global permissions.

Do not weaken existing super_admin security.

------------------------------------------------------------------------

# 13. PERMISSIONS CONTROL VISIBILITY

This is one of the most important requirements.

Permissions are not only about whether an operation is technically
allowed.

They also determine what the user can see and access.

For example:

If Staff has no READ permission:

staff = 0

then the user should NOT see:

-   Staff sidebar item
-   Staff icon
-   Staff navigation
-   Staff page
-   Staff actions
-   Staff data

And manually navigating to:

/admin/staff

must not provide access.

READ permission should therefore control page/resource visibility.

------------------------------------------------------------------------

# 14. SIDEBAR AND NAVIGATION

Sidebar/navigation must use the centralized permission system.

Conceptually:

{ label: "Reservations", path: "/reservations", resource:
"reservations", permission: Permission.READ }

The navigation system should determine whether the item is visible.

This should work consistently for:

-   desktop sidebar
-   mobile navigation
-   menus
-   dashboard shortcuts
-   other navigation surfaces

Inspect the existing navigation architecture and integrate with it.

Do not duplicate permission logic across multiple navigation components.

------------------------------------------------------------------------

# 15. ROUTE PROTECTION

A user without READ permission must not bypass the UI by manually typing
the URL.

Example:

Staff READ = 0

then:

sidebar: Staff hidden

/admin/staff: access denied / redirected

The exact implementation must fit the existing React Router v7
architecture.

Do not create a second route authorization system if one already exists.

------------------------------------------------------------------------

# 16. BUTTONS AND ACTIONS

CRUD permissions must control individual actions.

Example:

reservations = 15

means:

View reservations ✓ Create reservation ✓ Edit reservation ✓ Delete
reservation ✓

Example:

reservations = 5

means:

View reservations ✓ Create reservation ✗ Edit reservation ✓ Delete
reservation ✗

Therefore:

-   Create buttons depend on CREATE
-   Edit buttons depend on UPDATE
-   Delete buttons depend on DELETE
-   Page/resource visibility depends on READ

This must work for:

-   buttons
-   table row actions
-   action menus
-   dropdowns
-   forms
-   inline editing
-   dashboard actions
-   modals
-   other interactive controls

------------------------------------------------------------------------

# 17. FRONTEND IS NOT SECURITY

Hiding a button is NOT security.

Inspect:

firestore.rules

and all Firebase authorization logic.

The backend/data layer must enforce the same authorization rules.

A malicious user must not be able to bypass the UI and directly perform
an unauthorized Firestore operation.

Frontend: UX / visibility

Backend / Firebase: actual security

Both must be consistent.

------------------------------------------------------------------------

# 18. MULTI-TENANT SECURITY

These are separate concerns:

1.  What can the user do?
2.  Which organization's data can the user do it to?

A role with:

reservations = 15

means:

Full CRUD on authorized reservations.

It does NOT mean:

Full CRUD on every reservation in the entire TableTune database.

A user from Organization A must never access Organization B's data
merely because they have ALL permissions.

Inspect and preserve:

organizationId organization membership venue access role ownership
Firestore security rules any server-side authorization

Do not weaken tenant isolation.

------------------------------------------------------------------------

# 19. ORGANIZATION CREATION

Inspect the current organization/venue creation flow.

When a new organization is created, it must automatically receive:

Manager Hostess Staff

with the appropriate default permissions.

Determine where this currently happens.

If it does not exist, design it.

The process should be reliable enough that an organization cannot be
created without its required default roles.

------------------------------------------------------------------------

# 20. ROLE ASSIGNMENT

Inspect how users currently receive roles.

Determine:

-   where roleId is stored
-   whether users can have different roles per organization
-   how organization membership is represented
-   how venue access works
-   how role access interacts with multi-venue users

Do not unnecessarily redesign unrelated parts of the application.

Integrate the new permission architecture with the existing
user/organization/venue model.

------------------------------------------------------------------------

# 21. PERMISSION HELPER

There must be one centralized implementation for bitmask permissions.

Conceptually:

enum Permission { READ = 1, CREATE = 2, UPDATE = 4, DELETE = 8, ALL =
15, }

and:

hasPermission(userPermission, requiredPermission)

should use bitwise operations.

Do not duplicate permission calculations throughout the application.

If a suitable permission utility/hook already exists, refactor and reuse
it rather than creating a competing implementation.

------------------------------------------------------------------------

# 22. "ALL" CHECKBOX

For CRUD resources, provide an intuitive way to select all permissions.

For example:

Reservations

\[ \] All \[ \] Read \[ \] Create \[ \] Update \[ \] Delete

Internally:

All = 15

If Delete is unchecked:

15 → 7

If Update is also unchecked:

7 → 3

If Create is also unchecked:

3 → 1

If Read is also unchecked:

1 → 0

The exact UI should fit the existing TableTune MUI dark theme and
current Role Edit design.

------------------------------------------------------------------------

# 23. PRESERVE EXISTING DESIGN

Do not redesign the entire application.

Use the existing:

-   MUI
-   dark theme
-   SCSS
-   responsive design
-   role edit form
-   DashboardHeader
-   navigation conventions
-   mobile conventions

The task is to improve the authorization architecture and its UI, not
start an unrelated visual redesign.

------------------------------------------------------------------------

# 24. ANALYSE THE EXISTING CODEBASE

Before implementation, inspect at minimum:

-   authentication
-   users
-   roles
-   permissions
-   organizations
-   venues
-   reservations
-   tables
-   events
-   floor maps
-   dashboard
-   staff
-   sidebar/navigation
-   routes
-   Firebase services
-   Firestore rules
-   role edit UI
-   permission UI
-   permission hooks
-   permission utilities
-   Redux state
-   user state
-   tests
-   documentation

Search the entire codebase for:

permissions hasPermission can role roles permission permissionId roleId
organizationId dashboard.view reservations.view reservations.create
reservations.edit reservations.cancel staff.view staff.create
staff.update staff.delete

Also search for hardcoded role checks such as:

user.role === "manager" user.role === "staff" user.role === "hostess"

Determine which should be replaced by permission-based authorization.

------------------------------------------------------------------------

# 25. DO NOT CREATE DUPLICATE AUTHORIZATION SYSTEMS

If the codebase already contains things like:

usePermissions() PermissionGuard ProtectedRoute can() hasPermission()
RoleGuard AuthorizationGuard

or similar:

DO NOT automatically create new competing versions.

Analyse the existing architecture.

Then decide whether existing abstractions should be:

-   reused
-   extended
-   refactored
-   renamed
-   replaced

There should ultimately be ONE clear authorization architecture.

------------------------------------------------------------------------

# 26. MIGRATION FROM CURRENT PERMISSION MODEL

The current Firestore permission catalog contains documents such as:

dashboard.view reservations.view reservations.create reservations.edit
reservations.cancel staff.create staff.delete staff.update staff.view
...

Before changing anything, inspect all existing usage.

Create a migration plan from the current permission model to the new
model.

The migration must account for:

-   existing organizations
-   existing Manager roles
-   existing Hostess roles
-   existing Staff roles
-   existing users
-   existing permission documents
-   existing frontend permission checks
-   existing backend/Firebase checks
-   existing tests
-   existing Firestore rules
-   existing documentation

Do not simply delete old data and hope everything continues working.

------------------------------------------------------------------------

# 27. ROLE DELETION / CUSTOM ROLES

There are currently NO custom roles.

Therefore:

Do not implement role creation/deletion for organization users.

Do not implement role reassignment workflows related to deleting roles.

However, inspect the existing codebase for existing role deletion/create
functionality and remove or disable it where necessary so the product
matches this requirement.

The three organization roles are:

Manager Hostess Staff

and these should remain available for every organization.

------------------------------------------------------------------------

# 28. RESOURCE / PERMISSION MATRIX

During analysis, create an actual permission matrix based on the real
application.

For every relevant resource/capability identify:

-   resource name
-   Firestore collection/source
-   page/route
-   CRUD permissions
-   special permissions
-   sidebar/navigation item
-   current permission implementation
-   target permission implementation
-   current security rule
-   required changes

Do not invent resources.

Use actual repository files and application structure.

------------------------------------------------------------------------

# 29. REQUIRED ANALYSIS OUTPUT BEFORE IMPLEMENTATION

Before changing code, provide a detailed plan containing:

## A. Current Architecture

Explain exactly how roles and permissions currently work.

Reference actual files.

## B. Current Firestore Data Model

Explain:

permissions roles users organizations

and their relationships.

## C. Current Authorization

Explain:

-   frontend checks
-   route protection
-   sidebar checks
-   action/button checks
-   Firebase security checks
-   role checks

## D. Problems / Inconsistencies

Identify exactly what needs changing.

Do not invent problems.

## E. Target Architecture

Describe:

Global Permission Catalog ↓ Organization Roles ↓ Users ↓ Authorization

## F. Permission Matrix

Map the actual existing resources/capabilities to:

-   CRUD bitmask permissions
-   special capabilities

## G. Migration Plan

Explain how existing Firestore data and existing code transition safely.

## H. Frontend Plan

Explain changes to:

-   role edit UI
-   permission UI
-   sidebar
-   mobile navigation
-   routes
-   pages
-   buttons
-   action menus
-   hooks
-   utilities

## I. Firebase Security Plan

Explain exactly how Firestore/backend authorization will enforce
permissions and organization isolation.

## J. File-by-File Plan

Use ACTUAL repository paths.

For every file:

-   what changes
-   why
-   dependencies
-   risks

Do not invent paths.

## K. Testing Plan

Include:

-   permission bitmask unit tests
-   role tests
-   route tests
-   sidebar tests
-   button visibility tests
-   Firestore authorization tests
-   organization isolation tests
-   migration tests
-   regression tests

## L. Risks / Open Questions

Identify anything that must be resolved before implementation.

Do not hide uncertainty.

------------------------------------------------------------------------

# 30. EXAMPLE FINAL BEHAVIOR

Suppose the Staff role has:

reservations = 15 tables = 5 events = 1 staff = 0

Then:

Reservations: - sidebar visible - page visible - READ ✓ - CREATE ✓ -
UPDATE ✓ - DELETE ✓

Tables: - sidebar/page visible if READ exists - READ ✓ - CREATE ✗ -
UPDATE ✓ - DELETE ✗

Events: - sidebar/page visible if READ exists - READ ✓ - CREATE ✗ -
UPDATE ✗ - DELETE ✗

Staff: - sidebar hidden - route denied - page inaccessible - data
inaccessible - CREATE ✗ - UPDATE ✗ - DELETE ✗

The important rule is:

Role name does not directly determine UI behavior.

The role provides a permission set.

The permission set determines authorization.

------------------------------------------------------------------------

# 31. IMPORTANT ARCHITECTURAL RULE

Do not write normal resource authorization like:

if (user.role === "staff") { ... }

Instead use permission-based checks.

Conceptually:

can("reservations", Permission.READ) can("reservations",
Permission.CREATE) can("reservations", Permission.UPDATE)
can("reservations", Permission.DELETE)

The role name determines the permission configuration.

The permission configuration determines what the user can do.

The same authorization model must be used consistently across:

-   frontend visibility
-   routing
-   actions
-   services
-   Firebase/security layer

------------------------------------------------------------------------

# 32. SCALABILITY REQUIREMENT

The final architecture must remain fundamentally the same for:

1 organization 10 organizations 100 organizations 1,000 organizations
10,000+ organizations

Do not optimize prematurely for huge scale.

Organization-scoped role documents are expected and acceptable.

For example:

1,000 organizations × 3 default roles = 3,000 role documents.

This is not itself a scalability problem.

Focus on:

-   efficient reads
-   correct tenant scoping
-   centralized authorization
-   predictable permission resolution
-   caching where appropriate
-   Firestore security
-   avoiding duplicated permission definitions
-   maintainability

------------------------------------------------------------------------

# 33. IMPORTANT IMPLEMENTATION PRINCIPLES

ONE SOURCE OF TRUTH

There should be one centralized definition of CRUD permissions.

RESOURCE-BASED

Permissions belong to resources/capabilities, not arbitrary UI elements.

READ CONTROLS ACCESS

No READ permission means the user should generally not see or access
that resource.

CRUD CONTROLS ACTIONS

CREATE, UPDATE, DELETE control corresponding operations.

UI IS NOT SECURITY

Frontend checks are for UX.

Firebase/backend authorization is for security.

TENANT ISOLATION

A user can only operate on data belonging to organizations/venues they
are authorized to access.

AVOID HARDCODED ROLE CHECKS

Prefer permission-based authorization for resource access.

KEEP IT SIMPLE

Do not introduce an external IAM product, policy engine, or unnecessary
abstraction.

The solution should be:

-   centralized
-   simple
-   type-safe
-   testable
-   multi-tenant safe
-   scalable
-   easy for developers to understand
-   easy for future AI agents to understand

------------------------------------------------------------------------

# 34. DO NOT IMPLEMENT UNTIL THE PLAN IS COMPLETE

For the first phase of this task, ONLY:

ANALYSE UNDERSTAND DOCUMENT PLAN

Do not modify the codebase until the architecture and migration plan are
clear.

After presenting the plan, implementation can proceed in controlled
steps.

Do not:

-   create a second permission system
-   blindly delete existing authorization code
-   invent repository paths
-   invent resources
-   invent Firestore structures without checking the current code
-   weaken security rules
-   change unrelated UI
-   introduce custom roles
-   introduce role creation/deletion for organization users

The final result should be a clean, centralized, scalable TableTune
authorization system where:

Global Permission Catalog ↓ Organization's Manager / Hostess / Staff
roles ↓ User ↓ Permission resolution ↓ UI visibility + route access +
CRUD actions + Firebase authorization

And the same permission model must consistently answer:

"Can this user READ, CREATE, UPDATE, or DELETE this resource within
their authorized organization/venue scope?"
