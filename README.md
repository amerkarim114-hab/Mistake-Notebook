<!-- ak-author -->
<p align="center">
  <a href="https://eng-amer-karim.vercel.app"><img src="author.png" width="88" height="88" alt="Eng. Amer Karim"></a><br>
  <a href="https://eng-amer-karim.vercel.app"><b>Eng. Amer Karim</b> — Senior 2027 · One Day or Day One</a>
</p>

---

# Mistake Notebook (دفتر الأخطاء)

A notebook for the mistakes you make while studying and in exams. Log a mistake with its subject, lesson and the reason you made it. The app schedules reviews, shows what you get wrong most, and tells you which reason is behind most of your mistakes.

Live (GitHub Pages): https://amerkarim114-hab.github.io/Mistake-Notebook/

## Features

- Log: subject, lesson, question, your answer, the correct answer and how to reach it, cause (concept, memory, calculation, carelessness, misread question, time), a note.
- Spaced review: a new mistake is due tomorrow. A correct review moves it to 3, 7, 14 and 30 days, then it is marked as mastered. A wrong review sends it back to tomorrow.
- Log view with filters (subject, cause, text) and delete.
- Analysis: counts by cause and subject, the lessons with most mistakes, the last 8 weeks, and the top cause.
- Backup: export to JSON and restore from a file. Import validates every row, skips duplicates and reports how many were skipped.

## Data and privacy

Everything stays in the browser's local storage. There is no server, no account and no database. Clearing browser data deletes the notebook, so export a backup now and then.

## Develop

```
npm test        # 9 unit tests for the logic (dates, schedule, stats, import/export)
```

No build step, no dependencies. Serve the folder with any static server. Logic is in `src/logic.mjs`, UI in `app.js`.

Code: MIT.
