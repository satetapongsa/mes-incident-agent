# Architecture v2 - people, tasks and automation

Version 1 is the agent loop on the simulated MES (see README). Version 2 adds what a team needs to work with it:
sign-in, departments, a task workflow the agent drives, an assistant chat and a full activity history.

## Two databases, two jobs

| Database | Holds | Why |
|---|---|---|
| **Oracle 23ai** (container `mia-oracle`) | Simulated BMC Remedy tickets + Siemens Opcenter-style MES: incidents, worklogs, lots, equipment, roles, action requests, agent runs, MES audit | MES business rules stay in PL/SQL (approval, execution, transitions) - unchanged |
| **Supabase** (Postgres + Auth, cloud) | Users and sessions, profiles and app roles, departments and members, tasks, chat history, activity history | Real sign-in and real team data without building password storage ourselves |

The two are linked by ids only: `tasks.incident_id` = Oracle `INCIDENTS.incident_id`, `tasks.action_id` = Oracle
`ACTION_REQUESTS.id`, `departments.remedy_group` = Oracle `INCIDENTS.assigned_group`.

```mermaid
flowchart LR
    B([Browser]) -->|cookies only, /api/* only| W[web Next.js<br/>auth + BFF + role checks]
    W -->|Auth, reads with user JWT,<br/>writes with service key| S[(Supabase<br/>Auth + Postgres + RLS)]
    W -->|service token| R[remedy-api C#]
    W -->|runs, chat, verify| A[agent FastAPI]
    A -->|create / close tasks<br/>service key| S
    A -->|MCP| M[mcp-server] --> R --> O[(Oracle PL/SQL)]
    A -.-> L[(LLM: Groq gpt-oss-20b<br/>or mock)]
```

## Smart workflow (what people still do)

The agent does all analysis by itself (auto mode). People only press buttons:

| Step | Who | What happens |
|---|---|---|
| Ticket arrives | operator / simulator | New ticket in Remedy (Oracle) |
| Analyse | **agent** (auto mode) | triage, similar tickets, runbook, MCP reads, worklog, proposal |
| Task created | **agent** | Supabase `tasks` row for the department from triage (`waiting_approval` for a fix, `todo` for an escalation) with an AI summary |
| **Approve / Reject** | engineer, supervisor, admin | Approve -> PL/SQL executes -> agent verifies -> ticket Resolved -> task `done` automatically. Reject -> task `cancelled` |
| **Start** | department member | escalated task -> `in_progress`, assignee = this person |
| **Done** | assignee / lead | task `done`; the note becomes the ticket resolution in Remedy |

Every button press is written to `activity_log` (who, what, which ticket/task/department, when).

## Roles

| App role | Can |
|---|---|
| operator | sign in, open tickets, see everything, use the assistant, Start/Done tasks of own departments |
| engineer | + run the agent, inject failures, Approve/Reject proposals |
| supervisor | + reset demo data, manage members of any department |
| admin | + change app roles, create departments |

Department `lead` can add and remove members of that department. The first account that signs up becomes admin.

## Security

Trust boundaries: browser -> web, web -> Supabase / remedy-api / agent, agent -> Supabase, LLM output.

- **No keys in the browser.** `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SERVICE_TOKEN` and
  `LLM_API_KEY` exist only in server containers (no `NEXT_PUBLIC_` variables).
- **Sessions** are Supabase Auth cookies set by the server: `httpOnly`, `sameSite=lax`, `secure` behind HTTPS.
  Passwords are hashed by Supabase Auth (bcrypt); minimum 8 characters, checked again on our server.
- **Every page and every `/api/*` call** checks the session in Next.js middleware; the BFF then checks the role for
  the specific route. The user name sent to remedy-api comes from the session, never from the request body.
- **CSRF**: state-changing requests must come from the same origin (Origin header check) + `sameSite` cookies.
- **Rate limits**: sign-in and sign-up 10 per 15 min per IP (single web instance, in memory), assistant 20 per min.
- **RLS on every Supabase table**: signed-in users can read; nobody can write with the anon key; the server writes with
  the service key after its own checks. `activity_log` refuses UPDATE/DELETE by trigger.
- **Agent safety stays**: no execute tool, PL/SQL approval rules, prompt-injection guard. The assistant uses the
  same read-only tools and cannot approve or change anything. LLM output is shown as text (no HTML), never executed.
- **Personal data**: only email and display name. Chat history belongs to the user and can be cleared.

## Setup (once)

1. Create a Supabase project. **Authentication -> Providers -> Email**: enabled, *Confirm email* **off**, minimum
   password length 8.
2. **SQL Editor**: run `supabase/migrations/001_init.sql`.
3. Put the keys in `.env` (never in git, never in chat):
   `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (Project Settings -> API).
4. `docker compose up -d --build`, open http://localhost:3000, sign up: the first account is admin.

Without the Supabase variables the web runs in **local demo mode** (no sign-in, a banner says so), so the offline
demo never breaks.

## Runs on

Docker Compose on a laptop or any server with Docker (8 GB RAM). On a server put a reverse proxy with HTTPS in front
of port 3000 only; keep 1521, 5080, 8000, 8100 closed to the outside.
