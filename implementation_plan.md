# TSD Rally App Implementation Plan v2

## Goal
Update the TSD Rally App to support granular control over Speed Charts, Time Controls, and Settings as per user feedback.

## User Feedback Addressed
1. **Speed Chart**:
    - All entries must be fully editable (decimals supported).
    - "Start Time" field needed for the leg.
    - "Send to Nav" button to activate the chart.
2. **Navigation / TC**:
    - TC Entry must allow editing **TC Odo** (snapshot value) AND **Hit Time**.
3. **Settings**:
    - Dead Time should be in **seconds** (not just minutes).

## Proposed Changes

### 1. Data Models (`types.ts`)
- Check `RallyStatus`:
    - `deadTime`: change meaning to **seconds**? Or keep logic flexible. 
    - `startTime`: Ensure we have a clear way to set this from the Chart screen.

### 2. Store (`rallyStore.ts`)
- Update `setDeadTime` to accept seconds.
- Ensure `updateOdo` and state logic supports decimals (it already does, `number` is float).

### 3. Components

#### [A] Custom Editable Table (`SpeedChartManager.tsx`)
- Replace the mapped display with input fields for *every* cell so they are "typeable".
- Add a top-level input for **"Leg Start Time"**.
- Add a **"ACTIVATE / SEND TO NAV"** button that commits this chart + start time to the global store and redirects/notifies.

#### [B] Dashboard (`Dashboard.tsx`)
- **TC Logic**:
    - When "TC Reached" is clicked -> Open Modal.
    - Modal Input 1: **TC Odo** (Pre-filled with current Odo, but editable).
    - Modal Input 2: **Hit Time** (Pre-filled with now, editable).
    - Action: Calculate `Next Start Time = Hit Time + Dead Time`.
    - Action: Reset logic.

#### [C] Settings
- Add a Settings modal or screen? Or just add it to the Dashboard?
- User asked for "Settings page option". I will add a small Settings Icon/Modal to manage Dead Time (seconds).

## Verification Plan
- Manual test: Enter `12.5` km in chart.
- Manual test: Set Dead Time to `120` seconds.
- Manual test: Trigger TC, change Odo from `10.5` to `10.45` manually.
