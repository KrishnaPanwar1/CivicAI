# 🎬 CivicAI 8-Minute Demo Walkthrough Script

This script is structured for live product presentations, investor pitches, or civic agency demonstrations.

---

## ⏱️ Timeline & Route Guide

```
[00:00 - 01:15] Landing & Public Transparency Portal (/transparency)
[01:15 - 03:00] Citizen 3-Step Report Wizard & Live AI Triage (/report)
[03:00 - 04:30] Delivery Timeline & Citizen Verification (/track)
[04:30 - 05:45] Officer Kanban Queue & Retraining Feedback (/officer)
[05:45 - 06:45] Field Worker Mobile PWA Interface (/worker)
[06:45 - 08:00] Admin GIS Command Center & PDF Report Export (/admin)
```

---

## Scene 1: Public Transparency & City Overview (0:00 - 1:15)
1. **Navigate to**: `http://localhost:5173/transparency`
2. **Key Talking Points**:
   - "Welcome to CivicAI deployed for Dehradun Municipal Corporation. Before filing, notice how cities build trust: an Open Civic Data Portal showing live resolved count, on-time SLA rate ($94\%+$), and average turnaround."
   - "Show the **Recent Verified Resolutions** gallery with the interactive **Before/After Photo Comparison Slider**."
   - "Point out the **Ward SLA Performance Index** table — citizens can see their exact ward rankings in real time."

---

## Scene 2: 3-Step Report Wizard & Animated AI Chips (1:15 - 3:00)
1. **Navigate to**: `http://localhost:5173/report`
2. **Step 1 (Snap Photo)**:
   - Drop a photo (or camera on mobile).
   - Show instantaneous WebWorker compression and EXIF metadata stripping for privacy.
3. **Step 2 (Locate Pin)**:
   - Show the interactive Leaflet map centered in Dehradun.
   - Click "Use My Current Location" or drag the pin. Point out the automatic ward detection (*"Ward auto-assigned: Paltan Bazaar"*).
4. **Step 3 (AI Triage Preview)**:
   - Type in Hindi or English: *"Deep water pipeline leakage flooding the market road near shop #4"*.
   - Watch the animated **AI Triage Chips** pop up in $<300\text{ ms}$:
     - Category: `Water Leakage`
     - Confidence: `94%`
     - Department: `Water Supply & Jal Sansthan`
     - Priority: `High (Score 78)`
   - Expand the explainability pill to reveal: *"Decision based on: Flooding hazard, commercial transit corridor"*.
5. **Click Submit**:
   - Generates tracking ID (e.g. `CVC-2026-100801`) and QR code.

---

## Scene 3: Delivery-Style Tracking & Citizen Rating (3:00 - 4:30)
1. **Navigate to**: `http://localhost:5173/track/CVC-2026-100801`
2. **Key Talking Points**:
   - Point out the step-by-step delivery-style timeline (*Submitted → Triaged → Assigned → In Progress → Resolved*).
   - Demonstrate the **"Me Too" Community Upvote** button.
   - Point out the countdown SLA timer and the monsoon weather notice.
   - Scroll down to the **Citizen Verification**: click 5 Stars and submit confirmation. Mention the $+15$ Civic Points gamification reward.

---

## Scene 4: Department Officer Queue & Triage (4:30 - 5:45)
1. **Log in as**: `officer@civicai.gov.in` (Password: `password123`)
2. **Navigate to**: `http://localhost:5173/officer`
3. **Key Talking Points**:
   - Toggle between **List View** and **Kanban Board**.
   - Open any ticket drawer: click **"Reassign Ticket"**.
   - Highlight: *"CivicAI enforces good governance: an officer cannot reassign without a mandatory logged audit reason."*
   - Click **"Correct AI Classification"**: change category to record training ground truth for `scripts/retrain.py`.

---

## Scene 5: Field Worker Mobile View (5:45 - 6:45)
1. **Log in as**: `worker@civicai.gov.in` (Password: `password123`)
2. **Navigate to**: `http://localhost:5173/worker`
3. **Key Talking Points**:
   - Showcase mobile-optimized PWA layout designed for one-handed operation under direct sunlight.
   - Click the **"GPS Navigate"** button (launches Google Maps / OpenStreetMap turn-by-turn).
   - Click **"Mark as Resolved"**, capture an after-resolution photo, and complete the ticket.

---

## Scene 6: Admin GIS Command Center & PDF Export (6:45 - 8:00)
1. **Log in as**: `admin@civicai.gov.in` (Password: `password123`)
2. **Navigate to**: `http://localhost:5173/admin`
3. **Key Talking Points**:
   - Live KPI counters across 800 seeded complaints.
   - E9 **AI Daily Intelligence Briefing** summarizing active risks and action items.
   - Interactive GIS Map:
     - Toggle **Ward Choropleth** (shaded green, amber, red by risk level).
     - Toggle **Hotspots** (purple HDBSCAN convex hulls with severity scores).
     - Toggle **SLA Breaches** (pulsing red rings for overdue complaints).
   - Click any pin on the map to trigger the slide-over ticket drawer.
   - Click **"PDF Report"** on top bar: immediately downloads the high-res ReportLab executive monthly summary.
   - Click **"Ask CivicAI"** chat bubble at bottom right: ask *"What is the status of CVC-2026-100001?"* to demonstrate 24/7 automated citizen query resolution.
