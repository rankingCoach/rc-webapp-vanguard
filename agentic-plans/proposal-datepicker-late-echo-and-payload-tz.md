# Proposal: DatePicker late echo (K 2.8) and onChange payload time zone

Status: DECIDED A + A [decided-by-watchdog 2026-11-28]: keep `.472` parity for both, document the two consumer contracts, no product commit, no cut. Options B/C below are post-release and an OWNER DECISION (API additions or behaviour beyond parity are the user's call).

## 1. Facts

### 1.1 K 2.8 late echo
1. Shape: a section edit leaves the date incomplete, so DatePicker publishes `NaN`. The consumer answers LATE (timeout, debounce, async store, extra render) with `value={null}`.
2. Effect: the pending digit is lost and the field clears on the late null.
3. Parity: identical on shipped `.472` and on final5/final6. V2 measured 9 cells × 3 arms, all equal (`late.log`).
4. The synchronous null echo was fixed in 3624a5b3 (`ownInvalidDraft` in `DatePickerShell.tsx`). The late one is not covered, because the draft is released on the first accepted value.
5. rc-webapp reach [single: reading]: none. All 7 direct DatePicker call sites in 4 files answer synchronously or ignore falsy values, with no debounce, timeout or async echo:
   1. `GoogleAdsPerformanceDateRange.tsx:169/179`
   2. `BoostDuration.tsx:86`
   3. `PostCount.step.tsx:112/145`
   4. `EventsSetupFormMain.tsx:126/159`

### 1.2 Payload time zone
1. `onChange` receives epoch ms: `moment.valueOf()`, `DatePickerShell.tsx:204-208`.
2. The payload is the date shown in the field at the previous value's LOCAL wall-clock time (merged from the last valid value, like MUI X `mergeDateAndTime`). It is not midnight in UTC, and not necessarily local midnight. V2 `tz2.log`, 24 cells, final6 = `.472` in all of them:
   1. Fixture value UTC midnight, Europe/Berlin winter: payload `…T00:00Z` = 01:00 local.
   2. Same fixture, Berlin summer: `…T23:00Z` of the day BEFORE = 01:00 local.
   3. America/New_York: the field SHOWS the day before (UTC midnight = 19:00 local), and the payload's UTC date is the shown day + 1.
3. Consequence:
   1. A consumer that reads the payload in local time (`moment(ms).format('YYYY-MM-DD')`) gets the shown day, which is correct.
   2. A consumer that reads it in UTC (`toISOString()`, `moment.utc`) or that seeds the picker with UTC-midnight values gets a day shift that depends on zone and DST.
4. rc-webapp reach [single: reading] (full trace in §4):
   1. `BoostDuration` formats in local time: correct.
   2. `GoogleAdsPerformanceDateRange` converts calendar dates to local dates (`calendarDateToLocalDate`): correct.
   3. `EventsSetupFormMain`: local read, then a proper local→UTC conversion. OK.
   4. `PostCount`: local read; sends a zone-less local wall-clock string. Backend zone contract unknown (§4).

## 2. Options

### 2.1 K 2.8
1. **A (recommended): keep parity, document.** Agent docs + KNOWN-ISSUES rule: "echo the `NaN` synchronously or pass it through; never answer it later with `null`." No behaviour change, zero risk, no consumer affected today.
2. B (post-release, OWNER DECISION): hold the invalid draft until the field blurs or receives a VALID value, ignoring `null` while a section edit is pending. Risk: a deliberate programmatic clear (`@clear` while focused) during typing would be ignored. That cannot be told apart from a late echo without a timing heuristic, and it diverges from `.472` and MUI X. Needs the 185-cell typing story extended with late-clear arms, plus a V2 parity table.
3. C (post-release, OWNER DECISION): opt-in prop (`keepDraftOnNullEcho`), default off. Additive, but it adds API surface for a shape nobody uses.

### 2.2 Payload time zone
1. **A (recommended for this release): keep parity, document the contract.** "`onChange` = shown date at the previous value's local time of day; read it in local time; seed with local-midnight values." Add one typed helper to the docs (`moment(ms).format('YYYY-MM-DD')`), not to the API.
2. B (post-release, additive, OWNER DECISION): an opt-in `valueKind="localDay" | "utcDay"` that normalises the payload to local midnight or UTC midnight of the shown day. Default unchanged = parity. Needs its own tz matrix (Berlin winter/summer, New York, UTC, a +13/−11 zone) on both settings.
3. Not proposed: changing the default payload. It would silently change every existing consumer and break the 48/48 tz parity.

## 3. Decided (A + A): what follows
1. Docs only:
   1. KNOWN-ISSUES 2.8: add the consumer rule.
   2. New entry for the tz contract.
   3. Generated agent docs: the DatePicker `onChange` section.
2. No product commit, no new cut. The downstream trace is done (§4). No UTC read was found, so there is no KNOWN-ISSUES §3 entry.

## 4. Reach and downstream trace [single: reading, A, 2026-11-28]

### 4.1 How the reach was found
1. A grep of rc-webapp `html/react/src` for `DatePicker` imported from `vanguard`, excluding spec and stories files.
2. Wrappers and re-exports checked:
   1. `ai-conversations/agents-environment/vanguard-components.tsx:386`: `VanguardAgentsDateInput` passes props through, plus `closeOnCLickAway`.
   2. `ddd-agents-in-app/kit/recipes/composed-view-recipes.ts:966`: an agent recipe with a `DatePicker` node and string state (`min: "2026-10-28"`, `onChange: { set: "publishOn" }`).
   3. No other `as DatePicker` alias or re-export was found.
3. What the grep cannot see:
   1. DatePicker reached through a component that does not name it: the DateTimePicker internals and anything built on them.
   2. `DateRangePicker`, which has its own payload (`formatForStore`). Consumers: `AgentPhoneCallsDrawer`, `AdGroupInsightsHeader`, `AiVisibility`. Not traced.
   3. Admin/Nexus and other non-`html/react` frontends.
   4. Agent-generated views at runtime.
   5. Server-side handling of any submitted date.

### 4.2 Per site
| Site | Where the ms go | Read | Outcome |
|---|---|---|---|
| `BoostDuration.tsx:93-96` | `moment(ms).format('YYYY-MM-DD')` into the slice | local | OK |
| `GoogleAdsPerformanceDateRange.tsx:127+` | `handleCalendarDateChange`; values seeded through `calendarDateToLocalDate` (:37) | local | OK |
| `EventsSetupFormMain.tsx:133-136` → slice → `use-events-setup-form-createEventObject.ts:104-112` | `convertToMomentDateWithTime` (`helpers/date-helpers.ts:65`, local `YYYY-MM-DD` + user time), then Vanguard `mapDateTimePickerToBackendDate` (`DateTimePicker.helpers.ts:48`: `.local()` set time, `.utc()` format) | local, then explicit UTC conversion | OK |
| `PostCount.step.tsx:119-121/153-155` → `EngagementPlannerSetupStepper.slice` (number) → `_mappers/use-get-planner-setup-state-as-campaign-post-generate-dto.ts:25-33` | `getBackedDateFormat` (`helpers/date-helpers.ts:70`: `.utc().local()`, a no-op round trip, `YYYY-MM-DD HH:mm:ss`) | local wall clock incl. the carried time of day, sent with no zone | UNKNOWN: backend datetimes are documented as "written in UTC without a zone" (`date-helpers.ts`, comment after :79). If the server reads this string as UTC, the campaign start shifts by the zone offset (e.g. Berlin summer 00:30 local → stored 00:30Z = 02:30 local). A day change depends on the carried time and the server's read. Same on `.472` (payload parity). Not measured. Side note: the mapper's `:26-28` `moment().add(3,'hours')` discards its result (dead code). |
| `VanguardAgentsDateInput` / recipe `publishOn` | agent state | unknown | UNKNOWN (agent kit not traced) |
