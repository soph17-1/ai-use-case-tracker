# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Employees and managers are co-primary users of this internal business tool.

- Employees record workplace AI use cases, including the problem addressed, AI tool, department, and estimated hours saved per week. They manage only their own records and can see a manager's status and comment.
- Managers use the same employee capabilities for their own records. They also review all employees' use cases, filter by status and department, update status and comments, and view adoption metrics.

## Product Purpose

The AI Use-Case Tracker gives employees a place to document how they use AI at work and gives managers a structured way to review those use cases and monitor reported adoption.

Success means that employees can manage their own use cases, managers can review and update them, and the dashboard presents the specified weekly savings and adoption summaries accurately.

## Positioning

A focused internal tracker for recording and reviewing workplace AI use cases.

The product connects employee-submitted records with a manager review workflow and summaries of reported weekly hours saved. It makes no claim that the reported estimates are independently verified or that the product itself causes productivity gains.

## Operating Context

The app is used by employees and managers across departments. Employees submit and maintain their own records. Managers review records from all employees, filter the Manager Review page by status and department, and consult the separate Manager Dashboard page.

The product must work responsively on desktop and mobile. The original homework scope requires email/password authentication and a dedicated demo manager account for evaluation. The login page must display that dedicated fictional demo manager account's email and password so the grader can test the manager role. The credentials must not be invented or provisioned as part of this document work; they will be chosen and provisioned deliberately during authentication testing. They must be demo-only credentials and must never be real-user credentials.

## Capabilities and Constraints

Required capabilities:

- Email/password sign-up, login, and logout.
- Sign-up collects full name and department. Every new account is an employee; manager roles are assigned manually in Supabase.
- Employees create, read, edit, and delete only their own use cases. New records start with status `Idea`.
- Use cases include a title, problem, AI tool, department, weekly hours saved, status, and optional manager comment.
- Employees can see status and manager comments but cannot change them.
- Managers retain employee capabilities and can review all use cases, filter by status and department, change status, and add or edit a comment.
- Manager Review and Manager Dashboard are separate pages. Manager Review is a table-first page for inspecting and updating use cases. Manager Dashboard presents the four specified metrics.
- Manager Dashboard metric definitions:
  - Total weekly hours saved counts only use cases with status `In use`.
  - Use-case counts by status count all use cases.
  - Weekly hours saved by department includes all use cases.
  - Most-used AI tools counts all use cases.
- At least 10 fictional sample use cases across at least 3 departments are required for the homework dashboard.
- A footer link to the project's GitHub repository is required.
- Charts are optional. AI categorization and screenshot attachments are out of scope unless separately approved.

Security and technical constraints:

- Supabase database policies and logic remain the authority for access control. Frontend role checks only affect presentation.
- The frontend uses only the Supabase anon/publishable key. The service-role key must never be exposed in client code or repository files.
- Preserve the existing authentication architecture, database schema, triggers, permissions, and row-level security policies.
- The existing database-backed profile creation flow requires signup metadata containing `full_name` and `department_id`; the role is set to `employee` by the database.
- Use the existing React, Vite, Tailwind CSS, React Router Declarative Mode, and Supabase JS stack.
- Do not add optional stretch-goal features or extra business rules without approval.

## Brand Commitments

The product name is **AI Use-Case Tracker**.

The confirmed personality is clear and dependable, with a warm and encouraging tone. There are no organization logos, brand colors, or other external brand assets to preserve.

Interface copy should use plain language and neutral, respectful phrasing. Do not imply that AI use is automatically beneficial or present user-entered savings estimates as verified company-wide outcomes.

## Evidence on Hand

- The project specification and repository instructions define the required workflows, data fields, roles, and security constraints.
- The database migrations define departments, profiles, use cases, profile creation, timestamps, RLS, and authorization.
- The migrations seed department options. The homework requires at least 10 fictional sample use cases across at least 3 departments; those examples must be clearly treated as sample data.
- No testimonials, measured company results, demo manager credentials, or organization brand assets have been supplied for this document work. Do not invent them.

## Product Principles

1. Make recording and reviewing a use case straightforward.
2. Keep ownership and role boundaries clear in the experience.
3. Present reported values accurately and in context.
4. Make employee and manager workflows usable across screen sizes.
5. Keep interface language accessible, supportive, and free of hype.

## Accessibility & Inclusion

Proposed baseline: WCAG 2.2 AA for the interface. Provide readable text and controls, visible keyboard focus, labels and instructions that do not rely on placeholders alone, and status or error information that is not communicated by color alone. Support responsive layouts on desktop and mobile.
