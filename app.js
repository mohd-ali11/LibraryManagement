/* ============================================================
   LibraTrack — Library Management System
   Pure client-side app. Data persists in localStorage.
   ============================================================ */

const STORE_KEY = "libratrack_data_v1";
const LOAN_DAYS = 14;          // default loan period
const FINE_PER_DAY = 5;        // fine (currency units) per overdue day

/* ---------- State ---------- */
let db = { books: [], members: [], loans: [] };

function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) db = JSON.parse(raw);
  } catch (e) {
    console.error("Failed to load data", e);
  }
}

function save() {
  localStorage.setItem(STORE_KEY, JSON.stringify(db));
}

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- Helpers ---------- */
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

function fmtDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
}

function daysBetween(a, b) {
  return Math.floor((new Date(a) - new Date(b)) / (1000 * 60 * 60 * 24));
}

function bookById(id) { return db.books.find((b) => b.id === id); }
function memberById(id) { return db.members.find((m) => m.id === id); }

function availableCopies(book) {
  const issued = db.loans.filter((l) => l.bookId === book.id && !l.returnedOn).length;
  return book.copies - issued;
}

function loanStatus(loan) {
  if (loan.returnedOn) return { label: "Returned", cls: "ok" };
  const overdue = daysBetween(new Date(), loan.dueOn);
  if (overdue > 0) return { label: `Overdue ${overdue}d`, cls: "danger" };
  return { label: "On loan", cls: "warn" };
}

function loanFine(loan) {
  const end = loan.returnedOn ? loan.returnedOn : new Date().toISOString();
  const late = daysBetween(end, loan.dueOn);
  return late > 0 ? late * FINE_PER_DAY : 0;
}

/* ---------- Toast ---------- */
let toastTimer;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
}

/* ---------- Navigation ---------- */
function switchView(view) {
  $$(".nav-item").forEach((n) => n.classList.toggle("active", n.dataset.view === view));
  $$(".view").forEach((v) => v.classList.toggle("active", v.id === `view-${view}`));
  const titles = { dashboard: "Dashboard", books: "Books", members: "Members", loans: "Issue / Return" };
  $("#viewTitle").textContent = titles[view] || view;
}

$$(".nav-item").forEach((btn) =>
  btn.addEventListener("click", () => switchView(btn.dataset.view))
);

/* ---------- Rendering ---------- */
let searchTerm = "";

function renderAll() {
  renderDashboard();
  renderBooks();
  renderMembers();
  renderLoans();
  save();
}

function renderDashboard() {
  $("#statBooks").textContent = db.books.reduce((s, b) => s + b.copies, 0);
  $("#statAvailable").textContent = db.books.reduce((s, b) => s + availableCopies(b), 0);
  $("#statMembers").textContent = db.members.length;
  $("#statOverdue").textContent = db.loans.filter(
    (l) => !l.returnedOn && daysBetween(new Date(), l.dueOn) > 0
  ).length;

  const recent = [...db.loans].sort((a, b) => new Date(b.issuedOn) - new Date(a.issuedOn)).slice(0, 6);
  const body = $("#recentLoans");
  body.innerHTML = "";
  $("#recentEmpty").style.display = recent.length ? "none" : "block";
  recent.forEach((l) => {
    const st = loanStatus(l);
    const book = bookById(l.bookId);
    const member = memberById(l.memberId);
    body.insertAdjacentHTML("beforeend", `
      <tr>
        <td>${book ? esc(book.title) : "—"}</td>
        <td>${member ? esc(member.name) : "—"}</td>
        <td>${fmtDate(l.issuedOn)}</td>
        <td>${fmtDate(l.dueOn)}</td>
        <td><span class="badge ${st.cls}">${st.label}</span></td>
      </tr>`);
  });
}

function renderBooks() {
  const body = $("#booksBody");
  body.innerHTML = "";
  const list = db.books.filter((b) => matches(b.title, b.author, b.isbn, b.category));
  $("#booksEmpty").style.display = list.length ? "none" : "block";
  list.forEach((b) => {
    const avail = availableCopies(b);
    body.insertAdjacentHTML("beforeend", `
      <tr>
        <td><strong>${esc(b.title)}</strong></td>
        <td>${esc(b.author)}</td>
        <td>${esc(b.isbn || "—")}</td>
        <td>${esc(b.category || "—")}</td>
        <td>${b.copies}</td>
        <td><span class="badge ${avail > 0 ? "ok" : "danger"}">${avail} available</span></td>
        <td>
          <button class="row-btn" onclick="editBook('${b.id}')">Edit</button>
          <button class="row-btn danger" onclick="deleteBook('${b.id}')">Delete</button>
        </td>
      </tr>`);
  });
}

function renderMembers() {
  const body = $("#membersBody");
  body.innerHTML = "";
  const list = db.members.filter((m) => matches(m.name, m.email, m.phone));
  $("#membersEmpty").style.display = list.length ? "none" : "block";
  list.forEach((m) => {
    const held = db.loans.filter((l) => l.memberId === m.id && !l.returnedOn).length;
    body.insertAdjacentHTML("beforeend", `
      <tr>
        <td><strong>${esc(m.name)}</strong></td>
        <td>${esc(m.email || "—")}</td>
        <td>${esc(m.phone || "—")}</td>
        <td>${held}</td>
        <td>
          <button class="row-btn" onclick="editMember('${m.id}')">Edit</button>
          <button class="row-btn danger" onclick="deleteMember('${m.id}')">Delete</button>
        </td>
      </tr>`);
  });
}

function renderLoans() {
  const body = $("#loansBody");
  body.innerHTML = "";
  const list = [...db.loans].sort((a, b) => {
    if (!!a.returnedOn !== !!b.returnedOn) return a.returnedOn ? 1 : -1;
    return new Date(b.issuedOn) - new Date(a.issuedOn);
  });
  $("#loansEmpty").style.display = list.length ? "none" : "block";
  list.forEach((l) => {
    const st = loanStatus(l);
    const book = bookById(l.bookId);
    const member = memberById(l.memberId);
    const fine = loanFine(l);
    body.insertAdjacentHTML("beforeend", `
      <tr>
        <td>${book ? esc(book.title) : "—"}</td>
        <td>${member ? esc(member.name) : "—"}</td>
        <td>${fmtDate(l.issuedOn)}</td>
        <td>${fmtDate(l.dueOn)}</td>
        <td><span class="badge ${st.cls}">${st.label}</span></td>
        <td>${fine > 0 ? `<span class="badge danger">₹${fine}</span>` : "—"}</td>
        <td>${l.returnedOn
          ? `<span class="badge ok">✔ ${fmtDate(l.returnedOn)}</span>`
          : `<button class="row-btn success" onclick="returnLoan('${l.id}')">Return</button>`}</td>
      </tr>`);
  });
}

function matches(...fields) {
  if (!searchTerm) return true;
  return fields.some((f) => (f || "").toLowerCase().includes(searchTerm));
}

function esc(str) {
  return String(str).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/* ---------- Global search ---------- */
$("#globalSearch").addEventListener("input", (e) => {
  searchTerm = e.target.value.trim().toLowerCase();
  renderBooks();
  renderMembers();
});

/* ============================================================
   Modal system
   ============================================================ */
const overlay = $("#modalOverlay");
const modalForm = $("#modalForm");

function openModal(title, fieldsHtml, onSubmit) {
  $("#modalTitle").textContent = title;
  modalForm.innerHTML = fieldsHtml + `
    <div class="modal-actions">
      <button type="button" class="row-btn" id="modalCancel">Cancel</button>
      <button type="submit" class="primary-btn">Save</button>
    </div>`;
  overlay.classList.add("open");
  modalForm.onsubmit = (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(modalForm).entries());
    if (onSubmit(data) !== false) closeModal();
  };
  $("#modalCancel").onclick = closeModal;
  const first = modalForm.querySelector("input, select");
  if (first) first.focus();
}

function closeModal() { overlay.classList.remove("open"); modalForm.onsubmit = null; }
$("#modalClose").onclick = closeModal;
overlay.addEventListener("click", (e) => { if (e.target === overlay) closeModal(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });

function field(label, name, opts = {}) {
  const { type = "text", value = "", required = true, placeholder = "" } = opts;
  return `
    <div class="field">
      <label>${label}</label>
      <input type="${type}" name="${name}" value="${esc(value)}"
        placeholder="${esc(placeholder)}" ${required ? "required" : ""} />
    </div>`;
}

function selectField(label, name, options, selected) {
  const opts = options.map((o) =>
    `<option value="${o.value}" ${o.value === selected ? "selected" : ""}>${esc(o.label)}</option>`
  ).join("");
  return `<div class="field"><label>${label}</label><select name="${name}" required>${opts}</select></div>`;
}

/* ============================================================
   Books CRUD
   ============================================================ */
$("#addBookBtn").onclick = () => {
  openModal("Add Book",
    field("Title", "title", { placeholder: "The Great Gatsby" }) +
    field("Author", "author", { placeholder: "F. Scott Fitzgerald" }) +
    field("ISBN", "isbn", { required: false, placeholder: "978-0-..." }) +
    field("Category", "category", { required: false, placeholder: "Fiction" }) +
    field("Copies", "copies", { type: "number", value: "1" }),
    (data) => {
      db.books.push({
        id: uid(),
        title: data.title.trim(),
        author: data.author.trim(),
        isbn: data.isbn.trim(),
        category: data.category.trim(),
        copies: Math.max(1, parseInt(data.copies) || 1),
      });
      renderAll();
      toast("Book added");
    });
};

window.editBook = (id) => {
  const b = bookById(id);
  if (!b) return;
  openModal("Edit Book",
    field("Title", "title", { value: b.title }) +
    field("Author", "author", { value: b.author }) +
    field("ISBN", "isbn", { value: b.isbn, required: false }) +
    field("Category", "category", { value: b.category, required: false }) +
    field("Copies", "copies", { type: "number", value: b.copies }),
    (data) => {
      const issued = b.copies - availableCopies(b);
      const newCopies = Math.max(1, parseInt(data.copies) || 1);
      if (newCopies < issued) {
        toast(`Can't set below ${issued} — copies are on loan`);
        return false;
      }
      Object.assign(b, {
        title: data.title.trim(),
        author: data.author.trim(),
        isbn: data.isbn.trim(),
        category: data.category.trim(),
        copies: newCopies,
      });
      renderAll();
      toast("Book updated");
    });
};

window.deleteBook = (id) => {
  const active = db.loans.some((l) => l.bookId === id && !l.returnedOn);
  if (active) return toast("Can't delete — copies are on loan");
  if (!confirm("Delete this book?")) return;
  db.books = db.books.filter((b) => b.id !== id);
  db.loans = db.loans.filter((l) => l.bookId !== id);
  renderAll();
  toast("Book deleted");
};

/* ============================================================
   Members CRUD
   ============================================================ */
$("#addMemberBtn").onclick = () => {
  openModal("Add Member",
    field("Name", "name", { placeholder: "Jane Doe" }) +
    field("Email", "email", { type: "email", required: false, placeholder: "jane@mail.com" }) +
    field("Phone", "phone", { required: false, placeholder: "+91 ..." }),
    (data) => {
      db.members.push({
        id: uid(),
        name: data.name.trim(),
        email: data.email.trim(),
        phone: data.phone.trim(),
      });
      renderAll();
      toast("Member added");
    });
};

window.editMember = (id) => {
  const m = memberById(id);
  if (!m) return;
  openModal("Edit Member",
    field("Name", "name", { value: m.name }) +
    field("Email", "email", { type: "email", value: m.email, required: false }) +
    field("Phone", "phone", { value: m.phone, required: false }),
    (data) => {
      Object.assign(m, { name: data.name.trim(), email: data.email.trim(), phone: data.phone.trim() });
      renderAll();
      toast("Member updated");
    });
};

window.deleteMember = (id) => {
  const active = db.loans.some((l) => l.memberId === id && !l.returnedOn);
  if (active) return toast("Can't delete — member holds books");
  if (!confirm("Delete this member?")) return;
  db.members = db.members.filter((m) => m.id !== id);
  renderAll();
  toast("Member deleted");
};

/* ============================================================
   Issue / Return
   ============================================================ */
$("#issueBtn").onclick = () => {
  const availBooks = db.books.filter((b) => availableCopies(b) > 0);
  if (!availBooks.length) return toast("No available books to issue");
  if (!db.members.length) return toast("Add a member first");

  const dueDefault = new Date(Date.now() + LOAN_DAYS * 86400000).toISOString().slice(0, 10);
  openModal("Issue Book",
    selectField("Book", "bookId", availBooks.map((b) => ({ value: b.id, label: `${b.title} (${availableCopies(b)} left)` })), availBooks[0].id) +
    selectField("Member", "memberId", db.members.map((m) => ({ value: m.id, label: m.name })), db.members[0].id) +
    field("Due date", "dueOn", { type: "date", value: dueDefault }),
    (data) => {
      const book = bookById(data.bookId);
      if (!book || availableCopies(book) <= 0) { toast("Book no longer available"); return false; }
      db.loans.push({
        id: uid(),
        bookId: data.bookId,
        memberId: data.memberId,
        issuedOn: new Date().toISOString(),
        dueOn: new Date(data.dueOn).toISOString(),
        returnedOn: null,
      });
      renderAll();
      toast("Book issued");
    });
};

window.returnLoan = (id) => {
  const loan = db.loans.find((l) => l.id === id);
  if (!loan || loan.returnedOn) return;
  loan.returnedOn = new Date().toISOString();
  const fine = loanFine(loan);
  renderAll();
  toast(fine > 0 ? `Returned — fine due: ₹${fine}` : "Book returned");
};

/* ============================================================
   Sample data + reset
   ============================================================ */
$("#seedBtn").onclick = () => {
  if (db.books.length || db.members.length) {
    if (!confirm("This will add sample records on top of your data. Continue?")) return;
  }
  const books = [
    ["The Great Gatsby", "F. Scott Fitzgerald", "978-0743273565", "Classic", 3],
    ["1984", "George Orwell", "978-0451524935", "Dystopian", 4],
    ["To Kill a Mockingbird", "Harper Lee", "978-0061120084", "Fiction", 2],
    ["Clean Code", "Robert C. Martin", "978-0132350884", "Programming", 5],
    ["Sapiens", "Yuval Noah Harari", "978-0062316097", "History", 3],
  ];
  const members = [
    ["Aarav Sharma", "aarav@mail.com", "+91 98765 43210"],
    ["Diya Patel", "diya@mail.com", "+91 91234 56780"],
    ["Rohan Mehta", "rohan@mail.com", "+91 99887 66554"],
  ];
  books.forEach(([title, author, isbn, category, copies]) =>
    db.books.push({ id: uid(), title, author, isbn, category, copies }));
  members.forEach(([name, email, phone]) =>
    db.members.push({ id: uid(), name, email, phone }));

  // one active loan + one overdue loan for demo
  const b = db.books[0], b2 = db.books[1], m = db.members[0], m2 = db.members[1];
  db.loans.push({
    id: uid(), bookId: b.id, memberId: m.id,
    issuedOn: new Date().toISOString(),
    dueOn: new Date(Date.now() + LOAN_DAYS * 86400000).toISOString(),
    returnedOn: null,
  });
  db.loans.push({
    id: uid(), bookId: b2.id, memberId: m2.id,
    issuedOn: new Date(Date.now() - 20 * 86400000).toISOString(),
    dueOn: new Date(Date.now() - 6 * 86400000).toISOString(),
    returnedOn: null,
  });

  renderAll();
  toast("Sample data loaded");
};

$("#resetBtn").onclick = () => {
  if (!confirm("Delete ALL data permanently?")) return;
  db = { books: [], members: [], loans: [] };
  searchTerm = "";
  $("#globalSearch").value = "";
  renderAll();
  toast("All data cleared");
};

/* ---------- Init ---------- */
load();
renderAll();
