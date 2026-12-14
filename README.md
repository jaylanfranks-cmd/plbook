# PL Book

One app for a National Guard MP platoon leader. It replaces 13 separate templates. Type the roster once and every page uses it.
All data in it right now is made-up sample data.

## Where each old file went

| Old file | Now in the app |
|---|---|
| Leaders_Book_Template.xlsx | People: Roster, Readiness, Counseling, Awards, Promotions & schools, Who's out, Profiles; Equipment: Hand receipt |
| Platoon_Admin_Tracker.xlsx | People: Readiness (grid + due list) |
| NCOER_OER_Tracker_Company.xlsx | People: NCOER / OER |
| Duty_Roster_Tracker_Example.xlsx | Schedule: Duty roster (longest wait first, fairness check) |
| Troop_to_Task_Matrix.xlsx, Troop_to_Task_Full_Year.xlsx | Schedule: Troop to task (by drill or AT) + Who's out |
| Tasking_Tracker.xlsx | Schedule: Taskings (due list, by order) |
| Maintenance_Meeting_Tracker.xlsx | Equipment: Maintenance meeting, Fleet, Faults, Services |
| PL_First_90_Days_Tracker.xlsx | Plan: First 90 days (rewritten for a Guard PL), NCO 1-on-1s, Quick wins |
| First_30_Days_of_Command_Tracker.xlsx | Folded into the 90-day plan, the Dashboard and the Maintenance meeting |
| CONOP_sample.pptx | Plan: CONOP builder (prints a one-page CONOP) |
| TASKORD_Template.docx | Plan: TASKORD builder (Annex A can fill itself from a tasking) |
| Training_Plan_sample.pptx | Plan: Training plan |
| New for Guard / MP | Drill attendance & RST, Alert roster with recall test, MP quals (OC, Taser, ASP, CDO, crew), CDO gear, Annual training |

## Run it on this computer

```powershell
powershell -ExecutionPolicy Bypass -File tools\serve.ps1
```
Then open http://localhost:8642

## Notes
- Data saves in the browser on each device for now. Settings → "Download a backup" moves it between devices.
- "Viewing as" (top right) shows what a squad leader would see: only their squad.
- Before real Soldier info goes in, check your unit's rules on personal info. Never store SSNs or medical diagnoses.
