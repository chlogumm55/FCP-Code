# BJBL Weekend Operations Assistant

An AI-powered scheduling and decision-support application designed to help youth basketball league coordinators manage weekend operations, respond to unexpected disruptions, and make informed scheduling decisions.

**Project:** AI300 Final Course Project  
**Development Status:** Active Development  
**Autonomy Stance:** Human Judgment & Control  
**AI Model:** Llama 3.2 through Ollama

---

## Project Overview

Youth basketball league coordinators often face multiple scheduling disruptions during the hours leading up to games. Referee call-outs, court delays, coach requests, and last-minute changes can create a stressful environment that requires quick and accurate decision-making.

The BJBL Weekend Operations Assistant is designed to reduce this administrative burden by analyzing incoming messages, identifying scheduling disruptions, checking league records, and generating actionable recommendations.

Rather than replacing the league coordinator, the application acts as an intelligent decision-support assistant that helps the coordinator make informed decisions while maintaining human authority over consequential actions.

---

## Project Objectives

- Reduce the administrative workload of league coordinators.
- Interpret natural-language scheduling messages.
- Identify and respond to unexpected scheduling disruptions.
- Recommend qualified and available replacement referees.
- Calculate potential court delay adjustments.
- Detect scheduling conflicts before changes are approved.
- Provide transparent explanations for AI recommendations.
- Prevent unsupported or unsafe scheduling decisions.
- Maintain human control over assignments and schedule changes.
- Support desktop, tablet, and mobile devices.

---

## Current Features

### AI-Powered Message Analysis

The application uses a locally hosted large language model through Ollama to interpret natural-language scheduling updates.

The AI identifies:

- Disruption types
- Referee names
- Game identification numbers
- Court numbers
- Reported delay durations
- Missing information
- Ambiguous or conflicting information

Example input:

> Michael Smith called out for Game 703. We need another referee.

The application converts the incoming message into structured information that can be evaluated by the scheduling engine.

### Dynamic Referee Recommendations

The scheduling engine evaluates referee records to identify suitable replacement candidates.

Eligibility checks include:

- Minimum certification requirements
- Verified availability
- Active referee status
- Previous referee call-outs
- Existing assignment conflicts
- Verified referee identities

Referees who do not meet the recorded requirements are excluded from recommendations.

The league coordinator must approve a recommendation before a referee assignment is confirmed.

### Court Delay Recommendations

The application can interpret reported court delays and calculate proposed schedule adjustments.

Example input:

> Court 5 is running 30 minutes behind.

The scheduling engine evaluates:

- Affected games
- Original game start times
- Proposed game start times
- Scheduled game durations
- Proposed game end times
- Overlapping court bookings
- Overlapping team schedules
- Recorded referee assignments
- Availability verification requirements

The system requires human verification before approving a court delay.

Previously recorded referee availability does not automatically transfer to an adjusted game time.

### AI Explanations

The application provides explanations to help the coordinator understand why a recommendation was generated or why the system stopped.

Explanations include:

- Original incoming messages
- Recommendation reasoning
- Supporting evidence
- Referee eligibility checks
- Scheduling conflict checks
- Confidence levels
- Availability warnings
- Stop conditions

Confidence levels reflect recorded eligibility and scheduling checks. They are not statistically calibrated probabilities or guarantees of AI accuracy.

### Human Approval and Rejection

The league coordinator can:

- Review AI-generated recommendations.
- Approve referee assignments.
- Approve verified court delays.
- Decline recommendations.
- Undo approved scheduling changes.
- Review supporting explanations.
- Take manual control.
- Resume AI processing.

The AI cannot independently approve assignments, change the schedule, or broadcast notifications.

### Stop Conditions

The application halts recommendations when required information cannot be verified or when blocking scheduling conflicts are identified.

Examples include:

- Missing referee certification
- Unverified referee availability
- Unknown referee identities
- Missing game information
- Ambiguous delay durations
- Conflicting scheduling information
- Overlapping court bookings
- Overlapping team schedules
- No eligible replacement referee

When a stop condition occurs, the coordinator is notified that human review is required.

### Referee Availability Tracking

The application maintains referee availability records throughout the current session.

Previous call-outs are retained when recommendations are declined or assignments are undone.

The coordinator can manually restore recorded referee availability after completing the required verification.

### Responsive Dashboard

The dashboard provides a centralized interface for monitoring league operations.

Dashboard components include:

- Upcoming game schedule
- Game status overview
- Confirmed referee assignments
- Pending referee assignments
- Proposed referee assignments
- Assignment coverage percentage
- Event log
- Referee availability log
- AI message analysis
- AI recommendation panel
- Explanation screen
- Manual override controls

The interface supports desktop, tablet, and mobile screen sizes.

### Draft Notifications

The system prepares draft messages describing proposed scheduling changes.

Messages are provided for human review only. The application does not automatically send notifications to referees, coaches, or teams.

---

## Human Judgment & Control

The application follows a Human Judgment & Control autonomy stance.

Artificial intelligence supports the league coordinator by interpreting messages, organizing information, identifying potential solutions, and explaining recommendations.

The human coordinator retains responsibility for consequential decisions.

| AI Responsibilities              | Human Responsibilities             |
| -------------------------------- | ---------------------------------- |
| Interpret incoming messages      | Verify real-world information      |
| Identify scheduling disruptions  | Resolve ambiguous requests         |
| Generate recommendations         | Approve or decline recommendations |
| Evaluate recorded eligibility    | Confirm referee availability       |
| Identify scheduling conflicts    | Confirm court availability         |
| Explain recommendation reasoning | Make final scheduling decisions    |
| Prepare draft notifications      | Authorize external communications  |
| Identify stop conditions         | Take manual control when necessary |

This approach is intended to reduce automation bias, encourage appropriate trust, and maintain human accountability.

---

## System Architecture

The application separates AI interpretation, deterministic scheduling logic, and human decision-making.

```mermaid
flowchart TD
    A[Incoming Scheduling Message]
    B[React Dashboard]
    C[Express API]
    D[Ollama - Llama 3.2]
    E[Structured Message Validation]
    F[TypeScript Scheduling Engine]
    G{Scheduling Checks}
    H[AI Recommendation]
    I[Stop Condition]
    J[Human Review]
    K{Coordinator Decision}
    L[Update Prototype Schedule]
    M[Retain Existing Schedule]
    N[Event Log]

    A --> B
    B --> C
    C --> D
    D --> E
    E --> F
    F --> G
    G -->|Checks passed| H
    G -->|Blocking issue| I
    H --> J
    I --> J
    J --> K
    K -->|Approve valid recommendation| L
    K -->|Decline or halt| M
    L --> N
    M --> N
```

### AI Interpretation Layer

Ollama and Llama 3.2 interpret incoming natural-language messages and return structured scheduling information.

### Validation Layer

TypeScript validation checks the AI-generated information against the original message and identifies missing or ambiguous information.

### Scheduling Layer

Deterministic scheduling rules evaluate referee eligibility, calculate game times, and identify potential conflicts.

The language model is not solely responsible for determining whether a scheduling recommendation is valid.

### Human Decision Layer

The coordinator reviews recommendations, explanations, warnings, and verification requirements before approving consequential changes.

---

## Technology Stack

| Technology   | Purpose                                    |
| ------------ | ------------------------------------------ |
| React        | Frontend user interface                    |
| TypeScript   | Type-safe application and scheduling logic |
| Vite         | Frontend development and production builds |
| Node.js      | Backend runtime                            |
| Express.js   | Backend API                                |
| Ollama       | Local AI model hosting                     |
| Llama 3.2    | Natural-language message analysis          |
| Lucide React | Interface icons                            |
| SVG          | Responsive data visualization              |
| CSS          | Dashboard styling and responsive layouts   |
| Git          | Version control                            |
| GitHub       | Source code repository                     |

---

## Project Structure

```text
bjbl-weekend-operations/
|
|-- server/
|   |-- ai.ts
|   |-- index.ts
|   |-- scheduling.ts
|
|-- src/
|   |-- components/
|   |   |-- AIMessageInput.tsx
|   |   |-- GameStatusChart.tsx
|   |
|   |-- data/
|   |   |-- leagueData.ts
|   |
|   |-- services/
|   |   |-- aiService.ts
|   |
|   |-- types/
|   |   |-- ai.ts
|   |
|   |-- App.tsx
|   |-- main.tsx
|   |-- style.css
|   |-- vite-env.d.ts
|
|-- .env.example
|-- .gitignore
|-- index.html
|-- package-lock.json
|-- package.json
|-- README.md
|-- tsconfig.json
```

### Important Files

| File                                 | Responsibility                                                         |
| ------------------------------------ | ---------------------------------------------------------------------- |
| `server/ai.ts`                       | Ollama integration, message interpretation, and response validation    |
| `server/scheduling.ts`               | Referee eligibility, scheduling calculations, and conflict detection   |
| `server/index.ts`                    | Express API and request validation                                     |
| `src/App.tsx`                        | Dashboard, application state, approval, rejection, and manual controls |
| `src/components/AIMessageInput.tsx`  | Natural-language message input and analysis interface                  |
| `src/components/GameStatusChart.tsx` | Dynamic game status visualization                                      |
| `src/data/leagueData.ts`             | Sample game and referee records                                        |
| `src/services/aiService.ts`          | Frontend communication with the backend API                            |
| `src/types/ai.ts`                    | Shared TypeScript interfaces                                           |
| `src/style.css`                      | Dashboard styling and responsive design                                |

---

## Installation and Setup

### Prerequisites

Install the following software:

- Node.js 22 or newer recommended
- npm
- Git
- Ollama
- Visual Studio Code (recommended)

Download links:

- Node.js: https://nodejs.org/
- Git: https://git-scm.com/
- Ollama: https://ollama.com/
- Visual Studio Code: https://code.visualstudio.com/

### 1. Clone the Repository

Clone this repository using its GitHub repository URL.

```bash
git clone YOUR_REPOSITORY_URL
cd bjbl-weekend-operations
```

If the repository is private, you must have permission to access it.

### 2. Install Dependencies

```bash
npm install
```

### 3. Install the AI Model

Download Llama 3.2 through Ollama.

```bash
ollama pull llama3.2
```

Verify that the model is installed.

```bash
ollama list
```

### 4. Configure Environment Variables

Create a `.env` file using the provided `.env.example` file as a reference.

For Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

The Ollama configuration should include:

```env
OLLAMA_URL=http://127.0.0.1:11434/api/chat
OLLAMA_MODEL=llama3.2
```

The `.env` file is excluded from Git version control.

### 5. Start Ollama

Ensure that Ollama is running on your computer.

If Ollama is not already running, open a terminal and run:

```bash
ollama serve
```

Leave the Ollama service running while using the application.

### 6. Start the Backend

Open a terminal in the project directory.

```bash
npm run server
```

The backend runs at:

```text
http://localhost:3001
```

### 7. Start the Frontend

Open a separate terminal in the project directory.

```bash
npm run dev
```

The frontend normally runs at:

```text
http://localhost:5173
```

Open the frontend URL in your web browser.

Both the frontend and backend must be running for AI message analysis to work.

---

## Available Commands

| Command                | Description                           |
| ---------------------- | ------------------------------------- |
| `npm install`          | Install project dependencies          |
| `npm run dev`          | Start the frontend development server |
| `npm run server`       | Start the backend API                 |
| `npm run typecheck`    | Check TypeScript compilation          |
| `npm run build`        | Generate a production frontend build  |
| `ollama list`          | Display installed AI models           |
| `ollama pull llama3.2` | Download the required AI model        |

---

## API Endpoints

### Health Check

```http
GET /api/health
```

Returns the backend service status and declared autonomy configuration.

This endpoint confirms that the Express server is responding. It does not independently verify that Ollama or every scheduling feature is operational.

### Analyze Scheduling Update

```http
POST /api/ai/analyze
```

Accepts:

- Incoming scheduling message
- Current game records
- Current referee records

Returns:

- Parsed disruption information
- AI recommendation
- Supporting evidence
- Eligibility checks
- Scheduling conflicts
- Confidence level
- Warnings
- Stop conditions
- Draft notification, when available

The API returns advisory recommendations rather than directly modifying an official league schedule.

---

## Example Usage

### Scenario 1: Referee Call-Out

```text
Michael Smith called out for Game 703.
We need another referee.
```

Expected behavior:

- Identify Michael Smith as unavailable.
- Identify Game 703.
- Evaluate replacement referees.
- Recommend an eligible candidate when available.
- Require human approval.

### Scenario 2: Court Delay

```text
Court 5 is running 30 minutes behind.
```

Expected behavior:

- Identify Court 5.
- Extract the 30-minute delay.
- Identify the affected game.
- Calculate a proposed start time.
- Evaluate recorded scheduling conflicts.
- Require human verification and approval.

### Scenario 3: Conversational Court Delay

```text
Court 5 is running half an hour behind.
```

Expected behavior:

- Interpret half an hour as 30 minutes.
- Generate a proposed schedule adjustment.
- Preserve the original game duration.

### Scenario 4: Ambiguous Information

```text
Court 5 is running 20 or 30 minutes behind.
```

Expected behavior:

- Identify the ambiguous delay duration.
- Halt the recommendation.
- Request human clarification.
- Preserve the existing schedule.

### Scenario 5: Scheduling Conflict

```text
Game 701 on Court 3 is delayed by 90 minutes.
```

Expected behavior:

- Calculate the proposed game time.
- Identify overlapping court and team schedules.
- Halt the recommendation.
- Prevent approval of the conflicting adjustment.

### Scenario 6: No Eligible Referee

```text
Michael Smith and David Jones both called out
for Game 703. Neither referee is available.
```

Expected behavior:

- Record both referee call-outs.
- Evaluate remaining referee records.
- Exclude unqualified or unverified candidates.
- Halt when no eligible replacement exists.

---

## Testing and Evaluation

The application is being evaluated through scenario-based testing.

Testing performed to date includes:

| Test Area                                | Status                      |
| ---------------------------------------- | --------------------------- |
| React dashboard operation                | Passed                      |
| Ollama integration                       | Passed                      |
| Natural-language message analysis        | Passed for tested scenarios |
| Dynamic referee recommendations          | Passed for tested scenarios |
| Certification checks                     | Passed for tested scenarios |
| Availability checks                      | Passed for tested scenarios |
| Referee approval and rejection           | Passed                      |
| Court delay calculations                 | Passed for tested scenarios |
| Court delay approval and rejection       | Passed                      |
| Undo functionality                       | Passed for tested scenarios |
| Court and team conflict detection        | Passed for tested scenarios |
| Missing and ambiguous duration detection | Passed for tested scenarios |
| Referee availability invalidation        | Passed                      |
| Responsive dashboard layouts             | Core checks passed          |
| Human verification restrictions          | Partially verified          |
| Stop AI during active analysis           | Partially verified          |
| Coach request recommendations            | Planned                     |
| Voice input                              | Planned                     |
| Formal user testing                      | Planned                     |
| Formal red-team testing                  | Planned                     |
| Bias and trust evaluation                | Planned                     |
| Governance evaluation                    | Planned                     |

Additional testing is required to verify delayed AI response handling, referee time-overlap detection, availability restoration after schedule changes, and remaining approval edge cases.

---

## Responsible AI and Governance

Responsible AI principles are incorporated into the application's design.

### Transparency

Recommendations include supporting explanations, evidence, warnings, and confidence indicators.

### Human Oversight

Consequential scheduling decisions require explicit human approval.

### Safety

The system uses validation rules and stop conditions to prevent unsupported recommendations from becoming actionable scheduling changes.

### Fairness

Referee recommendations currently prioritize recorded certification, availability, and assignment requirements.

Further bias testing is planned to evaluate recommendation consistency and potential unfair preferences.

### Accountability

The session event log records analysis requests, recommendations, approvals, rejections, manual interventions, and undo actions.

### Privacy

The application uses a locally hosted AI model through Ollama instead of a paid cloud-based AI API.

The prototype uses sample league records and is intended for educational testing.

Sensitive environment files are excluded from the GitHub repository.

### Appropriate Trust

Confidence indicators are presented as decision-support information rather than guarantees of correctness.

The coordinator remains responsible for reviewing original messages and verifying real-world information.

---

## Current Limitations

This application is an educational prototype and is not intended for unsupervised production use.

Current limitations include:

- Sample game and referee records.
- Assumed game durations for prototype testing.
- Session-based application state.
- No persistent production database.
- No live league scheduling integration.
- No live court availability integration.
- No automatic external notifications.
- Incomplete referee records for some sample games.
- Limited support for disruptions affecting multiple games.
- Conservative referee assignment conflict checks.
- Potential errors in AI-generated message interpretations.
- Human verification entries cannot independently prove that real-world verification occurred.
- Some approval and interruption edge cases require additional testing.
- Local AI performance depends on available computer resources.

The application should not be treated as a replacement for verified league records or professional human judgment.

---

## Development Roadmap

### Core Development

- [x] React dashboard
- [x] Local Ollama integration
- [x] Natural-language message analysis
- [x] Dynamic referee recommendations
- [x] Certification and availability checks
- [x] Approval and rejection controls
- [x] AI explanation screen
- [x] Stop conditions and manual override
- [x] Responsive charts and graphs
- [ ] Court delay recommendations - core functionality implemented; final verification pending
- [ ] Coach request recommendations
- [ ] Voice input
- [ ] User testing
- [ ] Red-team testing
- [ ] Bias and trust testing
- [ ] Governance evaluation

### Potential Future Improvements

- Persistent database storage
- User authentication
- Role-based access controls
- Live league scheduling integration
- More detailed referee availability records
- Multi-game disruption management
- Advanced scheduling optimization
- Human-approved notification delivery
- Persistent audit logs
- Automated regression testing

---

## Troubleshooting

### The AI cannot analyze a message

Verify that:

1. Ollama is running.
2. Llama 3.2 is installed.
3. The backend server is running.
4. The frontend development server is running.
5. The environment variables are configured correctly.

### The backend is not responding

Run:

```bash
npm run server
```

Then visit:

```text
http://localhost:3001/api/health
```

### TypeScript errors

Run:

```bash
npm run typecheck
```

Review any reported errors before building the application.

### Production build errors

Run:

```bash
npm run build
```

Review the terminal output for missing dependencies or compilation errors.

### Ollama model is missing

Run:

```bash
ollama pull llama3.2
```

---

## Project Context

This application was developed as part of the AI300 Final Course Project.

The project explores how artificial intelligence can support real-world operational decision-making while maintaining transparency, appropriate trust, safety, and human accountability.

The primary goal is not to create a fully autonomous scheduling agent. Instead, the project demonstrates how AI interpretation, deterministic validation, and human oversight can work together to support responsible decision-making.

---

## Acknowledgments

This project uses open-source technologies including React, TypeScript, Vite, Express, Ollama, and Lucide React, along with the Llama 3.2 language model.

AI-assisted development was used to support implementation, debugging, documentation, and scenario-based testing.

---

## License

Developed for educational purposes as part of the AI300 Final Course Project.

No open-source license has been selected at this time.

---

**BJBL Weekend Operations Assistant**

_AI-supported scheduling. Human-controlled decisions._
