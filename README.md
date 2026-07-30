# 📚 LibraTrack — Library Management System

A clean, self-contained library management web app. No installs, no server, no build step — just open it in a browser. All data is saved in your browser via `localStorage`.

## Features

- **Dashboard** — total books, available copies, member count, overdue loans, and recent activity.
- **Books** — add / edit / delete books with title, author, ISBN, category, and copy count.
- **Members** — register and manage library members.
- **Issue / Return** — issue a book to a member with a due date, then return it later.
- **Fines** — automatically calculated for overdue returns (₹5/day by default).
- **Search** — live search across books and members from the top bar.
- **Sample data** — one click to load demo books, members, and loans.

## How to run

1. Open the `library-management` folder.
2. Double-click **`index.html`** (it opens in your default browser).

That's it. To start with example records, click **"Load sample data"** in the sidebar.

## Files

| File | Purpose |
|------|---------|
| `index.html` | Page structure and layout |
| `styles.css` | Styling and responsive design |
| `app.js` | App logic + localStorage persistence |

## Configuration

You can tweak these constants at the top of `app.js`:

```js
const LOAN_DAYS = 14;     // default loan period (days)
const FINE_PER_DAY = 5;   // fine per overdue day
```

## Notes

- Data lives only in the browser you use. Clearing site data or using a different browser starts fresh.
- Use **"Reset all data"** in the sidebar to wipe everything.
- A book can't be deleted while copies are on loan; a member can't be deleted while holding books.
