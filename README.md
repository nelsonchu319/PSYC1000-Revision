# PsychRevision — General Psychology Final Exam Hub

An interactive, zero-build, offline-capable (PWA) static revision web app for **General Psychology** based on **OpenStax *Psychology 2e*** (Chapters 1–16 + Cross-Chapter Capstone Pack, **360 exam-style questions**).

## Features
- **Dashboard**: Per-chapter progress, accuracy tracking, weakest-3 chapter alerts, and `Post-Midterm (10 Ch)` vs. `Cumulative (16 Ch)` scope toggle.
- **Global `Ctrl+K` Command Search**: Instant full-site search across 1,000+ indexed entries (all 16 chapters' concepts, confusable pairs, classic studies, theory vs. evidence tables, further reading, cross-chapter tables, and all 360 questions) with one-click deep-linking.
- **Chapter Study Guide (5 Sub-Tabs)**:
  - Bilingual core concepts (**192**) & classic studies (**180**) with exact **OpenStax PDF page references** and one-click **Active Recall** masking.
  - Confusable pairs comparison tables (**192**).
  - Data-driven **Interactive SVG Concept Maps** across all 16 chapters with toggleable gold confusable cross-links & concept inspector.
  - **Theory vs. Evidence** evaluation tables (**65** rows with Active Recall) + collapsible **Further Reading** primary literature (**49** classic papers with Google Scholar links).
- **Exam-Style Drill (Focus Mode + Keyboard Shortcuts)**: 16 chapters × 21 questions + **24 Cross-Chapter Capstone Scenarios** (**256 Part I single-choice** + **104 Part II multi-select**, including **18 *None are true* traps**), with 100% option-by-option bilingual breakdowns, single-question Focus Mode, and full keyboard shortcuts (`A–E`/`1–5`, `N`/`0`, `Enter`, `R`, `S`, `←`/`→`).
- **Trap Detector（捉字虱特訓模式）**: Dedicated sprint presets for all **104 Part II multi-select questions**, absolute-wording & direction-reversal traps, blind *None-are-True* mixes, and post-submit high-risk keyword radar.
- **Cross-Chapter Compare（跨章節綜合比較）**: 6 master tables (51 rows) with Active Recall and one-click chapter jump.
- **Timed Mock Exam & Mistake Bank**: Smart Sampling (**Weak/Unseen Priority**), quick scope presets, weighted scoring (Part I 60% + Part II 40%, strict & per-option scores), keyboard shortcuts, question flagging, and automatic mistake collection (master after 2 consecutive correct retries).
- **Offline PWA & Cross-Device Backup**: Installable to mobile home screen (`manifest.webmanifest` + `sw.js` offline cache) + versioned JSON Export / Import (**Merge** or **Replace**).

## Publish to GitHub Pages
1. Initialize Git and push to a GitHub repository (private source files in `materials/`, `data/raw_chapters/`, `EXAM_STYLE_GUIDE.md`, and `scripts/` are automatically excluded by `.gitignore`):
   ```bash
   git init
   git add .
   git commit -m "Deploy PsychRevision (16 chapters + Capstone, 360 questions, PWA)"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<repo-name>.git
   git push -u origin main
   ```
2. On GitHub, open **Settings → Pages**.
3. Under **Build and deployment → Source**, choose **Deploy from a branch**, select **`main`** and **`/ (root)`**, then click **Save**.
4. Wait ~1 minute and visit `https://<your-username>.github.io/<repo-name>/`.
