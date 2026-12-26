let students = [];
let arrangement = { seating: [], unassigned: [] };

const message = document.getElementById("message");

async function api(url, options = {}) {
    const response = await fetch(url, {
        credentials: "same-origin",
        ...options,
        headers: {
            ...(options.headers || {}),
            ...(options.body ? { "Content-Type": "application/json" } : {})
        }
    });

    const data = await response.json().catch(() => ({}));

    if (response.status === 401) {
        window.location.href = "/admin";
        throw new Error("Please log in again.");
    }

    if (!response.ok) {
        throw new Error(data.error || "Request failed.");
    }

    return data;
}

function showMessage(text, type = "success") {
    message.textContent = text;
    message.className = "message " + type;
}

async function loadStudents() {
    students = await api("/api/admin/students");
    renderStudents();
    populateStudentOptions();
}

function renderStudents() {
    const table = document.getElementById("studentTable");

    if (!students.length) {
        table.innerHTML = '<tr><td colspan="3">No students found.</td></tr>';
        return;
    }

    table.innerHTML = students.map(student => `
        <tr>
            <td>${escapeHTML(student.Roll_Number)}</td>
            <td>${escapeHTML(student.Subject)}</td>
            <td>
                <button class="action-btn edit-btn"
                    data-action="edit"
                    data-roll="${escapeHTML(student.Roll_Number)}">Edit</button>
                <button class="action-btn delete-btn"
                    data-action="delete"
                    data-roll="${escapeHTML(student.Roll_Number)}">Delete</button>
            </td>
        </tr>
    `).join("");
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function populateStudentOptions() {
    const select = document.getElementById("moveRoll");
    select.innerHTML = '<option value="">Select student</option>';

    students.forEach(student => {
        const option = document.createElement("option");
        option.value = student.Roll_Number;
        option.textContent = `${student.Roll_Number} - ${student.Subject}`;
        select.appendChild(option);
    });
}

function startEdit(roll) {
    const student = students.find(s => s.Roll_Number === roll);
    if (!student) return;

    document.getElementById("oldRoll").value = student.Roll_Number;
    document.getElementById("rollNumber").value = student.Roll_Number;
    document.getElementById("subject").value = student.Subject;
    document.getElementById("saveStudentBtn").textContent = "Update Student";
    document.getElementById("cancelEditBtn").hidden = false;

    document.getElementById("rollNumber").focus();
}

function resetStudentForm() {
    document.getElementById("studentForm").reset();
    document.getElementById("oldRoll").value = "";
    document.getElementById("saveStudentBtn").textContent = "Add Student";
    document.getElementById("cancelEditBtn").hidden = true;
}

document.getElementById("studentForm").addEventListener("submit", async event => {
    event.preventDefault();

    const oldRoll = document.getElementById("oldRoll").value;
    const Roll_Number = document.getElementById("rollNumber").value.trim();
    const Subject = document.getElementById("subject").value.trim();

    try {
        const editing = Boolean(oldRoll);
        const url = editing
            ? `/api/admin/students/${encodeURIComponent(oldRoll)}`
            : "/api/admin/students";

        await api(url, {
            method: editing ? "PUT" : "POST",
            body: JSON.stringify({ Roll_Number, Subject })
        });

        resetStudentForm();
        await loadStudents();
        await loadSeating();
        showMessage(editing ? "Student updated." : "Student added.");
    } catch (error) {
        showMessage(error.message, "error");
    }
});

document.getElementById("studentTable").addEventListener("click", async event => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    const roll = button.dataset.roll;

    if (button.dataset.action === "edit") {
        startEdit(roll);
        return;
    }

    if (!confirm(`Delete student ${roll}?`)) return;

    try {
        await api(`/api/admin/students/${encodeURIComponent(roll)}`, {
            method: "DELETE"
        });

        await loadStudents();
        await loadSeating();
        showMessage("Student deleted.");
    } catch (error) {
        showMessage(error.message, "error");
    }
});

document.getElementById("cancelEditBtn").addEventListener("click", resetStudentForm);

async function loadSeating() {
    arrangement = await api("/api/admin/seating");

    if (!Array.isArray(arrangement.seating)) {
        throw new Error("The seating response is missing its seating list.");
    }

    renderSeating();
}

function renderSeating() {
    const rooms = arrangement.seating || [];
    const unassigned = arrangement.unassigned || [];

    const capacity = rooms.reduce(
        (total, room) => total + room.benches * room.seats_per_bench, 0
    );

    const assigned = rooms.reduce(
        (total, room) => total + room.seats.filter(Boolean).length, 0
    );

    document.getElementById("totalStudents").textContent = students.length;
    document.getElementById("assignedStudents").textContent = assigned;
    document.getElementById("availableSeats").textContent =
        Math.max(0, capacity - assigned);
    document.getElementById("classroomCount").textContent = rooms.length;

    renderRoomOptions(rooms);

    const layout = document.getElementById("seatingLayout");
    const details = [];

    if (!rooms.length) {
        layout.innerHTML = "<p>No classroom seating has been generated.</p>";
    } else {
        layout.innerHTML = rooms.map(room => {
            let benchesHTML = "";

            for (let bench = 0; bench < room.benches; bench++) {
                let seatsHTML = "";

                for (let seat = 0; seat < room.seats_per_bench; seat++) {
                    const index = bench * room.seats_per_bench + seat;
                    const student = room.seats[index];

                    if (student) {
                        seatsHTML += `
                            <div class="seat">
                                <strong>${escapeHTML(student.Roll_Number)}</strong>
                                <small>${escapeHTML(student.Subject)}</small>
                                <small>Seat ${seat + 1}</small>
                            </div>`;

                        details.push({
                            roll: student.Roll_Number,
                            subject: student.Subject,
                            room: room.room,
                            bench: bench + 1,
                            seat: seat + 1
                        });
                    } else {
                        seatsHTML += `
                            <div class="seat empty">
                                Empty
                                <small>Seat ${seat + 1}</small>
                            </div>`;
                    }
                }

                benchesHTML += `
                    <div class="bench-row">
                        <div class="bench-label">Bench ${bench + 1}</div>
                        ${seatsHTML}
                    </div>`;
            }

            return `
                <div class="room-card">
                    <h3>${escapeHTML(room.room)}</h3>
                    ${benchesHTML}
                </div>`;
        }).join("");
    }

    const seatingTable = document.getElementById("seatingTable");

    seatingTable.innerHTML = details.length
        ? details.map(item => `
            <tr>
                <td>${escapeHTML(item.roll)}</td>
                <td>${escapeHTML(item.subject)}</td>
                <td>${escapeHTML(item.room)}</td>
                <td>${item.bench}</td>
                <td>${item.seat}</td>
            </tr>`).join("")
        : '<tr><td colspan="5">No students assigned.</td></tr>';

    document.getElementById("unassignedList").innerHTML = unassigned.length
        ? unassigned.map(student =>
            `<p>${escapeHTML(student.Roll_Number)} - ${escapeHTML(student.Subject)}</p>`
          ).join("")
        : "<p>No unassigned students.</p>";
}

function renderRoomOptions(rooms) {
    const select = document.getElementById("moveRoom");
    select.innerHTML = '<option value="">Select classroom</option>';

    rooms.forEach(room => {
        const option = document.createElement("option");
        option.value = room.room;
        option.textContent = room.room;
        select.appendChild(option);
    });
}

document.getElementById("generateBtn").addEventListener("click", async () => {
    try {
        await api("/api/admin/generate", { method: "POST" });
        await loadStudents();
        await loadSeating();
        showMessage("New seating arrangement generated.");
    } catch (error) {
        showMessage(error.message, "error");
    }
});

document.getElementById("moveForm").addEventListener("submit", async event => {
    event.preventDefault();

    const roll = document.getElementById("moveRoll").value;
    const room = document.getElementById("moveRoom").value;
    const bench = Number(document.getElementById("moveBench").value);
    const seat = Number(document.getElementById("moveSeat").value);

    try {
        await api("/api/admin/move", {
            method: "POST",
            body: JSON.stringify({ roll, room, bench, seat })
        });

        await loadSeating();
        showMessage("Student seating position updated.");
    } catch (error) {
        showMessage(error.message, "error");
    }
});

document.getElementById("printBtn").addEventListener("click", () => {
    window.print();
});

document.getElementById("logoutBtn").addEventListener("click", async () => {
    try {
        await api("/api/admin/logout", { method: "POST" });
        window.location.href = "/admin";
    } catch (error) {
        showMessage(error.message, "error");
    }
});

async function startDashboard() {
    try {
        await loadStudents();
        await loadSeating();
    } catch (error) {
        showMessage(error.message, "error");
        document.getElementById("seatingLayout").textContent =
            "Unable to load seating: " + error.message;
    }
}

startDashboard();